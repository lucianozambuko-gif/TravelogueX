import { useMemo, useState } from "react";
import { useMemberContact } from "@/hooks/usePlan";
import { ArrowDownCircle, ArrowUpCircle, Coins, Loader2, MinusCircle, Wallet, Ban, CheckCircle2, Clock, XCircle, FileDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  useMyWallet,
  useMyWalletLedger,
  useMyWithdrawals,
  useCancelWithdrawal,
  type WalletTransaction,
  type WalletTxType,
  type WithdrawalStatus,
} from "@/hooks/useWallet";
import { useMemberById } from "@/hooks/useMembers";
import { formatMoney } from "@/lib/consultancyPricing";
import WithdrawalDialog from "@/components/dashboard/WithdrawalDialog";
import DateRangeExport from "@/components/dashboard/DateRangeExport";
import { downloadCSV, filterByDateRange, toCSV } from "@/lib/csvExport";
import { useFxRates, toEur } from "@/hooks/useFxRates";
import PayoutPreferencesCard from "@/components/dashboard/PayoutPreferencesCard";
import WhatsAppCard from "@/components/dashboard/WhatsAppCard";
import {
  downloadPDF,
  generateMonthlyEarningsStatementPDF,
  generateWithdrawalStatementPDF,
} from "@/lib/pdfStatements";

