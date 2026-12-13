import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarDays, CreditCard, FileText, Loader2, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { startDepositPayment, useCanSendQuotes, useMyQuotes, useUpdateQuote, type QuoteWithPeople } from "@/hooks/useAgentQuotes";
import { canPayDeposit, formatRand, quoteErrorMessage, statusInfo } from "@/lib/agentQuotes";
import { formatDay } from "@/lib/formatDay";

const toneClass: Record<string, string> = {
  open: "bg-accent/15 text-accent border-accent/30",
  good: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  closed: "bg-muted text-muted-foreground border-border",
  warn: "bg-orange-500/15 text-orange-600 border-orange-500/30",
};

const dates = (q: QuoteWithPeople) => {
  if (q.travel_start && q.travel_end) return `${formatDay(q.travel_start)} to ${formatDay(q.travel_end)}`;
  if (q.travel_start) return `From ${formatDay(q.travel_start)}`;
  return null;
};

const QuoteCard = ({ q, viewer }: { q: QuoteWithPeople; viewer: "agent" | "traveller" }) => {
  const { user } = useAuth();
  const update = useUpdateQuote();
  const [paying, setPaying] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const status = statusInfo(q, viewer);
  const other = viewer === "agent" ? q.traveller : q.agent;
  const when = dates(q);

  const pay = async () => {
    if (!user) return;
    setPaying(true);
    try {
      await startDepositPayment(q, user.id);
    } catch (err) {
      setPaying(false);
      toast({ title: "Payment didn't start", description: quoteErrorMessage(err), variant: "destructive" });
    }
  };

  const change = async (patch: Record<string, unknown>, done: string) => {
    try {
      await update.mutateAsync({ id: q.id, patch });
      toast({ title: done });
      setDeclining(false);
    } catch (err) {
      toast({ title: "Not changed", description: quoteErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-foreground">{q.title}</p>
          <p className="text-xs text-muted-foreground font-body">
            {viewer === "agent" ? "For " : "From "}
            {other ? (
              <Link to={`/member/${other.id}`} className="hover:text-accent hover:underline">{other.full_name}</Link>
            ) : "a member"}
            {" · sent "}{formatDay(q.created_at)}
            {q.trip && (
              <> · <Link to={`/trip/${q.trip.id}`} className="hover:text-accent hover:underline">{q.trip.title}</Link></>
            )}
          </p>
        </div>
        <Badge variant="outline" className={`text-[10px] shrink-0 ${toneClass[status.tone]}`}>{status.label}</Badge>
      </div>

      {q.details && <p className="text-xs text-foreground/90 font-body whitespace-pre-line">{q.details}</p>}

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground font-body">
        {when && <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{when}</span>}
        {q.travellers && <span className="flex items-center gap-1"><Users className="h-3 w-3" />{q.travellers} travelling</span>}
        {q.status === "sent" && <span>Valid until {formatDay(q.valid_until)}</span>}
        {q.paid_at && <span>Paid {formatDay(q.paid_at)}</span>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-body">
        <div className="rounded-md bg-muted/40 p-2">
          <p className="text-muted-foreground">Total</p>
          <p className="font-semibold text-foreground">{formatRand(q.total_price)}</p>
        </div>
        <div className="rounded-md bg-muted/40 p-2">
          <p className="text-muted-foreground">Deposit</p>
          <p className="font-semibold text-foreground">{formatRand(q.deposit_amount)}</p>
        </div>
        {viewer === "agent" ? (
          <div className="rounded-md bg-muted/40 p-2">
            <p className="text-muted-foreground">To your wallet</p>
            <p className="font-semibold text-foreground">{formatRand(q.payout_amount)}</p>
          </div>
        ) : (
          <div className="rounded-md bg-muted/40 p-2">
            <p className="text-muted-foreground">Balance, paid to the agent</p>
            <p className="font-semibold text-foreground">{formatRand(q.total_price - q.deposit_amount)}</p>
          </div>
        )}
      </div>

      {q.traveler_note && viewer === "agent" && (
        <p className="text-xs text-muted-foreground font-body">Their note: {q.traveler_note}</p>
      )}

      {viewer === "traveller" && canPayDeposit(q) && !declining && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={pay} disabled={paying} className="bg-accent text-accent-foreground hover:bg-gold-dark text-xs gap-1.5">
            {paying ? <Loader2 className="h-3 w-3 animate-spin" /> : <CreditCard className="h-3 w-3" />}
            Pay {formatRand(q.deposit_amount)} deposit
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDeclining(true)} className="text-xs">Decline</Button>
          <p className="text-[11px] text-muted-foreground w-full">
            Paying the deposit accepts this quote. You pay securely through PayFast.
          </p>
        </div>
      )}

      {viewer === "traveller" && declining && (
        <div className="space-y-2">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={1000}
            className="text-sm min-h-[70px]"
            placeholder="Optional: tell the agent why, or what would work better."
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              className="text-xs"
              disabled={update.isPending}
              onClick={() => change({ status: "declined", traveler_note: note.trim() || null }, "Quote declined")}
            >
              Decline quote
            </Button>
            <Button size="sm" variant="outline" className="text-xs" onClick={() => setDeclining(false)}>Keep it</Button>
          </div>
        </div>
      )}

      {viewer === "agent" && q.status === "sent" && (
        <Button
          size="sm"
          variant="outline"
          className="text-xs gap-1.5"
          disabled={update.isPending}
          onClick={() => change({ status: "withdrawn" }, "Quote withdrawn")}
        >
          <X className="h-3 w-3" /> Withdraw quote
        </Button>
      )}
    </div>
  );
};

const QuotesTab = ({ memberId }: { memberId: string }) => {
  const { data: canQuote = false } = useCanSendQuotes();
  const { data, isLoading } = useMyQuotes(memberId);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const result = params.get("deposit");
    if (!result) return;
    if (result === "success") {
      toast({
        title: "Thanks, your deposit is being confirmed",
        description: "It shows as paid here as soon as PayFast confirms it.",
      });
    } else if (result === "cancelled") {
      toast({ title: "Payment cancelled", description: "Nothing was charged. The quote is still open." });
    }
    const next = new URLSearchParams(params);
    next.delete("deposit");
    setParams(next, { replace: true });
  }, [params, setParams]);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading quotes…</p>;
  }

  const received = data?.received ?? [];
  const sent = data?.sent ?? [];

  if (received.length === 0 && sent.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <FileText className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground font-body">No quotes yet.</p>
        <p className="text-xs text-muted-foreground font-body mt-1 max-w-sm mx-auto">
          {canQuote
            ? "When a traveller messages you, open Trip inquiries and press Send a quote. Quotes you send, and the deposits paid on them, show here."
            : "Ask a travel agent about one of their organised trips. When they send you a quote, you can pay the deposit here."}
        </p>
        {canQuote && (
          <Button asChild variant="outline" size="sm" className="mt-4 font-body text-xs">
            <Link to="/dashboard?section=inquiries">Open Trip inquiries</Link>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {received.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quotes for you</h3>
          {received.map((q) => <QuoteCard key={q.id} q={q} viewer="traveller" />)}
        </section>
      )}
      {sent.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quotes you've sent</h3>
          {sent.map((q) => <QuoteCard key={q.id} q={q} viewer="agent" />)}
        </section>
      )}
    </div>
  );
};

export default QuotesTab;
