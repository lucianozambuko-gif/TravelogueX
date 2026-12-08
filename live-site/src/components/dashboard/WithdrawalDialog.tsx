import { useState, useEffect } from "react";
import { Loader2, Wallet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { formatMoney } from "@/lib/consultancyPricing";
import {
  useRequestWithdrawal,
  useWithdrawalSettings,
  type ConsultantWallet,
  type WithdrawalMethod,
} from "@/hooks/useWallet";

import { usePayoutPreferences } from "@/hooks/usePayoutPreferences";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wallet: ConsultantWallet;
}

const methodLabels: Record<WithdrawalMethod, string> = {
  eft: "Bank transfer (EFT)",
  paypal: "PayPal",
  payfast: "PayFast",
};

export default function WithdrawalDialog({ open, onOpenChange, wallet }: Props) {
  const { toast } = useToast();
  const { data: settings, isLoading: settingsLoading } = useWithdrawalSettings();
  const { data: prefs } = usePayoutPreferences(wallet.member_id);
  const requestMut = useRequestWithdrawal();

  const [amount, setAmount] = useState<string>("");
  const [method, setMethod] = useState<WithdrawalMethod>("eft");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (prefs) setMethod(prefs.default_method);
    else if (settings) setMethod(settings.default_method);
  }, [prefs, settings]);

  // Pre-fill saved payout details for the selected method.
  useEffect(() => {
    if (!prefs) return;
    if (method === "eft") setDetails({ ...(prefs.eft_details ?? {}) });
    else if (method === "paypal") setDetails({ ...(prefs.paypal_details ?? {}) });
    else if (method === "payfast") setDetails({ ...(prefs.payfast_details ?? {}) });
  }, [method, prefs]);

  useEffect(() => {
    if (open) {
      setAmount("");
      setNotes("");
    }
  }, [open]);

  const enabledMethods = settings?.enabled_methods ?? ["eft"];
  const minAmount = settings?.min_withdrawal_eur ?? 50;
  const available = Number(wallet.available_balance);
  const numericAmount = Number(amount);

  const validate = (): string | null => {
    if (!numericAmount || numericAmount <= 0) return "Enter a valid amount.";
    if (numericAmount < minAmount) return `Minimum withdrawal is ${formatMoney(minAmount, wallet.currency)}.`;
    if (numericAmount > available) return "Amount exceeds available balance.";
    if (method === "eft" && (!details.account_name || !details.account_number || !details.bank_name)) {
      return "Please complete all bank details.";
    }
    if (method === "paypal" && !details.paypal_email) return "PayPal email is required.";
    if (method === "payfast" && !details.payfast_reference) return "PayFast reference is required.";
    return null;
  };

  const onSubmit = async () => {
    const err = validate();
    if (err) {
      toast({ title: "Cannot submit", description: err, variant: "destructive" });
      return;
    }
    try {
      await requestMut.mutateAsync({
        wallet_id: wallet.id,
        member_id: wallet.member_id,
        amount: numericAmount,
        currency: wallet.currency,
        method,
        payout_details: { ...details, ...(notes ? { notes } : {}) },
      });
      toast({
        title: "Withdrawal requested",
        description: `Your request for ${formatMoney(numericAmount, wallet.currency)} is pending admin review. Processing usually takes ${settings?.processing_days ?? 5} business days.`,
      });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Failed to submit", description: e.message ?? String(e), variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display">
            <Wallet className="h-4 w-4 text-accent" /> Request withdrawal
          </DialogTitle>
          <DialogDescription>
            Available: <span className="font-medium text-foreground">{formatMoney(available, wallet.currency)}</span>
            {settings && (
              <> · Min: {formatMoney(minAmount, wallet.currency)} · Processed in ~{settings.processing_days} business days</>
            )}
          </DialogDescription>
        </DialogHeader>

        {settingsLoading ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin inline mr-2" /> Loading…
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label htmlFor="amount">Amount ({wallet.currency})</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min={minAmount}
                max={available}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={String(minAmount)}
              />
            </div>

            <div>
              <Label>Payout method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as WithdrawalMethod)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {enabledMethods.map((m) => (
                    <SelectItem key={m} value={m}>{methodLabels[m]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {method === "eft" && (
              <div className="space-y-2">
                <Input
                  placeholder="Account holder name"
                  value={details.account_name ?? ""}
                  onChange={(e) => setDetails({ ...details, account_name: e.target.value })}
                />
                <Input
                  placeholder="Bank name"
                  value={details.bank_name ?? ""}
                  onChange={(e) => setDetails({ ...details, bank_name: e.target.value })}
                />
                <Input
                  placeholder="Account / IBAN number"
                  value={details.account_number ?? ""}
                  onChange={(e) => setDetails({ ...details, account_number: e.target.value })}
                />
                <Input
                  placeholder="SWIFT / BIC (optional)"
                  value={details.swift ?? ""}
                  onChange={(e) => setDetails({ ...details, swift: e.target.value })}
                />
              </div>
            )}

            {method === "paypal" && (
              <Input
                placeholder="PayPal email"
                type="email"
                value={details.paypal_email ?? ""}
                onChange={(e) => setDetails({ ...details, paypal_email: e.target.value })}
              />
            )}

            {method === "payfast" && (
              <Input
                placeholder="PayFast account email / reference"
                value={details.payfast_reference ?? ""}
                onChange={(e) => setDetails({ ...details, payfast_reference: e.target.value })}
              />
            )}

            <div>
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Any extra info for the admin team"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={requestMut.isPending}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={requestMut.isPending || settingsLoading}>
            {requestMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Submit request
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
