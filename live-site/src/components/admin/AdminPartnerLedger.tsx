import { useMemo, useState } from "react";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney } from "@/lib/consultancyPricing";
import { ledgerCsv } from "@/lib/creatorPayouts";
import {
  useAdminCreatorEarnings, useAdminPartnerLedger, useAdminSyncStatus, useRunPartnerSync, type LedgerRow,
} from "@/hooks/useCreatorPayouts";

const zar = (n: number | null | undefined) => (n === null || n === undefined ? "" : formatMoney(Number(n), "ZAR"));
const eur = (n: number | null | undefined) => (n === null || n === undefined ? "" : formatMoney(Number(n), "EUR"));
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "never");

const STAGE_TONE: Record<LedgerRow["stage"], "default" | "secondary" | "destructive" | "outline"> = {
  booked: "outline", awaiting_tp_payout: "secondary", confirm_receipt: "secondary", holding: "secondary",
  available: "default", cancelled: "destructive", reversed: "destructive", rejected: "destructive",
};

/** Whether bookings are arriving on their own, and a button to fetch them now. */
export function SyncStatusCard() {
  const { data: s } = useAdminSyncStatus();
  const run = useRunPartnerSync();
  if (!s) return null;
  const tokenMissing = /TRAVELPAYOUTS_API_TOKEN/.test(s.last_error);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg">Bookings from Travelpayouts</CardTitle>
        <Button size="sm" variant="outline" disabled={run.isPending || !s.scheduled} onClick={() => run.mutate()}>
          {run.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}Sync now
        </Button>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        <p>
          {s.scheduled ? "Checked automatically every hour." : "Automatic checking isn't switched on yet."}{" "}
          Last successful check: {when(s.last_ok_at)}{s.last_trigger ? ` (${s.last_trigger})` : ""}.
          {" "}{s.bookings} creator booking(s) recorded so far.
        </p>
        {s.payouts_to_confirm > 0 && <p className="font-semibold">{s.payouts_to_confirm} Travelpayouts payout(s) need the rand amount confirmed below.</p>}
        {s.last_error && (
          <p className="text-destructive">
            {tokenMissing
              ? "The Travelpayouts API token isn't saved yet, so no bookings can come in. Add it as the TRAVELPAYOUTS_API_TOKEN secret in Supabase (Edge Functions > Secrets)."
              : `Last problem: ${s.last_error}`}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Each creator's money from booking to bank. */
export function CreatorEarningsCard() {
  const { data: rows = [], isLoading } = useAdminCreatorEarnings();
  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">What each creator is owed</CardTitle></CardHeader>
      <CardContent className="overflow-x-auto">
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : rows.length === 0 ? <p className="text-sm text-muted-foreground">No creators yet.</p> : (
          <table className="w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2">Creator</th><th className="text-right">Bookings</th><th className="text-right">Not yet paid to you (est.)</th>
                <th className="text-right">Pending</th><th className="text-right">Available</th><th className="text-right">Being paid</th>
                <th className="text-right">Paid to them</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.creator_id} className="border-t border-border">
                  <td className="py-2">{r.creator_name} <span className="text-xs text-muted-foreground">({r.referral_code}{r.status !== "active" ? `, ${r.status}` : ""})</span></td>
                  <td className="text-right">{r.bookings}{r.cancelled > 0 && <span className="text-xs text-muted-foreground"> ({r.cancelled} cancelled)</span>}</td>
                  <td className="text-right">{Number(r.tracked_eur_estimate) > 0 ? eur(r.tracked_eur_estimate) : "—"}</td>
                  <td className="text-right">{zar(r.holding_zar)}</td>
                  <td className="text-right font-semibold">{zar(r.available_zar)}</td>
                  <td className="text-right">{zar(r.in_payout_zar)}</td>
                  <td className="text-right">{zar(r.paid_zar)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          "Not yet paid to you" is the creator's share of bookings Travelpayouts hasn't paid TravelogueX for, estimated in euro.
          It turns into rand once you confirm the payout that covers them.
        </p>
      </CardContent>
    </Card>
  );
}

/** Every creator booking with where it stands and what the creator gets. */
export function PartnerLedgerCard() {
  const { data: creators = [] } = useAdminCreatorEarnings();
  const [creator, setCreator] = useState<string>("all");
  const { data: rows = [], isLoading } = useAdminPartnerLedger(creator === "all" ? undefined : creator);
  const totals = useMemo(() => ({
    eur: rows.filter((r) => r.stage !== "cancelled").reduce((s, r) => s + Number(r.creator_eur_estimate ?? 0), 0),
    zar: rows.filter((r) => r.stage === "holding" || r.stage === "available").reduce((s, r) => s + Number(r.creator_zar ?? 0), 0),
  }), [rows]);

  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ledgerCsv(rows)], { type: "text/csv" }));
    a.download = `traveloguex-creator-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-lg">Every creator booking</CardTitle>
        <div className="flex items-center gap-2">
          <Select value={creator} onValueChange={setCreator}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All creators</SelectItem>
              {creators.map((c) => <SelectItem key={c.creator_id} value={c.creator_id}>{c.creator_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={download} disabled={rows.length === 0}><Download className="mr-1 h-4 w-4" />CSV</Button>
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No creator bookings yet. They appear here by themselves once Travelpayouts reports them.</p>
        ) : (
          <>
            <table className="w-full min-w-[900px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th className="py-2">Booked</th><th>Creator</th><th>Partner</th><th>Where it stands</th>
                  <th className="text-right">Commission</th><th className="text-right">Share</th><th className="text-right">Creator gets</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.action_id} className="border-t border-border">
                    <td className="py-2 text-xs">{day(r.booked_on)}{r.travel_date && <div className="text-muted-foreground">trip {day(r.travel_date)}</div>}</td>
                    <td className="text-xs">{r.creator_name}</td>
                    <td className="text-xs capitalize">{r.partner || "—"}</td>
                    <td><Badge variant={STAGE_TONE[r.stage]} className="whitespace-normal text-left">{r.stage_label}</Badge></td>
                    <td className="text-right text-xs">{r.commission_zar !== null ? zar(r.commission_zar) : eur(r.commission_eur) || "not reported yet"}</td>
                    <td className="text-right text-xs">{Number(r.share_pct)}%</td>
                    <td className="text-right font-semibold">
                      {r.creator_zar !== null ? zar(r.creator_zar) : r.creator_eur_estimate !== null ? <span className="font-normal">≈ {eur(r.creator_eur_estimate)}</span> : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">
              {rows.length} booking(s). Counted in rand (pending or in wallets): {zar(totals.zar)}. Euro figures are estimates until Travelpayouts pays you.
              The creator's share is fixed on the day the booking first came in.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
