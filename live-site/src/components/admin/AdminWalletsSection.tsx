import { useState } from "react";
import { Loader2, Wallet, FileDown, MessageCircle } from "lucide-react";
import { openWhatsApp } from "@/lib/whatsapp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Download } from "lucide-react";
import { useAllWallets, useAllWalletTransactions } from "@/hooks/useWallet";
import { formatMoney } from "@/lib/consultancyPricing";
import MemberAvatar from "@/components/MemberAvatar";
import AdminWithdrawalsSection from "@/components/admin/AdminWithdrawalsSection";
import DateRangeExport from "@/components/dashboard/DateRangeExport";
import { downloadCSV, filterByDateRange, toCSV } from "@/lib/csvExport";
import { useFxRates, toEur, convertAmount } from "@/hooks/useFxRates";
import { downloadPDF, generateMonthlyEarningsStatementPDF } from "@/lib/pdfStatements";
import { useCurrency } from "@/contexts/CurrencyContext";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const typeLabel: Record<string, string> = {
  credit: "Commission",
  fee: "Fee",
  withdrawal_hold: "Withdrawal pending",
  withdrawal_refund: "Withdrawal refund",
  debit: "Withdrawal paid",
  adjustment: "Adjustment",
};

const typeTone: Record<string, string> = {
  credit: "text-emerald-500 border-emerald-500/30",
  fee: "text-muted-foreground border-border",
  withdrawal_hold: "text-amber-500 border-amber-500/30",
  withdrawal_refund: "text-emerald-500 border-emerald-500/30",
  debit: "text-blue-500 border-blue-500/30",
  adjustment: "text-foreground border-border",
};

