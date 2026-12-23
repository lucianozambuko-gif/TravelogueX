import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Loader2, Send } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import QuoteSentPanel from "@/components/quotes/QuoteSentPanel";
import { quotesLeft, useAgentTier, useEmailQuote, useSendQuote, useUpdateQuote } from "@/hooks/useAgentQuotes";
import { useMyAgentLinks } from "@/hooks/useAgentLinks";
import { linkHost } from "@/lib/agentLinks";
import {
  DEFAULT_VALID_DAYS,
  MAX_FLIGHT_URL,
  MAX_QUOTE_LINKS,
  MAX_VALID_DAYS,
  addDays,
  draftFromQuote,
  draftToRow,
  isoDay,
  quoteErrorMessage,
  validateQuote,
  type AgentQuote,
  type QuoteDraft,
} from "@/lib/agentQuotes";
import { QUOTE_EMAILS_ON } from "@/lib/quoteEmailSwitch";
import type { QuoteEmailResult } from "@/lib/quoteShare";

interface Props {
  agentMemberId: string;
  travellerMemberId: string;
  travellerName: string;
  trip?: { id: string; title: string } | null;
  children?: React.ReactNode;
  /** new (default), edit an open quote, or copy a quote into a new one for the same traveller. */
  mode?: "new" | "edit" | "copy";
  /** The quote to edit or copy. */
  quote?: AgentQuote;
}

const blank = (title = ""): QuoteDraft => ({
  title,
  details: "",
  travelStart: "",
  travelEnd: "",
  travellers: "",
  totalPrice: "",
  validUntil: addDays(isoDay(new Date()), DEFAULT_VALID_DAYS),
  linkIds: [],
  flightUrl: "",
});

const SendQuoteDialog = ({ agentMemberId, travellerMemberId, travellerName, trip, children, mode = "new", quote }: Props) => {
  const editing = mode === "edit" && !!quote;
  const startDraft = () =>
    quote && mode !== "new" ? draftFromQuote(quote, mode === "edit" ? "edit" : "copy") : blank(trip?.title ?? "");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<QuoteDraft>(startDraft);
  const send = useSendQuote();
  const update = useUpdateQuote();
  const emailQuote = useEmailQuote();
  /** The quote just saved, and how its email went. */
  const [saved, setSaved] = useState<{ quote: AgentQuote; email?: QuoteEmailResult } | null>(null);
  const busy = send.isPending || update.isPending;
  const { data: myLinks = [] } = useMyAgentLinks(open ? agentMemberId : null);
  const { data: tier } = useAgentTier(open && !editing);
  const left = editing ? null : quotesLeft(tier);
  const outOfQuotes = left !== null && left <= 0;

  useEffect(() => {
    if (open) {
      setDraft(startDraft());
      setSaved(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key: keyof QuoteDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  const today = isoDay(new Date());

  const toggleLink = (id: string, on: boolean) =>
    setDraft((d) => ({
      ...d,
      linkIds: on ? [...d.linkIds.filter((x) => x !== id), id].slice(0, MAX_QUOTE_LINKS) : d.linkIds.filter((x) => x !== id),
    }));

  const submit = async () => {
    const problem = validateQuote(draft, today);
    if (problem) {
      toast({ title: "Check the quote", description: problem, variant: "destructive" });
      return;
    }
    try {
      const row = editing
        ? await update.mutateAsync({ id: quote.id, patch: draftToRow(draft) })
        : await send.mutateAsync({
            ...draftToRow(draft),
            agent_member_id: agentMemberId,
            traveler_member_id: travellerMemberId,
            trip_id: trip?.id ?? quote?.trip_id ?? null,
          });
      setSaved({ quote: row });
      if (!QUOTE_EMAILS_ON) return;
      const email = await emailQuote.mutateAsync(row.id);
      // The dialog may have been closed, or opened again, in the meantime.
      setSaved((s) => (s?.quote === row ? { quote: row, email } : s));
    } catch (err) {
      toast({ title: editing ? "Quote not changed" : "Quote not sent", description: quoteErrorMessage(err), variant: "destructive" });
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
          <DialogTitle className="font-display text-base text-foreground">
            {saved
              ? editing ? "Quote updated" : "Quote sent"
              : editing ? `Edit quote for ${travellerName}` : mode === "copy" ? `New quote for ${travellerName}` : `Quote for ${travellerName}`}
          </DialogTitle>
          <DialogDescription className="text-xs font-body">
            {saved
              ? `"${saved.quote.title}" for ${travellerName}.`
              : `A written offer for ${travellerName}. They can accept or decline it from their dashboard. TravelogueX doesn't take bookings or payments: you arrange those with ${travellerName} directly.`}
          </DialogDescription>
        </DialogHeader>

        {saved && (
          <QuoteSentPanel
            quote={saved.quote}
            travellerName={travellerName}
            email={saved.email}
            onClose={() => setOpen(false)}
          />
        )}

        <div className={saved ? "hidden" : "space-y-3 font-body"}>
          {tier?.tier === "starter" && left !== null && (
            <div className={`rounded-md border p-2.5 text-xs ${outOfQuotes ? "border-orange-500/40 bg-orange-500/10" : "border-border bg-muted/40"}`}>
              {outOfQuotes
                ? "You've used this month's 3 free Starter quotes. "
                : `Free Starter plan: ${left} of 3 quotes left this month. `}
              <Link to="/subscription?plan=agent" className="text-accent hover:underline" onClick={() => setOpen(false)}>
                The Travel Agent plan has no limit.
              </Link>
            </div>
          )}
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
              placeholder="Stays, transfers, tours, what's not included, and how and when you'd like to be paid."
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
          </div>

          <div>
            <Label htmlFor="q-flight" className="text-xs">Flight booking link (optional)</Label>
            <Input
              id="q-flight"
              type="url"
              inputMode="url"
              value={draft.flightUrl}
              onChange={set("flightUrl")}
              maxLength={MAX_FLIGHT_URL}
              placeholder="https://"
              aria-describedby="q-flight-help"
            />
            <p id="q-flight-help" className="text-[11px] text-muted-foreground mt-1">
              Paste the airline or booking site's page for this flight. {travellerName} gets a Book the flight button on the quote.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Your booking links (optional)</Label>
            {myLinks.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                Add your own affiliate links in{" "}
                <Link to="/dashboard?section=links" className="text-accent hover:underline" onClick={() => setOpen(false)}>
                  Links &amp; WhatsApp
                </Link>{" "}
                to attach them to quotes.
              </p>
            ) : (
              <div className="space-y-1.5 rounded-md border border-border p-2.5">
                {myLinks.map((l) => (
                  <label key={l.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <Checkbox
                      checked={draft.linkIds.includes(l.id)}
                      onCheckedChange={(v) => toggleLink(l.id, v === true)}
                    />
                    <span className="text-foreground">{l.label}</span>
                    <span className="text-muted-foreground">{linkHost(l.url)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)} className="text-xs">Cancel</Button>
            <Button
              size="sm"
              onClick={submit}
              disabled={busy || outOfQuotes}
              className="bg-accent text-accent-foreground hover:bg-gold-dark text-xs gap-1.5"
            >
              {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
              {editing ? "Save changes" : "Send quote"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SendQuoteDialog;
