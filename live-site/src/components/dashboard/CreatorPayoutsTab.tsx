import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, Clock, Download, Landmark, Loader2, ShieldCheck, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney } from "@/lib/consultancyPricing";
import {
  ACCOUNT_TYPE_LABELS, HOLDING_LABEL, SA_BANKS, monthLabel, payoutDetailsProblem, recentMonths,
  type AccountType, type IdType, type PayoutDetailsInput,
} from "@/lib/creatorPayouts";
import {
  useMyPayoutDetails, useMyPayoutItems, useMyPayoutSummary, useMyStatement, usePartnerBookings, useSavePayoutDetails,
} from "@/hooks/useCreatorPayouts";

const zar = (n: number) => formatMoney(Number(n ?? 0), "ZAR");
const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

const STATE_LABEL: Record<string, string> = { processing: "Booked", paid: "Confirmed by partner", canceled: "Cancelled" };

const emptyForm: PayoutDetailsInput = {
  account_holder: "", bank_name: "", branch_code: "", account_number: "", account_type: "savings",
  id_type: "sa_id", id_number: "", tax_number: "",
};

/** The creator's payouts page: balances, bank details, monthly statements and bookings. */
export default function CreatorPayoutsTab({ memberId }: { memberId: string }) {
  const { data: summary, isLoading } = useMyPayoutSummary();
  const { data: details } = useMyPayoutDetails();
  const { data: bookings = [] } = usePartnerBookings(memberId);
  const { data: items = [] } = useMyPayoutItems(memberId);
  const months = useMemo(() => recentMonths(12), []);
  const [month, setMonth] = useState(months[0]);
  const { data: statement } = useMyStatement(month);
  const save = useSavePayoutDetails();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<PayoutDetailsInput>(emptyForm);

  useEffect(() => {
    if (details === null) setEditing(true);
  }, [details]);

  if (isLoading) return <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />;
  if (!summary) {
    return (
      <Card><CardContent className="p-6 text-sm text-muted-foreground">
        Payouts are for partner programme members. Join from Creator Studio to start earning.
      </CardContent></Card>
    );
  }

  const holding = HOLDING_LABEL(summary.holding_months);
  const problem = payoutDetailsProblem(form);

  const downloadStatement = () => {
    if (!statement) return;
    const rows = [
      ["Date", "Description", "Amount (ZAR)"],
      ...statement.lines.map((l) => [day(l.at), l.label, Number(l.amount).toFixed(2)]),
      [],
      ["", "Available at the start of the month", Number(statement.opening_available).toFixed(2)],
      ["", "Earnings added", Number(statement.earned).toFixed(2)],
      ["", "Reversed", (-Number(statement.reversed)).toFixed(2)],
      ["", "Paid to your bank", (-Number(statement.paid_out)).toFixed(2)],
      ["", "Available at the end of the month", Number(statement.closing_available).toFixed(2)],
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = `traveloguex-statement-${statement.month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6 font-body">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Tracked bookings", value: summary.tracked_estimate > 0 ? `≈ ${zar(summary.tracked_estimate)}` : String(summary.tracked_count),
            hint: "Booked through your links. Counts once the partner pays TravelogueX.", icon: Clock },
          { label: "Pending", value: zar(summary.holding),
            hint: summary.next_release ? `Next amount frees up on ${day(summary.next_release)}` : `Held ${holding} after the trip`, icon: Clock },
          { label: "Available", value: zar(summary.available),
            hint: summary.in_payout > 0 ? `${zar(summary.in_payout)} is being paid now` : `Paid monthly from ${zar(summary.minimum)}`, icon: Wallet },
          { label: "Paid to you", value: zar(summary.paid_total), hint: "All time", icon: BadgeCheck },
        ].map((t) => (
          <Card key={t.label}>
            <CardContent className="p-4">
              <p className="flex items-center gap-1 text-xs text-muted-foreground"><t.icon className="h-3.5 w-3.5" />{t.label}</p>
              <p className="mt-1 text-xl font-bold text-foreground">{t.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="space-y-1 p-4 text-sm text-muted-foreground">
          <p>
            How it works: a booking through your links counts once the partner pays TravelogueX. It then stays pending
            for {holding} after the trip date, in case it's cancelled or refunded, and moves to Available.
          </p>
          <p>
            Once a month TravelogueX pays your available balance to your bank account by EFT when it's at least {zar(summary.minimum)}.
            Smaller amounts carry over. Cancelled bookings earn nothing, and if one is cancelled after it was added, it comes off your balance.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-lg"><Landmark className="h-5 w-5" /> Bank account for payouts</CardTitle>
          {details && !editing && <Button size="sm" variant="outline" onClick={() => { setForm({ ...emptyForm, bank_name: details.bank_name, branch_code: details.branch_code, account_holder: details.account_holder, account_type: details.account_type, id_type: details.id_type }); setEditing(true); }}>Change</Button>}
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {details && !editing && (
            <div className="space-y-1">
              <p className="font-semibold text-foreground">{details.account_holder}</p>
              <p>{details.bank_name} · {ACCOUNT_TYPE_LABELS[details.account_type]} · account {details.account_number}</p>
              <p className="text-muted-foreground">
                {details.id_type === "sa_id" ? "ID number" : "Passport"} {details.id_number}
                {details.has_tax_number ? ` · tax number ${details.tax_number}` : " · no tax number yet"}
              </p>
              <p className="flex items-center gap-1">
                {details.verified
                  ? <><ShieldCheck className="h-4 w-4 text-green-600" /> Checked by TravelogueX on {day(details.verified_at)}</>
                  : <><Clock className="h-4 w-4 text-amber-600" /> Waiting for TravelogueX to check this account. Payouts start once it's checked.</>}
              </p>
            </div>
          )}

          {editing && (
            <form
              className="grid gap-3 md:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (problem) return;
                save.mutate(form, { onSuccess: () => { setEditing(false); setForm(emptyForm); } });
              }}
            >
              <p className="md:col-span-2 text-muted-foreground">
                The account must be in your own name. Only you and TravelogueX's admins can see these details, and after
                saving only the last digits are shown. Changing them pauses payouts until TravelogueX checks the new account.
              </p>
              <div className="space-y-1">
                <Label htmlFor="pd-holder">Account holder's name</Label>
                <Input id="pd-holder" autoComplete="name" value={form.account_holder} onChange={(e) => setForm({ ...form, account_holder: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Bank</Label>
                <Select
                  value={SA_BANKS.some((b) => b.name === form.bank_name) ? form.bank_name : form.bank_name ? "other" : ""}
                  onValueChange={(v) => {
                    const b = SA_BANKS.find((x) => x.name === v);
                    setForm({ ...form, bank_name: b ? b.name : "", branch_code: b ? b.branchCode : "" });
                  }}
                >
                  <SelectTrigger><SelectValue placeholder="Choose your bank" /></SelectTrigger>
                  <SelectContent>
                    {SA_BANKS.map((b) => <SelectItem key={b.name} value={b.name}>{b.name}</SelectItem>)}
                    <SelectItem value="other">Another bank</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {!SA_BANKS.some((b) => b.name === form.bank_name) && (
                <div className="space-y-1">
                  <Label htmlFor="pd-bankname">Bank name</Label>
                  <Input id="pd-bankname" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="pd-branch">Branch code</Label>
                <Input id="pd-branch" inputMode="numeric" value={form.branch_code} onChange={(e) => setForm({ ...form, branch_code: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pd-acc">Account number</Label>
                <Input id="pd-acc" inputMode="numeric" autoComplete="off" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label>Account type</Label>
                <Select value={form.account_type} onValueChange={(v) => setForm({ ...form, account_type: v as AccountType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ACCOUNT_TYPE_LABELS) as AccountType[]).map((k) => <SelectItem key={k} value={k}>{ACCOUNT_TYPE_LABELS[k]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Identity document</Label>
                <Select value={form.id_type} onValueChange={(v) => setForm({ ...form, id_type: v as IdType })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sa_id">South African ID</SelectItem>
                    <SelectItem value="passport">Passport</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="pd-id">{form.id_type === "sa_id" ? "ID number" : "Passport number"}</Label>
                <Input id="pd-id" autoComplete="off" value={form.id_number} onChange={(e) => setForm({ ...form, id_number: e.target.value })} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pd-tax">SARS tax reference number (if you have one)</Label>
                <Input id="pd-tax" inputMode="numeric" autoComplete="off" value={form.tax_number} onChange={(e) => setForm({ ...form, tax_number: e.target.value })} />
              </div>
              <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={!!problem || save.isPending}>
                  {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Save bank details
                </Button>
                {details && <Button type="button" variant="ghost" onClick={() => { setEditing(false); setForm(emptyForm); }}>Cancel</Button>}
                {problem && (form.account_number || form.id_number) && <span className="text-xs text-destructive">{problem}</span>}
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-lg">Monthly statement</CardTitle>
          <div className="flex items-center gap-2">
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>{months.map((m) => <SelectItem key={m} value={m}>{monthLabel(m)}</SelectItem>)}</SelectContent>
            </Select>
            <Button size="sm" variant="outline" onClick={downloadStatement} disabled={!statement}><Download className="mr-1 h-4 w-4" />CSV</Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {statement && (
            <>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <div><p className="text-xs text-muted-foreground">Start of month</p><p className="font-semibold">{zar(statement.opening_available)}</p></div>
                <div><p className="text-xs text-muted-foreground">Earnings added</p><p className="font-semibold">{zar(statement.earned)}</p></div>
                <div><p className="text-xs text-muted-foreground">Paid to your bank</p><p className="font-semibold">{zar(statement.paid_out)}</p></div>
                <div><p className="text-xs text-muted-foreground">End of month</p><p className="font-semibold">{zar(statement.closing_available)}</p></div>
              </div>
              {statement.lines.length === 0
                ? <p className="text-muted-foreground">Nothing happened in {monthLabel(month)}.</p>
                : (
                  <ul className="divide-y">
                    {statement.lines.map((l, i) => (
                      <li key={i} className="flex justify-between gap-3 py-2">
                        <span><span className="text-muted-foreground">{day(l.at)}</span> · {l.label}</span>
                        <span className={l.amount < 0 ? "text-muted-foreground" : "font-semibold"}>{zar(l.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
            </>
          )}
        </CardContent>
      </Card>

      {items.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Payouts</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {items.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-3 py-2">
                  <span>{day(it.paid_at ?? it.created_at)} · {it.bank_snapshot.bank_name ?? "Bank"} ••••{it.bank_snapshot.account_last4 ?? ""}</span>
                  <span className="flex items-center gap-2">
                    <Badge variant={it.status === "paid" ? "default" : it.status === "failed" ? "destructive" : "secondary"}>
                      {it.status === "paid" ? "Paid" : it.status === "failed" ? "Couldn't be paid" : it.status === "included" ? "Being prepared" : "On its way"}
                    </Badge>
                    <span className="font-semibold">{zar(it.amount)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-lg">Bookings through your links</CardTitle></CardHeader>
        <CardContent>
          {bookings.length === 0
            ? <p className="text-sm text-muted-foreground">No partner bookings yet. They show here once the partner reports them, usually within a day.</p>
            : (
              <ul className="divide-y text-sm">
                {bookings.map((b) => (
                  <li key={b.action_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-semibold capitalize">{b.partner || "Partner"}</span>
                      <span className="text-muted-foreground"> · booked {day(b.booked_on) || "recently"}{b.travel_date ? ` · trip ${day(b.travel_date)}` : ""}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge variant={b.state === "canceled" ? "destructive" : "secondary"}>
                        {b.commission_id ? "Counted" : STATE_LABEL[b.state ?? ""] ?? "Reported"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">your share {b.share_pct}%</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
