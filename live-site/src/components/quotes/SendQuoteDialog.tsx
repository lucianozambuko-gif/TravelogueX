import { useEffect, useState } from "react";
import { FileText, Loader2, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useDepositFeePct, useSendQuote } from "@/hooks/useAgentQuotes";
import {
  DEFAULT_VALID_DAYS,
  MAX_VALID_DAYS,
  addDays,
  draftToRow,
  feeFor,
  formatRand,
  isoDay,
  quoteErrorMessage,
  validateQuote,
  type QuoteDraft,
} from "@/lib/agentQuotes";

interface Props {
  agentMemberId: string;
  travellerMemberId: string;
  travellerName: string;
  trip?: { id: string; title: string } | null;
  children?: React.ReactNode;
}

const blank = (title = ""): QuoteDraft => ({
  title,
  details: "",
  travelStart: "",
  travelEnd: "",
  travellers: "",
  totalPrice: "",
  deposit: "",
  validUntil: addDays(isoDay(new Date()), DEFAULT_VALID_DAYS),
});

const SendQuoteDialog = ({ agentMemberId, travellerMemberId, travellerName, trip, children }: Props) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<QuoteDraft>(() => blank(trip?.title ?? ""));
  const send = useSendQuote();
  const { data: feePct = 0 } = useDepositFeePct(open);

  useEffect(() => {
    if (open) setDraft(blank(trip?.title ?? ""));
  }, [open, trip?.title]);

  const set = (key: keyof QuoteDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  const today = isoDay(new Date());
  const deposit = Number(draft.deposit) || 0;
  const { fee, payout } = feeFor(deposit, feePct);

  const submit = async () => {
    const problem = validateQuote(draft, today);
    if (problem) {
      toast({ title: "Check the quote", description: problem, variant: "destructive" });
      return;
    }
    try {
      await send.mutateAsync({
        ...draftToRow(draft),
        agent_member_id: agentMemberId,
        traveler_member_id: travellerMemberId,
        trip_id: trip?.id ?? null,
      });
      toast({ title: "Quote sent", description: `${travellerName} can now pay the deposit on TravelogueX.` });
      setOpen(false);
    } catch (err) {
      toast({ title: "Quote not sent", description: quoteErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button size="sm" variant="outline" className="text-xs font-body gap-1.5">
            <FileText className="h-3 w-3" /> Send a quote
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-base text-foreground">Quote for {travellerName}</DialogTitle>
          <DialogDescription className="text-xs font-body">
            {travellerName} pays the deposit here on TravelogueX. You arrange the balance with them as your quote says.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 font-body">
          <div>
            <Label htmlFor="q-title" className="text-xs">Title</Label>
            <Input id="q-title" value={draft.title} onChange={set("title")} maxLength={140} placeholder="7 nights in Cape Town" />
          </div>
          <div>
            <Label htmlFor="q-details" className="text-xs">What's included</Label>
            <Textarea
              id="q-details"
              value={draft.details}
              onChange={set("details")}
              maxLength={4000}
              className="min-h-[110px] text-sm"
              placeholder="Stays, transfers, tours, what's not included, and how and when the balance is paid."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="q-start" className="text-xs">Trip starts</Label>
              <Input id="q-start" type="date" value={draft.travelStart} onChange={set("travelStart")} />
            </div>
            <div>
              <Label htmlFor="q-end" className="text-xs">Trip ends</Label>
              <Input id="q-end" type="date" value={draft.travelEnd} min={draft.travelStart || undefined} onChange={set("travelEnd")} />
            </div>
            <div>
              <Label htmlFor="q-people" className="text-xs">Travellers</Label>
              <Input id="q-people" type="number" min={1} max={99} step={1} value={draft.travellers} onChange={set("travellers")} />
            </div>
            <div>
              <Label htmlFor="q-valid" className="text-xs">Valid until</Label>
              <Input
                id="q-valid"
                type="date"
                value={draft.validUntil}
                min={today}
                max={addDays(today, MAX_VALID_DAYS)}
                onChange={set("validUntil")}
              />
            </div>
            <div>
              <Label htmlFor="q-total" className="text-xs">Total price (ZAR)</Label>
              <Input id="q-total" type="number" min={1} step="0.01" inputMode="decimal" value={draft.totalPrice} onChange={set("totalPrice")} />
            </div>
            <div>
              <Label htmlFor="q-deposit" className="text-xs">Deposit due now (ZAR)</Label>
              <Input id="q-deposit" type="number" min={10} step="0.01" inputMode="decimal" value={draft.deposit} onChange={set("deposit")} />
            </div>
          </div>

          {deposit > 0 && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-0.5">
              <p>
                {travellerName} pays <span className="text-foreground font-medium">{formatRand(deposit)}</span> through PayFast.
              </p>
              {feePct > 0 ? (
                <p>
                  TravelogueX keeps {feePct}% ({formatRand(fee)}), and {formatRand(payout)} goes to your wallet.
                </p>
              ) : (
                <p>The full deposit goes to your wallet once it's paid.</p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} className="text-xs">Cancel</Button>
            <Button
              size="sm"
              onClick={submit}
              disabled={send.isPending}
              className="bg-accent text-accent-foreground hover:bg-gold-dark text-xs gap-1.5"
            >
              {send.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
              Send quote
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendQuoteDialog;
