import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { formatMoney } from "@/lib/consultancyPricing";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useSendConsultancyRequest } from "@/hooks/useConsultancyRequest";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string;
  memberName: string;
  rate: number;
  currency: string;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

/**
 * Ask a member for advice. The request lands in their Messages; the two of you
 * agree the session and payment directly. TravelogueX takes no payment or fee.
 */
const ConsultancyBookingDialog = ({ open, onOpenChange, memberId, memberName, rate, currency }: Props) => {
  const { currency: viewerCurrency, convert, format: fmtCurrency } = useCurrency();
  const send = useSendConsultancyRequest();
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const firstName = memberName.split(" ")[0] || memberName;
  const showConverted = viewerCurrency.toUpperCase() !== currency.toUpperCase();

  const handleSend = async () => {
    try {
      await send.mutateAsync({ consultantId: memberId, message: message.trim() });
      setSent(true);
      setMessage("");
    } catch (e) {
      toast({ title: "Request not sent", description: errorText(e), variant: "destructive" });
    }
  };

  const close = (next: boolean) => {
    if (!next) setSent(false);
    onOpenChange(next);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Ask {firstName} for advice</DialogTitle>
          <DialogDescription className="font-body text-xs leading-relaxed">
            {firstName} charges {formatMoney(rate, currency)} a session
            {showConverted && <> (about {fmtCurrency(convert(rate, currency))})</>}. You agree the time and pay {firstName} directly.
            TravelogueX takes no payment and no fee.
          </DialogDescription>
        </DialogHeader>

        {sent ? (
          <div className="space-y-3 font-body text-sm">
            <p className="text-foreground">Your request is in {firstName}'s Messages. Their reply will show in yours.</p>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button variant="outline" onClick={() => close(false)}>Close</Button>
              <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
                <Link to="/messages">Open Messages</Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <Label htmlFor="advice-request" className="text-xs font-medium">What do you need help with?</Label>
              <Textarea
                id="advice-request"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder="Where you're going, when, and what you'd like to know."
                className="mt-1 font-body text-sm"
              />
            </div>
            <DialogFooter>
              <Button
                onClick={handleSend}
                disabled={send.isPending || message.trim().length < 10}
                className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body"
              >
                {send.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Send request
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ConsultancyBookingDialog;