export default function AdminWalletsSection() {
  const { data: wallets, isLoading } = useAllWallets();
  const { data: txs, isLoading: txLoading } = useAllWalletTransactions(1000);
  const { currency: displayCcy, format: fmtDisplay, convert: convertDisplay } = useCurrency();
  const [txFrom, setTxFrom] = useState("");
  const [txTo, setTxTo] = useState("");
  const [statementMonth, setStatementMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const filteredTxs = filterByDateRange(txs ?? [], "created_at", txFrom, txTo);

  const downloadStatementFor = (wallet: any) => {
    const memberTxs = (txs ?? []).filter((t: any) => t.member_id === wallet.member_id) as any;
    const doc = generateMonthlyEarningsStatementPDF({
      transactions: memberTxs,
      month: statementMonth,
      member: { full_name: wallet.members?.full_name, contact_email: (wallet.members as any)?.contact_email ?? null },
      currency: wallet.currency,
    });
    downloadPDF(doc, `${(wallet.members?.full_name ?? "consultant").replace(/\s+/g, "-").toLowerCase()}-${statementMonth}.pdf`);
  };

  const exportWallets = () => {
    if (!wallets || wallets.length === 0) return;
    const rows = wallets.map((w) => ({
      Consultant: w.members?.full_name ?? "Unknown",
      Currency: w.currency,
      Available: Number(w.available_balance).toFixed(2),
      Pending: Number(w.pending_balance).toFixed(2),
      "Lifetime earnings": Number(w.lifetime_earnings).toFixed(2),
      "Fees withheld": Number(w.lifetime_fees).toFixed(2),
      Withdrawn: Number(w.lifetime_withdrawn).toFixed(2),
    }));
    downloadCSV(`consultant-wallets-${new Date().toISOString().slice(0,10)}.csv`,
      toCSV(Object.keys(rows[0]), rows));
  };

  const exportTxs = () => {
    if (filteredTxs.length === 0) return;
    const rows = filteredTxs.map((tx: any) => ({
      Date: new Date(tx.created_at).toISOString(),
      Consultant: tx.members?.full_name ?? "",
      Type: tx.type,
      Amount: Number(tx.amount).toFixed(2),
      Currency: tx.currency,
      "Balance after": Number(tx.balance_after).toFixed(2),
      Notes: tx.notes ?? "",
      "Session ID": tx.consultancy_session_id ?? "",
      "Withdrawal ID": tx.withdrawal_id ?? "",
    }));
    downloadCSV(`wallet-transactions-${new Date().toISOString().slice(0,10)}.csv`,
      toCSV(Object.keys(rows[0]), rows));
  };

  // Normalize every wallet to EUR using live FX rates so the platform totals
  // are meaningful when consultants hold multiple currencies.
  const { data: fx } = useFxRates();
  const rates = fx?.rates ?? { EUR: 1 };
  const totalsEur = (wallets ?? []).reduce(
    (acc, w) => {
      acc.available += toEur(Number(w.available_balance), w.currency, rates);
      acc.pending   += toEur(Number(w.pending_balance), w.currency, rates);
      acc.earnings  += toEur(Number(w.lifetime_earnings), w.currency, rates);
      acc.fees      += toEur(Number(w.lifetime_fees), w.currency, rates);
      acc.withdrawn += toEur(Number(w.lifetime_withdrawn), w.currency, rates);
      return acc;
    },
    { available: 0, pending: 0, earnings: 0, fees: 0, withdrawn: 0 },
  );

  return (
    <div className="space-y-6">
      {/* Platform totals — normalized to EUR via live FX */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <p className="text-[10px] font-body text-muted-foreground uppercase tracking-wide">
            Platform totals ({displayCcy} equivalent)
          </p>
          <p className="text-[10px] font-body text-muted-foreground">
            FX: {fx?.fallback ? "offline fallback" : `live — ${fx ? new Date(fx.fetched_at).toLocaleString() : "loading"}`}
          </p>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { label: "Available across wallets", val: convertDisplay(totalsEur.available, "EUR"), accent: true },
            { label: "Pending withdrawals",      val: convertDisplay(totalsEur.pending, "EUR") },
            { label: "Lifetime consultant earnings", val: convertDisplay(totalsEur.earnings, "EUR") },
            { label: "Platform fees collected",  val: convertDisplay(totalsEur.fees, "EUR"), accent: true },
            { label: "Lifetime withdrawn",       val: convertDisplay(totalsEur.withdrawn, "EUR") },
          ].map((c, i) => (
            <Card key={i} className={c.accent ? "border-accent/30 bg-accent/5" : ""}>
              <CardContent className="p-4">
                <p className="text-[10px] font-body text-muted-foreground uppercase tracking-wide">{c.label}</p>
                <p className="text-xl font-display font-bold mt-1">{fmtDisplay(c.val)}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Withdrawals admin */}
      <AdminWithdrawalsSection />

      {/* Wallets list */}
      <Card>
        <CardHeader className="pb-3 flex-row items-center justify-between space-y-0 gap-2 flex-wrap">
          <CardTitle className="text-base font-display flex items-center gap-2">
            <Wallet className="h-4 w-4 text-accent" />
            Consultant wallets ({wallets?.length ?? 0})
          </CardTitle>
          <div className="flex items-center gap-2">
            <Input
              type="month"
              value={statementMonth}
              onChange={(e) => setStatementMonth(e.target.value)}
              className="h-8 text-[11px] w-[150px]"
              title="Statement month for per-consultant PDFs"
            />
            <Button
              size="sm"
              variant="outline"
              className="h-8 text-[11px] gap-1.5"
              disabled={!wallets || wallets.length === 0}
              onClick={exportWallets}
            >
              <Download className="h-3 w-3" /> Export CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-xs">
              <Loader2 className="h-3 w-3 animate-spin inline mr-1.5" /> Loading wallets…
            </div>
          ) : !wallets || wallets.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-xs">No wallets yet.</div>
          ) : (
            <table className="w-full text-xs font-body">
              <thead className="bg-muted/40 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Consultant</th>
                  <th className="px-3 py-2 font-medium">Currency</th>
                  <th className="px-3 py-2 font-medium text-right">Available</th>
                  <th className="px-3 py-2 font-medium text-right">Pending</th>
                  <th className="px-3 py-2 font-medium text-right">Lifetime earnings</th>
                  <th className="px-3 py-2 font-medium text-right">Fees withheld</th>
                  <th className="px-3 py-2 font-medium text-right">Withdrawn</th>
                  <th className="px-3 py-2 font-medium text-right">Statement</th>
                </tr>
              </thead>
              <tbody>
                {wallets.map((w) => (
                  <tr key={w.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <MemberAvatar
                          currentUrl={w.members?.avatar_url ?? undefined}
                          size="sm"
                          fallbackInitials={(w.members?.full_name ?? "??").slice(0, 2).toUpperCase()}
                        />
                        <span className="text-foreground">{w.members?.full_name ?? "Unknown"}</span>
                        {w.members?.whatsapp_number ? (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6 text-emerald-600 hover:bg-emerald-500/10"
                            title={`Chat ${w.members.full_name} on WhatsApp`}
                            onClick={() =>
                              openWhatsApp(
                                w.members!.whatsapp_number!,
                                `Hi ${w.members?.full_name?.split(" ")[0] ?? ""}, TravelogueX admin here.`,
                              )
                            }
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground" title={`Native wallet currency: ${w.currency}`}>{w.currency} → {displayCcy}</td>
                    <td className="px-3 py-2 text-right font-medium text-accent" title={`${formatMoney(Number(w.available_balance), w.currency)} native`}>{fmtDisplay(convertDisplay(Number(w.available_balance), w.currency))}</td>
                    <td className="px-3 py-2 text-right" title={`${formatMoney(Number(w.pending_balance), w.currency)} native`}>{fmtDisplay(convertDisplay(Number(w.pending_balance), w.currency))}</td>
                    <td className="px-3 py-2 text-right" title={`${formatMoney(Number(w.lifetime_earnings), w.currency)} native`}>{fmtDisplay(convertDisplay(Number(w.lifetime_earnings), w.currency))}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground" title={`${formatMoney(Number(w.lifetime_fees), w.currency)} native`}>{fmtDisplay(convertDisplay(Number(w.lifetime_fees), w.currency))}</td>
                    <td className="px-3 py-2 text-right" title={`${formatMoney(Number(w.lifetime_withdrawn), w.currency)} native`}>{fmtDisplay(convertDisplay(Number(w.lifetime_withdrawn), w.currency))}</td>
                    <td className="px-3 py-2 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px] gap-1"
                        disabled={txLoading}
                        onClick={() => downloadStatementFor(w)}
                        title={`Download ${statementMonth} statement`}
                      >
                        <FileDown className="h-3 w-3" /> PDF
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Global ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-display">Wallet transactions (latest 1000)</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <DateRangeExport
            from={txFrom}
            to={txTo}
            onFromChange={setTxFrom}
            onToChange={setTxTo}
            onExport={exportTxs}
            disabled={filteredTxs.length === 0}
            countLabel={`${filteredTxs.length} entr${filteredTxs.length === 1 ? "y" : "ies"}`}
          />
          {txLoading ? (
            <div className="p-6 text-center text-muted-foreground text-xs">
              <Loader2 className="h-3 w-3 animate-spin inline mr-1.5" /> Loading…
            </div>
          ) : filteredTxs.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-xs">
              {(!txs || txs.length === 0) ? "No transactions yet." : "No entries in this date range."}
            </div>
          ) : (
            <table className="w-full text-xs font-body">
              <thead className="bg-muted/40 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Consultant</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Notes</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {filteredTxs.map((tx: any) => (
                  <tr key={tx.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                    <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(tx.created_at)}</td>
                    <td className="px-3 py-2">{tx.members?.full_name ?? "—"}</td>
                    <td className="px-3 py-2">
                      <Badge variant="outline" className={`text-[10px] ${typeTone[tx.type] ?? ""}`}>
                        {typeLabel[tx.type] ?? tx.type}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground max-w-[260px] truncate" title={tx.notes ?? ""}>
                      {tx.notes ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-right font-medium whitespace-nowrap" title={`${formatMoney(Number(tx.amount), tx.currency)} native`}>{fmtDisplay(convertDisplay(Number(tx.amount), tx.currency))}</td>
                    <td className="px-3 py-2 text-right text-muted-foreground whitespace-nowrap" title={`${formatMoney(Number(tx.balance_after), tx.currency)} native`}>{fmtDisplay(convertDisplay(Number(tx.balance_after), tx.currency))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
