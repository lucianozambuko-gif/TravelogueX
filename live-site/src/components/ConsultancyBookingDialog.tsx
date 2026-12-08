import { useEffect, useRef, useState } from "react";
import { Loader2, Upload, CreditCard, Banknote, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { formatMoney, formatFeePct, getConversionNote, getPayout, getPlatformFee, validateRate } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useConsultationFeeRate } from "@/hooks/useWallet";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string;
  memberName: string;
  rate: number;
  currency: string;
}

type PaymentMethod = "payfast" | "eft";

const ConsultancyBookingDialog = ({ open, onOpenChange, memberId, memberName, rate, currency }: Props) => {
  const { user } = useAuth();
  const { currency: viewerCurrency, convert, format: fmtCurrency, toZar } = useCurrency();
  const feeRate = useConsultationFeeRate();
  const feePctLabel = formatFeePct(feeRate);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [method, setMethod] = useState<PaymentMethod>("payfast");
  const [eftEnabled, setEftEnabled] = useState(false);
  const [eftSettings, setEftSettings] = useState<Record<string, string>>({});
  const [eftReference, setEftReference] = useState("");
  const [eftProofFile, setEftProofFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.from("payment_settings").select("setting_key, setting_value").then(({ data }) => {
      if (!data) return;
      const map: Record<string, string> = {};
      data.forEach((row: any) => {
        if (row.setting_key.startsWith("eft_")) map[row.setting_key] = row.setting_value;
      });
      setEftSettings(map);
      setEftEnabled(map.eft_enabled === "true");
    });
  }, []);

  const platformFee = getPlatformFee(rate, currency, feeRate);
  const payout = getPayout(rate, currency, feeRate);
  const rateError = validateRate(rate, currency);
  const conversionNote = getConversionNote(currency, feeRate);
  const showLocal = (amount: number) => fmtCurrency(convert(amount, currency));

  const handlePayFast = async () => {
    const { data: session, error: insertErr } = await (supabase.from("consultancy_sessions") as any)
      .insert({
        member_id: memberId,
        client_user_id: user!.id,
        rate,
        currency,
        platform_fee: platformFee,
        payout_amount: payout,
        notes: notes.trim() || null,
      })
      .select()
      .single();
    if (insertErr || !session) throw insertErr || new Error("Failed to create session");

    const origin = window.location.origin;
    const zarAmount = Number(toZar(rate, currency).toFixed(2));
    const { data, error } = await supabase.functions.invoke("payfast-payment", {
      body: {
        paymentType: "consultancy_session",
        amount: zarAmount,
        itemName: `Consultancy Session — ${memberName}`,
        userId: user!.id,
        memberId,
        consultancySessionId: session.id,
        returnUrl: `${origin}/dashboard?booking=success`,
        cancelUrl: `${origin}/members/${memberId}?booking=cancelled`,
      },
    });
    if (error) throw error;

    const form = document.createElement("form");
    form.method = "POST";
    form.action = data.paymentUrl;
    Object.entries(data.paymentData).forEach(([k, v]) => {
      const i = document.createElement("input");
      i.type = "hidden"; i.name = k; i.value = v as string;
      form.appendChild(i);
    });
    document.body.appendChild(form);
    form.submit();
  };

  const handleEft = async () => {
    if (!eftReference.trim()) {
      toast({ title: "Reference required", description: "Please enter a payment reference.", variant: "destructive" });
      return;
    }
    if (!eftProofFile) {
      toast({
        title: "Proof of payment required",
        description: "Please upload a screenshot or PDF of your EFT transfer before submitting.",
        variant: "destructive",
      });
      return;
    }

    // Create pending consultancy session (will be marked paid by admin on EFT approval)
    const { data: session, error: insertErr } = await (supabase.from("consultancy_sessions") as any)
      .insert({
        member_id: memberId,
        client_user_id: user!.id,
        rate,
        currency,
        platform_fee: platformFee,
        payout_amount: payout,
        notes: notes.trim() || null,
      })
      .select()
      .single();
    if (insertErr || !session) throw insertErr || new Error("Failed to create session");

    // Upload proof
    const ext = eftProofFile.name.split(".").pop();
    const path = `${user!.id}/consultancy-${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage.from("eft-proofs").upload(path, eftProofFile);
    if (uploadErr) throw uploadErr;
    const { data: urlData } = supabase.storage.from("eft-proofs").getPublicUrl(path);

    // Record EFT request linked to the session
    const viewerAmount = Number(convert(rate, currency).toFixed(2));
    const { error } = await (supabase.from("eft_payments") as any).insert({
      user_id: user!.id,
      member_id: memberId,
      package_type: "consultancy_session",
      amount: viewerAmount,
      currency: viewerCurrency,
      reference: eftReference.trim(),
      proof_url: urlData.publicUrl,
      consultancy_session_id: session.id,
    });
    if (error) throw error;

    toast({
      title: "EFT booking submitted",
      description: "Your booking will be confirmed once an admin verifies your bank transfer.",
    });
    onOpenChange(false);
  };

  const handleBook = async () => {
    if (!user) {
      toast({ title: "Please sign in", description: "You need an account to book a session.", variant: "destructive" });
      return;
    }
    if (rateError) {
      toast({ title: "Cannot book", description: rateError, variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      if (method === "eft") {
        await handleEft();
      } else {
        await handlePayFast();
      }
    } catch (err: any) {
      toast({ title: "Booking failed", description: err?.message || "Something went wrong", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Book a session with {memberName}</DialogTitle>
          <DialogDescription className="text-xs font-body">
            Choose your preferred payment method to complete the booking.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-md border border-accent/30 bg-muted/40 p-3 text-xs font-body space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Session price</span>
              <span className="text-foreground font-medium">{showLocal(rate)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Transaction fee ({feePctLabel})</span>
              <span className="text-foreground">-{showLocal(platformFee)}</span>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-1 mt-1">
              <span className="text-foreground">Consultant receives</span>
              <span className="text-foreground font-semibold">{showLocal(payout)}</span>
            </div>
            <p className="text-[10px] text-muted-foreground pt-1.5 leading-relaxed">
              Amounts shown in <span className="font-medium text-foreground">{viewerCurrency}</span>, converted
              from the consultant's listed price ({formatMoney(rate, currency)}) at live rates.
            </p>
            {conversionNote && (
              <p className="text-[10px] text-muted-foreground/80 leading-relaxed border-t border-border/60 pt-1.5">
                {conversionNote}
              </p>
            )}
          </div>

          <div>
            <Label className="text-xs font-medium">What would you like help with? (optional)</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Briefly describe your trip or question…"
              className="mt-1 font-body"
              rows={2}
              maxLength={1000}
            />
          </div>

          {eftEnabled && (
            <div className="space-y-2">
              <Label className="text-xs font-medium">Payment method</Label>
              <RadioGroup value={method} onValueChange={(v) => setMethod(v as PaymentMethod)} className="grid grid-cols-2 gap-2">
                <label className={`flex items-center gap-2 rounded-md border p-2.5 cursor-pointer text-xs font-body ${method === "payfast" ? "border-accent bg-accent/10" : "border-border"}`}>
                  <RadioGroupItem value="payfast" />
                  <CreditCard className="h-3.5 w-3.5" /> PayFast
                </label>
                <label className={`flex items-center gap-2 rounded-md border p-2.5 cursor-pointer text-xs font-body ${method === "eft" ? "border-accent bg-accent/10" : "border-border"}`}>
                  <RadioGroupItem value="eft" />
                  <Banknote className="h-3.5 w-3.5" /> Bank EFT
                </label>
              </RadioGroup>
            </div>
          )}

          {method === "eft" && eftEnabled && (
            <div className="space-y-3 rounded-md border border-border bg-muted/30 p-3">
              <Alert className="py-2">
                <AlertCircle className="h-3.5 w-3.5" />
                <AlertDescription className="text-[11px] font-body">
                  Transfer the amount to the account below, then upload your proof of payment.
                  An admin must verify the deposit before the session is confirmed and the consultant is notified.
                </AlertDescription>
              </Alert>

              <div className="space-y-1 text-[11px] font-body">
                {eftSettings.eft_bank_name && <p className="text-muted-foreground"><span className="font-medium text-foreground">Bank:</span> {eftSettings.eft_bank_name}</p>}
                {eftSettings.eft_account_holder && <p className="text-muted-foreground"><span className="font-medium text-foreground">Account Holder:</span> {eftSettings.eft_account_holder}</p>}
                {eftSettings.eft_account_number && <p className="text-muted-foreground"><span className="font-medium text-foreground">Account #:</span> <span className="font-mono">{eftSettings.eft_account_number}</span></p>}
                {eftSettings.eft_branch_code && <p className="text-muted-foreground"><span className="font-medium text-foreground">Branch:</span> <span className="font-mono">{eftSettings.eft_branch_code}</span></p>}
                {eftSettings.eft_swift_code && <p className="text-muted-foreground"><span className="font-medium text-foreground">SWIFT:</span> <span className="font-mono">{eftSettings.eft_swift_code}</span></p>}
                {eftSettings.eft_iban && <p className="text-muted-foreground"><span className="font-medium text-foreground">IBAN:</span> <span className="font-mono">{eftSettings.eft_iban}</span></p>}
                <p className="text-muted-foreground"><span className="font-medium text-foreground">Amount:</span> {showLocal(rate)}</p>
                {eftSettings.eft_reference_instructions && (
                  <p className="text-accent">{eftSettings.eft_reference_instructions}</p>
                )}
              </div>

              <div>
                <Label className="text-[11px]">Your payment reference *</Label>
                <Input
                  value={eftReference}
                  onChange={(e) => setEftReference(e.target.value)}
                  placeholder="e.g. CONS-YOURNAME"
                  className="mt-1 h-8 text-xs"
                  maxLength={100}
                />
              </div>

              <div>
                <Label className="text-[11px]">Proof of payment *</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => setEftProofFile(e.target.files?.[0] || null)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full mt-1 h-8 text-xs"
                >
                  <Upload className="h-3 w-3 mr-1.5" />
                  {eftProofFile ? eftProofFile.name : "Upload screenshot or PDF"}
                </Button>
              </div>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting} className="font-body text-xs">
              Cancel
            </Button>
            <Button
              onClick={handleBook}
              disabled={submitting || !!rateError || (method === "eft" && (!eftReference.trim() || !eftProofFile))}
              className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs"
            >
              {submitting ? (
                <><Loader2 className="h-3 w-3 mr-1.5 animate-spin" /> {method === "eft" ? "Submitting…" : "Redirecting…"}</>
              ) : method === "eft" ? (
                `Submit EFT booking (${showLocal(rate)})`
              ) : (
                `Pay ${showLocal(rate)} with PayFast`
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ConsultancyBookingDialog;
