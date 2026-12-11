import { useEffect, useState } from "react";
import { Loader2, Settings2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  usePayoutPreferences,
  useSavePayoutPreferences,
} from "@/hooks/usePayoutPreferences";
import {
  useWithdrawalSettings,
  type WithdrawalMethod,
} from "@/hooks/useWallet";

interface Props {
  memberId: string;
}

const methodLabels: Record<WithdrawalMethod, string> = {
  eft: "Bank transfer (EFT)",
  paypal: "PayPal",
  payfast: "PayFast",
};

const CURRENCIES = ["EUR", "USD", "GBP", "ZAR", "AUD", "CAD"];

export default function PayoutPreferencesCard({ memberId }: Props) {
  const { toast } = useToast();
  const { data: prefs, isLoading } = usePayoutPreferences(memberId);
  const { data: settings } = useWithdrawalSettings();
  const saveMut = useSavePayoutPreferences();

  const [currency, setCurrency] = useState("EUR");
  const [method, setMethod] = useState<WithdrawalMethod>("eft");
  const [eft, setEft] = useState<Record<string, string>>({});
  const [paypal, setPaypal] = useState<Record<string, string>>({});
  const [payfast, setPayfast] = useState<Record<string, string>>({});

  useEffect(() => {
    if (prefs) {
      setCurrency(CURRENCIES.includes(prefs.default_currency) ? prefs.default_currency : "EUR");
      setMethod(prefs.default_method);
      setEft(prefs.eft_details ?? {});
      setPaypal(prefs.paypal_details ?? {});
      setPayfast(prefs.payfast_details ?? {});
    } else if (settings) {
      setMethod(settings.default_method);
    }
  }, [prefs, settings]);

  const enabled = settings?.enabled_methods ?? (["eft", "paypal", "payfast"] as WithdrawalMethod[]);

  const onSave = async () => {
    try {
      await saveMut.mutateAsync({
        member_id: memberId,
        default_currency: currency,
        default_method: method,
        eft_details: eft,
        paypal_details: paypal,
        payfast_details: payfast,
      });
      toast({ title: "Saved", description: "Payout preferences updated." });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message ?? String(e), variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-display flex items-center gap-2">
          <Settings2 className="h-4 w-4 text-accent" /> Payout preferences
        </CardTitle>
        <p className="text-[11px] text-muted-foreground font-body">
          Choose your default withdrawal destination and currency. These pre-fill every new withdrawal request.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            <Loader2 className="h-3 w-3 animate-spin inline mr-1.5" /> Loading…
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Default currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Default payout method</Label>
                <Select value={method} onValueChange={(v) => setMethod(v as WithdrawalMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {enabled.map((m) => (
                      <SelectItem key={m} value={m}>{methodLabels[m]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3 rounded-md border border-border p-3">
              <p className="text-[11px] font-body text-muted-foreground uppercase tracking-wide">EFT / Bank transfer</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input placeholder="Account holder name"
                  value={eft.account_name ?? ""}
                  onChange={(e) => setEft({ ...eft, account_name: e.target.value })} />
                <Input placeholder="Bank name"
                  value={eft.bank_name ?? ""}
                  onChange={(e) => setEft({ ...eft, bank_name: e.target.value })} />
                <Input placeholder="Account / IBAN"
                  value={eft.account_number ?? ""}
                  onChange={(e) => setEft({ ...eft, account_number: e.target.value })} />
                <Input placeholder="SWIFT / BIC"
                  value={eft.swift ?? ""}
                  onChange={(e) => setEft({ ...eft, swift: e.target.value })} />
              </div>
            </div>

            <div className="space-y-3 rounded-md border border-border p-3">
              <p className="text-[11px] font-body text-muted-foreground uppercase tracking-wide">PayPal</p>
              <Input placeholder="PayPal email" type="email"
                value={paypal.paypal_email ?? ""}
                onChange={(e) => setPaypal({ ...paypal, paypal_email: e.target.value })} />
            </div>

            <div className="space-y-3 rounded-md border border-border p-3">
              <p className="text-[11px] font-body text-muted-foreground uppercase tracking-wide">PayFast</p>
              <Input placeholder="PayFast account email / reference"
                value={payfast.payfast_reference ?? ""}
                onChange={(e) => setPayfast({ ...payfast, payfast_reference: e.target.value })} />
            </div>

            <div className="flex justify-end">
              <Button onClick={onSave} disabled={saveMut.isPending}>
                {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                Save preferences
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
