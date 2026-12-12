import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, Eye, Loader2, Send, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { formatMoney } from "@/lib/consultancyPricing";
import { HOLDING_LABEL, monthLabel, payoutCsv, sumZar } from "@/lib/creatorPayouts";
import { CreatorEarningsCard, PartnerLedgerCard, SyncStatusCard } from "@/components/admin/AdminPartnerLedger";
import {
  callPaystackAdapter, exportPayoutRun, revealPayoutDetails, useAdminPartnerPayouts, useAdminPayoutAction, useAdminPayoutAudit,
  useAdminPayoutDetails, useAdminPayoutItems, useAdminPayoutRuns, usePartnerBookings, usePayoutSettings, useSavePayoutSetting,
  type PayoutItem, type PayoutRun,
} from "@/hooks/useCreatorPayouts";

const zar = (n: number | null | undefined) => formatMoney(Number(n ?? 0), "ZAR");
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const today = () => new Date().toISOString().slice(0, 10);

const ITEM_LABEL: Record<PayoutItem["status"], string> = {
  included: "In this run", approved: "Approved, to pay", sending: "Sent to Paystack", paid: "Paid", failed: "Failed", removed: "Left out",
};

/** Settings: minimum, holding period, payout provider, and the estimate rate creators see. */
function SettingsCard() {
  const { data: s } = usePayoutSettings();
  const save = useSavePayoutSetting();
  const [draft, setDraft] = useState<Record<string, string>>({});
  if (!s) return null;
  const field = (key: "creator_payout_min_zar" | "creator_holding_months" | "creator_eur_zar_estimate", label: string, help: string) => (
    <div className="space-y-1">
      <Label htmlFor={key}>{label}</Label>
      <div className="flex gap-2">
        <Input id={key} inputMode="decimal" className="w-28" value={draft[key] ?? String(s[key])} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
        <Button size="sm" variant="outline" disabled={draft[key] === undefined || !(Number(draft[key]) > 0) || save.isPending}
          onClick={() => save.mutate({ key, value: Number(draft[key]) }, { onSuccess: () => setDraft({ ...draft, [key]: undefined as unknown as string }) })}>
          Save
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Payout rules</CardTitle></CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        {field("creator_payout_min_zar", "Minimum payout (R)", "Creators below this carry their balance to the next month.")}
        {field("creator_holding_months", "Holding period (months)", "Counted from the trip date, or the booking date when the trip date isn't known. The partner terms say one month: change both together.")}
        {field("creator_eur_zar_estimate", "Rand per euro, for estimates", "Only used for the rough \"tracked bookings\" figure creators see. Real amounts use what reached your bank.")}
        <div className="space-y-1">
          <Label>How payouts are sent</Label>
          <Select value={s.creator_payout_provider} onValueChange={(v) => save.mutate({ key: "creator_payout_provider", value: v })}>
            <SelectTrigger className="w-60"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Bank bulk EFT file (you pay)</SelectItem>
              <SelectItem value="paystack">Paystack Transfers</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Paystack also needs its secret key saved as the PAYSTACK_SECRET_KEY function secret and the two creator-payouts functions deployed.
            Either way nothing is sent until you approve a run.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/** Money Travelpayouts paid TravelogueX: confirming the rand amount is what turns bookings into commissions. */
function ReceivedCard() {
  const { data: rows = [] } = useAdminPartnerPayouts();
  const { data: bookings = [] } = usePartnerBookings(undefined, true);
  const confirm = useAdminPayoutAction<{ _payout: string; _zar_received: number }, number>("admin_confirm_partner_payout", (n) => `${n} commission(s) created`);
  const record = useAdminPayoutAction<{ _paid_at: string; _amount_eur: number; _zar_received: number; _covers_until: string; _note: string }, number>(
    "admin_record_partner_payout", (n) => `${n} commission(s) created`);
  const setTravel = useAdminPayoutAction<{ _action: string; _travel: string | null }>("admin_set_partner_travel_date", "Trip date saved");
  const [zarIn, setZarIn] = useState<Record<string, string>>({});
  const [manual, setManual] = useState({ paid_at: today(), eur: "", zar: "", covers: today(), note: "" });
  const waiting = bookings.filter((b) => b.state === "paid" && !b.commission_id);

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Money received from Travelpayouts</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          Creators are only paid from money TravelogueX actually received. When a Travelpayouts payout reaches your bank,
          enter the rand amount here. The confirmed creator bookings in that payout then become commissions and start their holding period.
          {waiting.length > 0 && ` ${waiting.length} confirmed creator booking(s) are waiting for a payout.`}
        </p>
        {rows.length === 0 && <p className="text-muted-foreground">No payouts synced yet. They appear once the Travelpayouts API token is set, or record one below.</p>}
        <ul className="divide-y">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                {day(p.paid_at)} · {Number(p.amount).toFixed(2)} {p.currency.toUpperCase()}
                {p.covers_until && <span className="text-muted-foreground"> · covers bookings confirmed by {day(p.covers_until)}</span>}
              </span>
              {p.confirmed_at
                ? <span className="text-muted-foreground">{zar(p.zar_received)} received · {p.commissions_created} commission(s)</span>
                : (
                  <span className="flex items-center gap-2">
                    <Input className="h-8 w-32" inputMode="decimal" placeholder="Rand received" value={zarIn[p.id] ?? ""} onChange={(e) => setZarIn({ ...zarIn, [p.id]: e.target.value })} />
                    <Button size="sm" disabled={!(Number(zarIn[p.id]) > 0) || confirm.isPending}
                      onClick={() => confirm.mutate({ _payout: p.id, _zar_received: Number(zarIn[p.id]) })}>Confirm received</Button>
                  </span>
                )}
            </li>
          ))}
        </ul>
        <div className="rounded-lg bg-muted/40 p-3 space-y-2">
          <p className="font-semibold">Record a payout by hand</p>
          <p className="text-xs text-muted-foreground">For when the API token isn't set up. Covers every confirmed creator booking up to the cover date that isn't in an earlier payout.</p>
          <div className="grid gap-2 md:grid-cols-5">
            <Input type="date" value={manual.paid_at} onChange={(e) => setManual({ ...manual, paid_at: e.target.value })} aria-label="Date paid" />
            <Input inputMode="decimal" placeholder="Amount in EUR" value={manual.eur} onChange={(e) => setManual({ ...manual, eur: e.target.value })} />
            <Input inputMode="decimal" placeholder="Rand received" value={manual.zar} onChange={(e) => setManual({ ...manual, zar: e.target.value })} />
            <Input type="date" value={manual.covers} onChange={(e) => setManual({ ...manual, covers: e.target.value })} aria-label="Covers bookings confirmed up to" />
            <Button disabled={!(Number(manual.eur) > 0 && Number(manual.zar) > 0) || record.isPending}
              onClick={() => record.mutate({ _paid_at: manual.paid_at, _amount_eur: Number(manual.eur), _zar_received: Number(manual.zar), _covers_until: manual.covers, _note: manual.note })}>
              Record
            </Button>
          </div>
        </div>
        {waiting.length > 0 && (
          <details>
            <summary className="cursor-pointer text-xs font-semibold">Set trip dates (the holding period counts from them)</summary>
            <ul className="mt-2 divide-y">
              {waiting.slice(0, 50).map((b) => (
                <li key={b.action_id} className="flex flex-wrap items-center gap-2 py-1 text-xs">
                  <span className="w-48 capitalize">{b.partner || "Partner"} · booked {day(b.booked_on)}</span>
                  <Input type="date" className="h-7 w-40" defaultValue={b.travel_date ?? ""}
                    onBlur={(e) => e.target.value !== (b.travel_date ?? "") && setTravel.mutate({ _action: b.action_id, _travel: e.target.value || null })} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

/** Creators' bank accounts: check each new or changed account before it can be paid. */
function DetailsCard({ paystackOn }: { paystackOn: boolean }) {
  const { data: rows = [] } = useAdminPayoutDetails();
  const mark = useAdminPayoutAction<{ _member: string; _changed_at: string; _checked: boolean }>("admin_mark_payout_details_checked", "Saved");
  const [shown, setShown] = useState<Record<string, Record<string, string | null>>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const qc = useQueryClient();

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Creators' bank accounts</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p className="text-muted-foreground">
          Check that the account is in the creator's own name before their first payout and after any change, for example with
          a bank confirmation letter or your bank's account verification. Showing full details is logged.
        </p>
        {rows.length === 0 && <p className="text-muted-foreground">No creator has saved bank details yet.</p>}
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.member_id} className="space-y-1 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="font-semibold">{r.full_name}</span> · {r.details.account_holder} · {r.details.bank_name} {r.details.account_number}
                  {!r.details.has_tax_number && <span className="text-muted-foreground"> · no tax number</span>}
                </span>
                <span className="flex items-center gap-2">
                  {r.details.verified
                    ? <Badge variant="secondary"><ShieldCheck className="mr-1 h-3 w-3" />Checked {day(r.details.verified_at)}</Badge>
                    : <Badge variant="outline">Not checked · changed {day(r.details.changed_at)}</Badge>}
                  <Button size="sm" variant="ghost" onClick={async () => {
                    try { setShown({ ...shown, [r.member_id]: await revealPayoutDetails(r.member_id) }); }
                    catch (e) { toast({ title: "Couldn't show details", description: (e as Error).message, variant: "destructive" }); }
                  }}><Eye className="mr-1 h-4 w-4" />Show</Button>
                  {paystackOn && !r.details.verified && (
                    <Button size="sm" variant="outline" disabled={busy === r.member_id} onClick={async () => {
                      setBusy(r.member_id);
                      try {
                        const res = await callPaystackAdapter({ action: "check_account", member_id: r.member_id });
                        toast({ title: res.verified ? "Paystack confirmed the ID matches the account" : "Not confirmed", description: res.reason || res.error });
                        qc.invalidateQueries({ queryKey: ["admin-payout-details"] });
                      } catch (e) { toast({ title: "Paystack check failed", description: (e as Error).message, variant: "destructive" }); }
                      setBusy(null);
                    }}>Check with Paystack (R3)</Button>
                  )}
                  <Button size="sm" variant={r.details.verified ? "ghost" : "default"}
                    onClick={() => mark.mutate({ _member: r.member_id, _changed_at: r.details.changed_at, _checked: !r.details.verified })}>
                    {r.details.verified ? "Undo check" : "Mark checked"}
                  </Button>
                </span>
              </div>
              {shown[r.member_id] && (
                <p className="rounded bg-muted/50 p-2 font-mono text-xs">
                  {shown[r.member_id].account_holder} · {shown[r.member_id].bank_name} {shown[r.member_id].branch_code} · acc {shown[r.member_id].account_number} ({shown[r.member_id].account_type})
                  {" · "}{shown[r.member_id].id_type === "sa_id" ? "ID" : "passport"} {shown[r.member_id].id_number}
                  {shown[r.member_id].tax_number ? ` · tax ${shown[r.member_id].tax_number}` : ""}
                </p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function RunDetail({ run, paystackOn }: { run: PayoutRun; paystackOn: boolean }) {
  const { data: items = [], refetch } = useAdminPayoutItems(run.id);
  const include = useAdminPayoutAction<{ _item: string; _included: boolean }>("admin_set_payout_item_included", "Run updated");
  const approve = useAdminPayoutAction<{ _run: string; _confirm_total: number }>("admin_approve_payout_run", "Run approved. Nothing has been paid yet.");
  const cancel = useAdminPayoutAction<{ _run: string }>("admin_cancel_payout_run", "Run cancelled");
  const settle = useAdminPayoutAction<{ _item: string; _paid: boolean; _reference: string; _reason: string }>("admin_settle_payout_item", "Saved");
  const [typed, setTyped] = useState("");
  const [ref, setRef] = useState("");
  const [sending, setSending] = useState(false);
  const live = items.filter((i) => i.status !== "removed");
  const total = sumZar(live.map((i) => i.amount));

  const download = async () => {
    try {
      const rows = await exportPayoutRun(run.id);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([payoutCsv(rows)], { type: "text/csv" }));
      a.download = `traveloguex-creator-payouts-${run.period.slice(0, 7)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      const left = items.filter((i) => i.status === "approved" || i.status === "sending").length - rows.length;
      toast({
        title: `${rows.length} payment(s) in the file`,
        description: left > 0 ? `${left} left out because the creator changed bank details after approval. Mark those as failed; they'll be paid next month.` : "Upload it to your bank's bulk payments and approve it there.",
      });
    } catch (e) {
      toast({ title: "Export failed", description: (e as Error).message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-3 rounded-lg border p-3 text-sm">
      {run.skipped.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-semibold">{run.skipped.length} creator(s) not in this run</summary>
          <ul className="mt-1 text-xs text-muted-foreground">
            {run.skipped.map((s) => <li key={s.member_id}>{s.name}: {zar(s.amount)} · {s.reason}</li>)}
          </ul>
        </details>
      )}
      {live.length === 0 && <p className="text-muted-foreground">Nobody is due a payout in this run.</p>}
      <ul className="divide-y">
        {items.map((i) => (
          <li key={i.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${i.status === "removed" ? "opacity-50" : ""}`}>
            <span>
              <span className="font-semibold">{i.bank_snapshot.account_holder}</span> · {i.bank_snapshot.bank_name} ••••{i.bank_snapshot.account_last4}
              {i.failure_reason && <span className="text-destructive"> · {i.failure_reason}</span>}
              {i.provider_status && <span className="text-muted-foreground"> · Paystack: {i.provider_status}</span>}
            </span>
            <span className="flex items-center gap-2">
              <Badge variant={i.status === "paid" ? "default" : i.status === "failed" ? "destructive" : "secondary"}>{ITEM_LABEL[i.status]}</Badge>
              <span className="w-24 text-right font-semibold">{zar(i.amount)}</span>
              {run.status === "draft" && (
                <Button size="sm" variant="ghost" onClick={() => include.mutate({ _item: i.id, _included: i.status === "removed" })}>
                  {i.status === "removed" ? "Put back" : "Leave out"}
                </Button>
              )}
              {(i.status === "approved" || i.status === "sending") && (
                <>
                  <Button size="sm" variant="outline" onClick={() => settle.mutate({ _item: i.id, _paid: true, _reference: ref, _reason: "" })}>Mark paid</Button>
                  <Button size="sm" variant="ghost" onClick={() => {
                    const reason = window.prompt("Why did this payment fail? The creator sees this.", "The bank returned the payment");
                    if (reason !== null) settle.mutate({ _item: i.id, _paid: false, _reference: "", _reason: reason });
                  }}>Failed</Button>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>

      {run.status === "draft" && live.length > 0 && (
        <div className="space-y-2 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30">
          <p className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-4 w-4" />Approve {live.length} payment(s), {zar(total)} in total</p>
          <p className="text-xs text-muted-foreground">
            Type the total to approve. This sets the money aside in each creator's wallet so it can't be paid twice. It doesn't send
            any money: you pay from your bank (or Paystack) in the next step.
          </p>
          <div className="flex flex-wrap gap-2">
            <Input className="w-40" inputMode="decimal" placeholder={total.toFixed(2)} value={typed} onChange={(e) => setTyped(e.target.value)} />
            <Button disabled={Number(typed) !== total || approve.isPending} onClick={() => approve.mutate({ _run: run.id, _confirm_total: Number(typed) })}>
              Approve run
            </Button>
            <Button variant="ghost" onClick={() => cancel.mutate({ _run: run.id })}>Discard draft</Button>
          </div>
        </div>
      )}

      {run.status === "approved" && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3">
          <p className="font-semibold">Pay the approved run</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={download}><Download className="mr-1 h-4 w-4" />Bulk EFT file (CSV)</Button>
            {paystackOn && (
              <Button disabled={sending} onClick={async () => {
                if (!window.confirm(`Send ${zar(items.filter((i) => i.status === "approved").reduce((s, i) => s + Number(i.amount), 0))} through Paystack now?`)) return;
                setSending(true);
                try {
                  const res = await callPaystackAdapter({ action: "send", run_id: run.id });
                  toast({ title: res.error ?? "Sent to Paystack", description: (res.results ?? []).map((r) => r.status).join(", ") });
                  refetch();
                } catch (e) { toast({ title: "Paystack failed", description: (e as Error).message, variant: "destructive" }); }
                setSending(false);
              }}><Send className="mr-1 h-4 w-4" />Send with Paystack</Button>
            )}
            <Input className="w-56" placeholder="Bank reference for Mark paid" value={ref} onChange={(e) => setRef(e.target.value)} />
            <Button variant="ghost" onClick={() => cancel.mutate({ _run: run.id })}>Cancel run</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            After your bank confirms the payments, mark each one paid. Failed ones go back to the creator's balance for next month.
            {run.export_count > 0 && ` Exported ${run.export_count} time(s), last on ${day(run.last_exported_at)}.`}
          </p>
        </div>
      )}
    </div>
  );
}

function RunsCard({ paystackOn, minimum, months }: { paystackOn: boolean; minimum: number; months: number }) {
  const { data: runs = [], isLoading } = useAdminPayoutRuns();
  const prepare = useAdminPayoutAction<{ _period: string }>("admin_prepare_payout_run", "Draft run ready to review");
  const release = useAdminPayoutAction<Record<string, never>, number>("release_creator_earnings", (n) => `${n} earning(s) moved to available`);
  const [open, setOpen] = useState<string | null>(null);
  const period = useMemo(() => `${today().slice(0, 7)}-01`, []);

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Monthly payout runs</CardTitle></CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Earnings become available {HOLDING_LABEL(months)} after the trip (checked every night). Once a month, prepare a run: it lists
          every creator with at least {zar(minimum)} available and a checked bank account. Review it, approve it by typing the total, then pay.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => prepare.mutate({ _period: period })} disabled={prepare.isPending}>
            {prepare.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Prepare {monthLabel(period.slice(0, 7))} run
          </Button>
          <Button variant="outline" onClick={() => release.mutate({})} disabled={release.isPending}>Release finished holds now</Button>
        </div>
        {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
        <ul className="space-y-2">
          {runs.map((r) => (
            <li key={r.id} className="space-y-2">
              <button className="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-2 text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
                <span className="font-semibold">{monthLabel(r.period.slice(0, 7))}</span>
                <span className="flex items-center gap-2">
                  <Badge variant={r.status === "completed" ? "default" : r.status === "cancelled" ? "outline" : "secondary"}>
                    {r.status === "completed" ? <><CheckCircle2 className="mr-1 h-3 w-3" />Paid</> : r.status === "draft" ? "Draft, not approved" : r.status === "approved" ? "Approved, paying" : "Cancelled"}
                  </Badge>
                  <span>{r.item_count} · {zar(r.total)}</span>
                </span>
              </button>
              {open === r.id && <RunDetail run={r} paystackOn={paystackOn} />}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function AuditCard() {
  const { data: rows = [] } = useAdminPayoutAudit();
  if (rows.length === 0) return null;
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Payout activity log</CardTitle></CardHeader>
      <CardContent>
        <ul className="space-y-1 text-xs text-muted-foreground">
          {rows.map((r) => <li key={r.id}>{new Date(r.created_at).toLocaleString("en-GB")} · {r.action.replace(/_/g, " ")}</li>)}
        </ul>
      </CardContent>
    </Card>
  );
}

/** Admin > Creator payouts. */
export default function AdminCreatorPayoutsSection() {
  const { data: settings } = usePayoutSettings();
  const paystackOn = settings?.creator_payout_provider === "paystack";
  return (
    <div className="space-y-6 font-body">
      <SyncStatusCard />
      <CreatorEarningsCard />
      <RunsCard paystackOn={paystackOn} minimum={settings?.creator_payout_min_zar ?? 200} months={settings?.creator_holding_months ?? 1} />
      <ReceivedCard />
      <PartnerLedgerCard />
      <DetailsCard paystackOn={paystackOn} />
      <SettingsCard />
      <AuditCard />
    </div>
  );
}