interface Props {
  memberId: string;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const typeMeta: Record<WalletTxType, { label: string; color: string; sign: "+" | "-" | ""; icon: React.ComponentType<{ className?: string }> }> = {
  credit:             { label: "Commission",         color: "text-emerald-500",      sign: "+", icon: ArrowDownCircle },
  fee:                { label: "Transaction fee",    color: "text-muted-foreground", sign: "",  icon: MinusCircle },
  withdrawal_hold:    { label: "Withdrawal pending", color: "text-amber-500",        sign: "-", icon: Clock },
  withdrawal_refund:  { label: "Withdrawal refund",  color: "text-emerald-500",      sign: "+", icon: ArrowDownCircle },
  debit:              { label: "Withdrawal paid",    color: "text-blue-500",         sign: "-", icon: ArrowUpCircle },
  adjustment:         { label: "Adjustment",         color: "text-foreground",       sign: "",  icon: Coins },
};

const statusMeta: Record<WithdrawalStatus, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending:   { label: "Pending review", className: "bg-amber-500/15 text-amber-600 border-amber-500/30", icon: Clock },
  approved:  { label: "Approved",       className: "bg-blue-500/15 text-blue-600 border-blue-500/30",   icon: CheckCircle2 },
  paid:      { label: "Paid",           className: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30", icon: CheckCircle2 },
  rejected:  { label: "Rejected",       className: "bg-destructive/15 text-destructive border-destructive/30", icon: XCircle },
  cancelled: { label: "Cancelled",      className: "bg-muted text-muted-foreground border-border",      icon: Ban },
};

const WalletTab = ({ memberId }: Props) => {
  const { toast } = useToast();
  const { data: wallet, isLoading: walletLoading } = useMyWallet(memberId);
  const { data: ledger, isLoading: ledgerLoading } = useMyWalletLedger(memberId);
  const { data: withdrawals } = useMyWithdrawals(memberId);
  const cancelMut = useCancelWithdrawal();
  const { data: member } = useMemberById(memberId);
  const { data: contact } = useMemberContact(memberId);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [ledgerFrom, setLedgerFrom] = useState("");
  const [ledgerTo, setLedgerTo] = useState("");
  const [wdFrom, setWdFrom] = useState("");
  const [wdTo, setWdTo] = useState("");
  const [statementMonth, setStatementMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const { data: fx } = useFxRates();

  const memberMeta = useMemo(
    () => ({ full_name: member?.full_name ?? null, contact_email: contact?.contact_email ?? null }),
    [member, contact],
  );

  const downloadWithdrawalPdf = (w: typeof filteredWithdrawals[number]) => {
    const doc = generateWithdrawalStatementPDF({ withdrawal: w, member: memberMeta });
    downloadPDF(doc, `withdrawal-${w.id.slice(0, 8)}.pdf`);
  };

  const downloadMonthlyStatement = () => {
    if (!ledger || ledger.length === 0) {
      toast({ title: "No data", description: "No transactions to summarise.", variant: "destructive" });
      return;
    }
    const doc = generateMonthlyEarningsStatementPDF({
      transactions: ledger,
      month: statementMonth,
      member: memberMeta,
      currency: wallet?.currency ?? "EUR",
    });
    downloadPDF(doc, `earnings-${statementMonth}.pdf`);
  };

  const filteredLedger = filterByDateRange(ledger ?? [], "created_at", ledgerFrom, ledgerTo);
  const filteredWithdrawals = filterByDateRange(withdrawals ?? [], "created_at", wdFrom, wdTo);

  const exportLedger = () => {
    const rows = filteredLedger.map((tx) => ({
      Date: new Date(tx.created_at).toISOString(),
      Type: typeMeta[tx.type]?.label ?? tx.type,
      Amount: Number(tx.amount).toFixed(2),
      Currency: tx.currency,
      "Balance after": Number(tx.balance_after).toFixed(2),
      Notes: tx.notes ?? "",
      "Session ID": tx.consultancy_session_id ?? "",
      "Withdrawal ID": tx.withdrawal_id ?? "",
    }));
    downloadCSV(`wallet-ledger-${memberId}.csv`, toCSV(Object.keys(rows[0] ?? { Date: "" }), rows));
  };

  const exportWithdrawals = () => {
    const rows = filteredWithdrawals.map((w) => ({
      Requested: new Date(w.created_at).toISOString(),
      Method: w.method,
      Amount: Number(w.amount).toFixed(2),
      Currency: w.currency,
      Status: w.status,
      "Payment reference": w.payment_reference ?? "",
      "Admin notes": w.admin_notes ?? "",
      "Rejection reason": w.rejection_reason ?? "",
      "Paid at": w.paid_at ?? "",
    }));
    downloadCSV(`withdrawals-${memberId}.csv`, toCSV(Object.keys(rows[0] ?? { Requested: "" }), rows));
  };

  const currency = wallet?.currency ?? "EUR";

  if (walletLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading wallet…
      </div>
    );
  }

  if (!wallet) {
    return (
      <Card className="border-accent/30">
        <CardContent className="p-6 text-center space-y-2">
          <Wallet className="h-8 w-8 mx-auto text-muted-foreground" />
          <p className="text-sm font-body text-foreground">No wallet activity yet.</p>
          <p className="text-xs font-body text-muted-foreground">
            Your consultant wallet is created automatically when your first paid consultation is settled.
            TravelogueX withholds a 2.5% transaction fee; the remainder is credited here.
          </p>
        </CardContent>
      </Card>
    );
  }

  const handleCancel = async (id: string) => {
    try {
      await cancelMut.mutateAsync({ id, member_id: memberId });
      toast({ title: "Request cancelled", description: "Funds returned to available balance." });
    } catch (e: any) {
      toast({ title: "Cancel failed", description: e.message ?? String(e), variant: "destructive" });
    }
  };

  const eurNote = (amount: number) => {
    if (currency === "EUR" || !fx) return null;
    const eur = toEur(amount, currency, fx.rates);
    return `≈ ${formatMoney(eur, "EUR")}`;
  };

  return (
    <div className="space-y-4">
      {/* Balance cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-accent/40 bg-accent/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-body text-muted-foreground flex items-center gap-1.5">
              <Wallet className="h-3 w-3" /> Available balance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold text-accent">
              {formatMoney(Number(wallet.available_balance), currency)}
            </div>
            {eurNote(Number(wallet.available_balance)) && (
              <p className="text-[10px] text-muted-foreground mt-0.5">{eurNote(Number(wallet.available_balance))}</p>
            )}
            <Button
              size="sm"
              variant="default"
              className="mt-2 w-full"
              disabled={Number(wallet.available_balance) <= 0}
              onClick={() => setWithdrawOpen(true)}
            >
              Request withdrawal
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-body text-muted-foreground">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">
              {formatMoney(Number(wallet.pending_balance), currency)}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              {eurNote(Number(wallet.pending_balance)) ?? "Locked in open withdrawal requests"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-body text-muted-foreground">Lifetime earnings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">
              {formatMoney(Number(wallet.lifetime_earnings), currency)}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              {eurNote(Number(wallet.lifetime_earnings)) ?? `Fees withheld: ${formatMoney(Number(wallet.lifetime_fees), currency)}`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-body text-muted-foreground">Total withdrawn</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-display font-bold">
              {formatMoney(Number(wallet.lifetime_withdrawn), currency)}
            </div>
            {eurNote(Number(wallet.lifetime_withdrawn)) && (
              <p className="text-[10px] text-muted-foreground mt-0.5">{eurNote(Number(wallet.lifetime_withdrawn))}</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Withdrawals */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-display flex items-center gap-2">
            <ArrowUpCircle className="h-4 w-4 text-accent" /> Withdrawal requests
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <DateRangeExport
            from={wdFrom}
            to={wdTo}
            onFromChange={setWdFrom}
            onToChange={setWdTo}
            onExport={exportWithdrawals}
            disabled={filteredWithdrawals.length === 0}
            countLabel={`${filteredWithdrawals.length} request${filteredWithdrawals.length === 1 ? "" : "s"}`}
          />
          {filteredWithdrawals.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-xs font-body">
              {(!withdrawals || withdrawals.length === 0) ? "No withdrawal requests yet." : "No requests in this date range."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-body">
                <thead className="bg-muted/40 border-b border-border">
                  <tr className="text-left text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Requested</th>
                    <th className="px-3 py-2 font-medium">Method</th>
                    <th className="px-3 py-2 font-medium text-right">Amount</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 font-medium">Notes</th>
                    <th className="px-3 py-2 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredWithdrawals.map((w) => {
                    const sm = statusMeta[w.status];
                    const SI = sm.icon;
                    return (
                      <tr key={w.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                        <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(w.created_at)}</td>
                        <td className="px-3 py-2 uppercase text-[10px] tracking-wide">{w.method}</td>
                        <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                          {formatMoney(Number(w.amount), w.currency)}
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline" className={`text-[10px] gap-1 ${sm.className}`}>
                            <SI className="h-2.5 w-2.5" /> {sm.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground max-w-[240px] truncate" title={w.admin_notes ?? w.rejection_reason ?? ""}>
                          {w.rejection_reason ?? w.admin_notes ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-[11px] gap-1"
                            onClick={() => downloadWithdrawalPdf(w)}
                            title="Download PDF statement"
                          >
                            <FileDown className="h-3 w-3" /> PDF
                          </Button>
                          {w.status === "pending" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px]"
                              disabled={cancelMut.isPending}
                              onClick={() => handleCancel(w.id)}
                            >
                              Cancel
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-display flex items-center gap-2">
            <Coins className="h-4 w-4 text-accent" /> Transaction history
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <DateRangeExport
            from={ledgerFrom}
            to={ledgerTo}
            onFromChange={setLedgerFrom}
            onToChange={setLedgerTo}
            onExport={exportLedger}
            disabled={filteredLedger.length === 0}
            countLabel={`${filteredLedger.length} entr${filteredLedger.length === 1 ? "y" : "ies"}`}
          />
          {ledgerLoading ? (
            <div className="p-6 text-center text-muted-foreground text-xs">
              <Loader2 className="h-3 w-3 animate-spin inline mr-1.5" /> Loading…
            </div>
          ) : filteredLedger.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-xs font-body">
              {(!ledger || ledger.length === 0) ? "No transactions yet." : "No entries in this date range."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-body">
                <thead className="bg-muted/40 border-b border-border">
                  <tr className="text-left text-muted-foreground">
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Type</th>
                    <th className="px-3 py-2 font-medium">Notes</th>
                    <th className="px-3 py-2 font-medium text-right">Amount</th>
                    <th className="px-3 py-2 font-medium text-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLedger.map((tx: WalletTransaction) => {
                    const meta = typeMeta[tx.type] ?? typeMeta.adjustment;
                    const Icon = meta.icon;
                    return (
                      <tr key={tx.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30">
                        <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(tx.created_at)}</td>
                        <td className="px-3 py-2">
                          <Badge variant="outline" className={`text-[10px] gap-1 ${meta.color}`}>
                            <Icon className="h-2.5 w-2.5" /> {meta.label}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground max-w-[280px] truncate" title={tx.notes ?? ""}>
                          {tx.notes ?? "—"}
                        </td>
                        <td className={`px-3 py-2 text-right font-medium whitespace-nowrap ${meta.color}`}>
                          {meta.sign}
                          {formatMoney(Number(tx.amount), tx.currency)}
                        </td>
                        <td className="px-3 py-2 text-right text-foreground whitespace-nowrap">
                          {formatMoney(Number(tx.balance_after), tx.currency)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Monthly earnings PDF statement */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-display flex items-center gap-2">
            <FileDown className="h-4 w-4 text-accent" /> Monthly earnings statement
          </CardTitle>
          <p className="text-[11px] text-muted-foreground font-body">
            Download an auto-generated PDF summary of your commissions, fees and withdrawals for a chosen month.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs">Month</Label>
            <Input
              type="month"
              value={statementMonth}
              onChange={(e) => setStatementMonth(e.target.value)}
              className="h-9 text-xs w-[180px]"
            />
          </div>
          <Button onClick={downloadMonthlyStatement} disabled={!ledger || ledger.length === 0} className="gap-1.5">
            <FileDown className="h-3.5 w-3.5" /> Download PDF
          </Button>
        </CardContent>
      </Card>

      {/* Payout preferences */}
      <PayoutPreferencesCard memberId={memberId} />

      {/* WhatsApp */}
      <WhatsAppCard memberId={memberId} />

      <WithdrawalDialog open={withdrawOpen} onOpenChange={setWithdrawOpen} wallet={wallet} />
    </div>
  );
};

export default WalletTab;
