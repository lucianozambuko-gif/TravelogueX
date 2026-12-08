import { useState } from "react";
import { Loader2, ArrowUpCircle, CheckCircle2, XCircle, Clock, Ban, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import {
  useAllWithdrawals,
  useUpdateWithdrawal,
  useWithdrawalSettings,
  useUpdateWithdrawalSetting,
  type WithdrawalStatus,
  type WithdrawalRequest,
  type WithdrawalMethod,
} from "@/hooks/useWallet";
import { formatMoney } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import MemberAvatar from "@/components/MemberAvatar";
import { downloadPDF, generateWithdrawalStatementPDF } from "@/lib/pdfStatements";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

const statusMeta: Record<WithdrawalStatus, { label: string; className: string; icon: React.ComponentType<{ className?: string }> }> = {
  pending:   { label: "Pending",   className: "bg-amber-500/15 text-amber-600 border-amber-500/30", icon: Clock },
  approved:  { label: "Approved",  className: "bg-blue-500/15 text-blue-600 border-blue-500/30",   icon: CheckCircle2 },
  paid:      { label: "Paid",      className: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30", icon: CheckCircle2 },
  rejected:  { label: "Rejected",  className: "bg-destructive/15 text-destructive border-destructive/30", icon: XCircle },
  cancelled: { label: "Cancelled", className: "bg-muted text-muted-foreground border-border",      icon: Ban },
};

type WithdrawalRow = WithdrawalRequest & {
  members: { id: string; full_name: string; avatar_url: string | null; contact_email: string | null } | null;
};

interface ActionState {
  request: WithdrawalRow | null;
  action: "approve" | "reject" | "paid" | null;
}

export default function AdminWithdrawalsSection() {
  const [statusFilter, setStatusFilter] = useState<WithdrawalStatus | "all">("pending");
  const { data: withdrawals, isLoading } = useAllWithdrawals(statusFilter);
  const { convert: convertCcy, format: formatCcy } = useCurrency();
  const [wFrom, setWFrom] = useState("");
  const [wTo, setWTo] = useState("");
  const filteredW = (withdrawals ?? []).filter((w: any) => {
    if (!wFrom && !wTo) return true;
    const t = new Date(w.created_at).getTime();
    if (wFrom && t < new Date(wFrom + "T00:00:00").getTime()) return false;
    if (wTo && t > new Date(wTo + "T23:59:59").getTime()) return false;
    return true;
  });
  const exportWithdrawals = () => {
    if (filteredW.length === 0) return;
    const rows = filteredW.map((w: any) => ({
      Requested: new Date(w.created_at).toISOString(),
      Consultant: w.members?.full_name ?? "",
      Email: w.members?.contact_email ?? "",
      Method: w.method,
      Amount: Number(w.amount).toFixed(2),
      Currency: w.currency,
      Status: w.status,
      "Payout details": JSON.stringify(w.payout_details ?? {}),
      "Payment reference": w.payment_reference ?? "",
      "Admin notes": w.admin_notes ?? "",
      "Rejection reason": w.rejection_reason ?? "",
      "Processed at": w.processed_at ?? "",
      "Paid at": w.paid_at ?? "",
    }));
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map(r => headers.map(h => {
      const v = (r as any)[h] ?? "";
      const s = String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g,'""')}"` : s;
    }).join(","))].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `withdrawals-${statusFilter}-${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const { data: settings } = useWithdrawalSettings();
  const updateMut = useUpdateWithdrawal();
  const settingMut = useUpdateWithdrawalSetting();

  const [actionState, setActionState] = useState<ActionState>({ request: null, action: null });
  const [adminNotes, setAdminNotes] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  // Local settings form values (uncontrolled until save)
  const [minWith, setMinWith] = useState<string>("");
  const [procDays, setProcDays] = useState<string>("");
  const [feePct, setFeePct] = useState<string>("");

  const openAction = (request: WithdrawalRow, action: "approve" | "reject" | "paid") => {
    setActionState({ request, action });
    setAdminNotes(request.admin_notes ?? "");
    setPaymentReference(request.payment_reference ?? "");
    setRejectionReason("");
  };

  const closeAction = () => setActionState({ request: null, action: null });

  const confirmAction = async () => {
    if (!actionState.request || !actionState.action) return;
    const id = actionState.request.id;
    const a = actionState.action;
    try {
      if (a === "approve") {
        await updateMut.mutateAsync({ id, status: "approved", admin_notes: adminNotes || undefined });
        toast({ title: "Approved", description: "Marked as approved. Pay it out and then mark as paid." });
      } else if (a === "paid") {
        if (!paymentReference) {
          toast({ title: "Reference required", description: "Provide the payment reference.", variant: "destructive" });
          return;
        }
        await updateMut.mutateAsync({
          id,
          status: "paid",
          admin_notes: adminNotes || undefined,
          payment_reference: paymentReference,
        });
        toast({ title: "Marked paid", description: "Consultant balance updated and ledger recorded." });
      } else if (a === "reject") {
        if (!rejectionReason) {
          toast({ title: "Reason required", description: "Provide a rejection reason.", variant: "destructive" });
          return;
        }
        await updateMut.mutateAsync({
          id,
          status: "rejected",
          rejection_reason: rejectionReason,
          admin_notes: adminNotes || undefined,
        });
        toast({ title: "Rejected", description: "Funds returned to consultant's available balance." });
      }
      closeAction();
    } catch (e: any) {
      toast({ title: "Action failed", description: e.message ?? String(e), variant: "destructive" });
    }
  };

  const saveSetting = async (key: string, value: any, label: string) => {
    try {
      await settingMut.mutateAsync({ setting_key: key, setting_value: value });
      toast({ title: "Saved", description: `${label} updated.` });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message ?? String(e), variant: "destructive" });
    }
  };

  const toggleMethod = async (m: WithdrawalMethod) => {
    const current = settings?.enabled_methods ?? [];
    const next = current.includes(m) ? current.filter((x) => x !== m) : [...current, m];
    if (next.length === 0) {
      toast({ title: "Can't disable all", description: "At least one method must be enabled.", variant: "destructive" });
      return;
    }
    await saveSetting("enabled_methods", next, "Enabled methods");
  };

  return (
    <div className="space-y-6">
      {/* Settings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-display">Withdrawal settings</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <Label className="text-xs">Minimum withdrawal (EUR)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type="number"
                min={0}
                placeholder={String(settings?.min_withdrawal_eur ?? 50)}
                value={minWith}
                onChange={(e) => setMinWith(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!minWith || settingMut.isPending}
                onClick={() => {
                  saveSetting("min_withdrawal_eur", Number(minWith), "Minimum withdrawal");
                  setMinWith("");
                }}
              >
                Save
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Currently: {settings?.min_withdrawal_eur ?? 50} EUR
            </p>
          </div>
          <div>
            <Label className="text-xs">Processing window (business days)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type="number"
                min={1}
                placeholder={String(settings?.processing_days ?? 5)}
                value={procDays}
                onChange={(e) => setProcDays(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!procDays || settingMut.isPending}
                onClick={() => {
                  saveSetting("processing_days", Number(procDays), "Processing days");
                  setProcDays("");
                }}
              >
                Save
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Currently: {settings?.processing_days ?? 5} days
            </p>
          </div>
          <div>
            <Label className="text-xs">Enabled payout methods</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {(["eft", "paypal", "payfast"] as WithdrawalMethod[]).map((m) => {
                const enabled = settings?.enabled_methods?.includes(m);
                return (
                  <Button
                    key={m}
                    size="sm"
                    variant={enabled ? "default" : "outline"}
                    className="h-7 text-[11px] uppercase"
                    onClick={() => toggleMethod(m)}
                    disabled={settingMut.isPending}
                  >
                    {m}
                  </Button>
                );
              })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Default: {settings?.default_method ?? "eft"} (EFT is recommended default)
            </p>
          </div>
          <div>
            <Label className="text-xs">Consultation transaction fee (%)</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type="number"
                min={0}
                max={50}
                step="0.1"
                placeholder={String(settings?.consultation_fee_pct ?? 2.5)}
                value={feePct}
                onChange={(e) => setFeePct(e.target.value)}
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!feePct || settingMut.isPending}
                onClick={() => {
                  const n = Number(feePct);
                  if (!Number.isFinite(n) || n < 0 || n > 50) {
                    toast({ title: "Invalid fee", description: "Enter a percentage between 0 and 50.", variant: "destructive" });
                    return;
                  }
                  saveSetting("consultation_fee_pct", n, "Transaction fee");
                  setFeePct("");
                }}
              >
                Save
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Currently: {settings?.consultation_fee_pct ?? 2.5}% per booking · withheld from consultant payout
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Withdrawal requests */}
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base font-display flex items-center gap-2">
            <ArrowUpCircle className="h-4 w-4 text-accent" />
            Withdrawal requests
          </CardTitle>
          <Tabs value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
            <TabsList className="h-8">
              <TabsTrigger value="pending" className="text-[11px] h-6 px-2">Pending</TabsTrigger>
              <TabsTrigger value="approved" className="text-[11px] h-6 px-2">Approved</TabsTrigger>
              <TabsTrigger value="paid" className="text-[11px] h-6 px-2">Paid</TabsTrigger>
              <TabsTrigger value="rejected" className="text-[11px] h-6 px-2">Rejected</TabsTrigger>
              <TabsTrigger value="all" className="text-[11px] h-6 px-2">All</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <div className="flex flex-wrap items-end gap-2 px-3 py-2 bg-muted/30 border-b border-border">
            <div className="space-y-0.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wide block">From</label>
              <Input type="date" value={wFrom} onChange={(e)=>setWFrom(e.target.value)} className="h-8 text-xs w-[140px]" />
            </div>
            <div className="space-y-0.5">
              <label className="text-[10px] text-muted-foreground uppercase tracking-wide block">To</label>
              <Input type="date" value={wTo} onChange={(e)=>setWTo(e.target.value)} className="h-8 text-xs w-[140px]" />
            </div>
            {(wFrom || wTo) && (
              <Button size="sm" variant="ghost" className="h-8 text-[11px]" onClick={()=>{setWFrom("");setWTo("");}}>Clear</Button>
            )}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground font-body">{filteredW.length} request{filteredW.length === 1 ? "" : "s"}</span>
              <Button size="sm" variant="outline" className="h-8 text-[11px]" disabled={filteredW.length === 0} onClick={exportWithdrawals}>
                Export CSV
              </Button>
            </div>
          </div>
          {isLoading ? (
            <div className="p-6 text-center text-muted-foreground text-xs">
              <Loader2 className="h-3 w-3 animate-spin inline mr-1.5" /> Loading…
            </div>
          ) : filteredW.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground text-xs">No requests in this view.</div>
          ) : (
            <table className="w-full text-xs font-body">
              <thead className="bg-muted/40 border-b border-border">
                <tr className="text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Requested</th>
                  <th className="px-3 py-2 font-medium">Consultant</th>
                  <th className="px-3 py-2 font-medium">Method</th>
                  <th className="px-3 py-2 font-medium">Payout details</th>
                  <th className="px-3 py-2 font-medium text-right">Amount</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(filteredW as WithdrawalRow[]).map((w) => {
                  const sm = statusMeta[w.status];
                  const SI = sm.icon;
                  return (
                    <tr key={w.id} className="border-b border-border/60 last:border-0 hover:bg-muted/30 align-top">
                      <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(w.created_at)}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <MemberAvatar
                            currentUrl={w.members?.avatar_url ?? undefined}
                            size="sm"
                            fallbackInitials={(w.members?.full_name ?? "??").slice(0, 2).toUpperCase()}
                          />
                          <div>
                            <div>{w.members?.full_name ?? "Unknown"}</div>
                            <div className="text-[10px] text-muted-foreground">{w.members?.contact_email ?? "—"}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 uppercase text-[10px] tracking-wide">{w.method}</td>
                      <td className="px-3 py-2 text-muted-foreground text-[11px] max-w-[260px]">
                        <pre className="whitespace-pre-wrap break-all font-body text-[11px]">
                          {Object.entries(w.payout_details ?? {})
                            .filter(([, v]) => v != null && v !== "")
                            .map(([k, v]) => `${k}: ${v}`)
                            .join("\n") || "—"}
                        </pre>
                      </td>
                      <td className="px-3 py-2 text-right font-medium whitespace-nowrap" title={`Native: ${formatMoney(Number(w.amount), w.currency)}`}>
                        {formatCcy(convertCcy(Number(w.amount), w.currency))}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant="outline" className={`text-[10px] gap-1 ${sm.className}`}>
                          <SI className="h-2.5 w-2.5" /> {sm.label}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap space-x-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-[11px]"
                          title="Download PDF statement"
                          onClick={() => {
                            const doc = generateWithdrawalStatementPDF({
                              withdrawal: w,
                              member: { full_name: w.members?.full_name, contact_email: w.members?.contact_email },
                            });
                            downloadPDF(doc, `withdrawal-${w.id.slice(0, 8)}.pdf`);
                          }}
                        >
                          PDF
                        </Button>
                        {w.status === "pending" && (
                          <>
                            <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={() => openAction(w, "approve")}>
                              Approve
                            </Button>
                            <Button size="sm" variant="destructive" className="h-7 text-[11px]" onClick={() => openAction(w, "reject")}>
                              Reject
                            </Button>
                          </>
                        )}
                        {w.status === "approved" && (
                          <Button size="sm" variant="default" className="h-7 text-[11px]" onClick={() => openAction(w, "paid")}>
                            Mark paid
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Action dialog */}
      <Dialog open={actionState.request !== null} onOpenChange={(o) => !o && closeAction()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="capitalize flex items-center gap-2">
              <Wallet className="h-4 w-4" /> {actionState.action} withdrawal
            </DialogTitle>
            {actionState.request && (
              <DialogDescription>
                {actionState.request.members?.full_name} ·{" "}
                {formatCcy(convertCcy(Number(actionState.request.amount), actionState.request.currency))} (native: {formatMoney(Number(actionState.request.amount), actionState.request.currency)}) ·{" "}
                {actionState.request.method.toUpperCase()}
              </DialogDescription>
            )}
          </DialogHeader>

          <div className="space-y-3">
            {actionState.action === "paid" && (
              <div>
                <Label htmlFor="ref">Payment reference *</Label>
                <Input
                  id="ref"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="Bank transaction ID / PayPal ID"
                />
              </div>
            )}
            {actionState.action === "reject" && (
              <div>
                <Label htmlFor="reason">Rejection reason *</Label>
                <Textarea
                  id="reason"
                  rows={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Visible to the consultant"
                />
              </div>
            )}
            <div>
              <Label htmlFor="notes">Internal notes</Label>
              <Textarea
                id="notes"
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeAction} disabled={updateMut.isPending}>Cancel</Button>
            <Button onClick={confirmAction} disabled={updateMut.isPending}>
              {updateMut.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
