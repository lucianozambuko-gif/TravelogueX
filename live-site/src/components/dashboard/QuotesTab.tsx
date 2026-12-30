import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, Check, Copy, ExternalLink, FileText, Loader2, Mail, MessageCircle, MessageSquare, Pencil, Plane, Users, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useCanSendQuotes, useEmailQuote, useMyQuotes, useQuoteEmailedAt, useUpdateQuote, type QuoteWithPeople } from "@/hooks/useAgentQuotes";
import { useQuoteLinks } from "@/hooks/useAgentLinks";
import { canBookFlight, canRespond, formatRand, isoDay, quoteErrorMessage, statusInfo } from "@/lib/agentQuotes";
import { flightOutPath, linkHost, outPath } from "@/lib/agentLinks";
import SendQuoteDialog from "@/components/quotes/SendQuoteDialog";
import QuoteWhatsAppButton from "@/components/quotes/QuoteWhatsAppButton";
import { QUOTE_EMAILS_ON } from "@/lib/quoteEmailSwitch";
import { quoteEmailMessage } from "@/lib/quoteShare";
import { useAgentContactOptions, useAgentWhatsApp } from "@/hooks/useAgentContact";
import { whatsAppUrl } from "@/lib/whatsapp";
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

/** The agent's own booking links on a quote. They open through /out so nothing rewrites them. */
const QuoteLinks = ({ q }: { q: QuoteWithPeople }) => {
  const { data: links = [] } = useQuoteLinks(q.id, q.link_ids.length > 0);
  if (links.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Booking links from the agent</p>
      <div className="flex flex-wrap gap-2">
        {links.map((l) => (
          <a
            key={l.id}
            href={outPath(l.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:border-accent hover:text-accent"
            title={l.description || l.host}
          >
            <ExternalLink className="h-3 w-3" /> {l.label}
            <span className="text-muted-foreground">({l.host})</span>
          </a>
        ))}
      </div>
    </div>
  );
};

/** WhatsApp the agent about a quote, when the agent's plan and settings allow it. */
const WhatsAppAgentButton = ({ q }: { q: QuoteWithPeople }) => {
  const agentId = q.agent?.id ?? q.agent_member_id;
  const { data: options } = useAgentContactOptions(agentId);
  const whatsApp = useAgentWhatsApp();
  if (!options?.whatsapp) return null;
  const first = q.agent?.full_name?.split(" ")[0] ?? "the agent";

  const go = async () => {
    // Open the tab during the tap, so phone browsers don't block it.
    const tab = window.open("", "_blank");
    try {
      const number = await whatsApp.mutateAsync(agentId);
      const url = number ? whatsAppUrl(number, `Hi ${first}, it's about your TravelogueX quote "${q.title}".`) : "";
      if (!url) {
        tab?.close();
        toast({ title: "WhatsApp isn't available", description: `Message ${first} on TravelogueX instead.` });
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      tab?.close();
      toast({ title: "Couldn't open WhatsApp", description: quoteErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={go}
      disabled={whatsApp.isPending}
      className="text-xs gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
    >
      {whatsApp.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <MessageCircle className="h-3 w-3" />}
      WhatsApp {first}
    </Button>
  );
};

/** For the agent, on an open quote: when it was emailed, or a button to email it. */
const QuoteEmailStatus = ({ q }: { q: QuoteWithPeople }) => {
  const { data: emailedAt, isSuccess } = useQuoteEmailedAt(q.id, true);
  const email = useEmailQuote();
  const first = q.traveller?.full_name.split(" ")[0] ?? "the traveller";
  if (!isSuccess) return null;
  if (emailedAt) {
    return (
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground font-body">
        <Mail className="h-3 w-3" /> Emailed to {first} {formatDay(emailedAt)}
      </p>
    );
  }
  const go = async () => {
    const result = await email.mutateAsync(q.id);
    toast({
      title: result.emailed ? "Quote emailed" : "Quote not emailed",
      description: quoteEmailMessage(result, first),
      variant: result.emailed ? undefined : "destructive",
    });
  };
  return (
    <Button size="sm" variant="outline" className="text-xs gap-1.5" onClick={go} disabled={email.isPending}>
      {email.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Mail className="h-3 w-3" />} Email it to {first}
    </Button>
  );
};

const QuoteCard = ({ q, viewer }: { q: QuoteWithPeople; viewer: "agent" | "traveller" }) => {
  const update = useUpdateQuote();
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const status = statusInfo(q, viewer);
  const other = viewer === "agent" ? q.traveller : q.agent;
  const when = dates(q);

  const change = async (patch: Record<string, unknown>, done: string, description?: string) => {
    try {
      await update.mutateAsync({ id: q.id, patch });
      toast({ title: done, description });
      setDeclining(false);
    } catch (err) {
      toast({ title: "Not changed", description: quoteErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-foreground break-words">{q.title}</p>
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
        {q.status === "accepted" && q.responded_at && <span>Accepted {formatDay(q.responded_at)}</span>}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-body">
        <div className="rounded-md bg-muted/40 p-2">
          <p className="text-muted-foreground">Quoted total</p>
          <p className="font-semibold text-foreground">{formatRand(q.total_price)}</p>
        </div>
      </div>

      {q.flight_url && canBookFlight(q) && (
        <div className="space-y-1">
          <Button asChild size="sm" className="bg-[#F97316] text-white hover:bg-[#EA6A0C] text-xs gap-1.5">
            <a href={flightOutPath(q.id)} target="_blank" rel="noopener noreferrer">
              <Plane className="h-3 w-3" /> {viewer === "agent" ? "Check the flight link" : "Book the flight"}
            </a>
          </Button>
          <p className="text-[11px] text-muted-foreground">Opens {linkHost(q.flight_url)}. The flight is booked and paid for there.</p>
        </div>
      )}

      <QuoteLinks q={q} />

      {q.traveler_note && viewer === "agent" && (
        <p className="text-xs text-muted-foreground font-body">Their note: {q.traveler_note}</p>
      )}

      {viewer === "traveller" && canRespond(q) && !declining && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={update.isPending}
            onClick={() =>
              change(
                { status: "accepted" },
                "Quote accepted",
                `${q.agent?.full_name ?? "The agent"} has been told. Agree the booking and payment with them directly.`,
              )
            }
            className="bg-accent text-accent-foreground hover:bg-gold-dark text-xs gap-1.5"
          >
            <Check className="h-3 w-3" /> Accept quote
          </Button>
          <Button size="sm" variant="outline" onClick={() => setDeclining(true)} className="text-xs">Decline</Button>
          <p className="text-[11px] text-muted-foreground w-full">
            Nothing is paid on TravelogueX. Accepting tells the agent you'd like to go ahead; you then agree the
            booking and payment with them directly.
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

      <div className="flex flex-wrap gap-2">
        {other && (q.status === "accepted" || q.status === "sent") && (
          <Button asChild size="sm" variant="outline" className="text-xs gap-1.5">
            <Link to={`/messages?to=${other.id}`}>
              <MessageSquare className="h-3 w-3" /> Message {other.full_name.split(" ")[0]}
            </Link>
          </Button>
        )}
        {viewer === "traveller" && (q.status === "accepted" || q.status === "sent") && <WhatsAppAgentButton q={q} />}
        {viewer === "agent" && canRespond(q) && (
          <>
            <QuoteWhatsAppButton quote={q} travellerName={other?.full_name ?? "there"} />
            {QUOTE_EMAILS_ON && <QuoteEmailStatus q={q} />}
          </>
        )}
        {viewer === "agent" && q.status === "sent" && q.valid_until >= isoDay(new Date()) && (
          <SendQuoteDialog
            mode="edit"
            quote={q}
            agentMemberId={q.agent_member_id}
            travellerMemberId={q.traveler_member_id}
            travellerName={other?.full_name ?? "the traveller"}
          >
            <Button size="sm" variant="outline" className="text-xs gap-1.5">
              <Pencil className="h-3 w-3" /> Edit
            </Button>
          </SendQuoteDialog>
        )}
        {viewer === "agent" && (
          <SendQuoteDialog
            mode="copy"
            quote={q}
            agentMemberId={q.agent_member_id}
            travellerMemberId={q.traveler_member_id}
            travellerName={other?.full_name ?? "the traveller"}
          >
            <Button size="sm" variant="outline" className="text-xs gap-1.5">
              <Copy className="h-3 w-3" /> Copy to a new quote
            </Button>
          </SendQuoteDialog>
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
    </div>
  );
};

const QuotesTab = ({ memberId }: { memberId: string }) => {
  const { data: canQuote = false } = useCanSendQuotes();
  const { data, isLoading } = useMyQuotes(memberId);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading quotes…</p>;
  }

  const received = data?.received ?? [];
  const sent = data?.sent ?? [];

  const note = (
    <p className="text-[11px] text-muted-foreground font-body">
      TravelogueX doesn't take bookings or payments. Quotes are offers between the agent and the traveller, who
      arrange the booking and payment directly.
    </p>
  );

  if (received.length === 0 && sent.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <FileText className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground font-body">No quotes yet.</p>
        <p className="text-xs text-muted-foreground font-body mt-1 max-w-sm mx-auto">
          {canQuote
            ? "When a traveller messages you, open Trip inquiries and press Send a quote. Quotes you send, and the travellers' replies, show here."
            : "Ask a travel agent about one of their organised trips. When they send you a quote, you can accept or decline it here."}
        </p>
        {canQuote && (
          <Button asChild variant="outline" size="sm" className="mt-4 font-body text-xs">
            <Link to="/dashboard?section=inquiries">Open Trip inquiries</Link>
          </Button>
        )}
        <div className="max-w-sm mx-auto mt-4">{note}</div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {note}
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
