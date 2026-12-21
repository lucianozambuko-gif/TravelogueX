import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquare, Clock, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import SendQuoteDialog from "@/components/quotes/SendQuoteDialog";
import { useCanSendQuotes, useAgentTier } from "@/hooks/useAgentQuotes";

/** Did this conversation start as a quote request from the agent's profile? */
const isQuoteRequest = (msgs: { content?: string | null }[]) =>
  msgs.some((m) => (m.content ?? "").startsWith("Quote request: "));

const TripInquiriesTab = ({ memberId }: { memberId: string }) => {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const qc = useQueryClient();
  const { data: canQuote = false } = useCanSendQuotes();
  const { data: tier } = useAgentTier();
  const starter = tier?.tier === "starter";

  useEffect(() => {
    if (!memberId) return;
    const fetchInquiries = async () => {
      const { data: messages } = await supabase
        .from("private_messages")
        .select("*")
        .eq("receiver_id", memberId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (!messages || messages.length === 0) {
        setInquiries([]);
        setLoading(false);
        return;
      }

      // Get sender details
      const senderIds = [...new Set(messages.map((m: any) => m.sender_id))];
      const { data: senders } = await supabase
        .from("members")
        .select("id, full_name, avatar_url")
        .in("id", senderIds);
      const senderMap = new Map((senders || []).map((s: any) => [s.id, s]));

      // Get trip details for trip-linked messages
      const tripIds = [...new Set(messages.filter((m: any) => m.trip_id).map((m: any) => m.trip_id))];
      let tripMap = new Map<string, any>();
      if (tripIds.length > 0) {
        const { data: trips } = await supabase
          .from("trips")
          .select("id, title, countries")
          .in("id", tripIds);
        tripMap = new Map((trips || []).map((t: any) => [t.id, t]));
      }

      const enriched = messages.map((msg: any) => ({
        ...msg,
        sender: senderMap.get(msg.sender_id) || { id: msg.sender_id, full_name: "Unknown", avatar_url: null },
        trip: msg.trip_id ? tripMap.get(msg.trip_id) || null : null,
      }));

      setInquiries(enriched);
      setLoading(false);

      // Mark all unread messages as read
      const unreadIds = messages.filter((m: any) => !m.read).map((m: any) => m.id);
      if (unreadIds.length > 0) {
        await supabase
          .from("private_messages")
          .update({ read: true })
          .in("id", unreadIds);
        qc.invalidateQueries({ queryKey: ["unread-inquiries", memberId] });
      }
    };
    fetchInquiries();
  }, [memberId]);

  if (loading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading inquiries…</p>;
  }

  if (inquiries.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <MessageSquare className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground font-body">No inquiries yet.</p>
        <p className="text-xs text-muted-foreground font-body mt-1">When other members inquire about your trips, their messages will appear here.</p>
      </div>
    );
  }

  // Group by sender + trip combo for better context
  const grouped = new Map<string, typeof inquiries>();
  inquiries.forEach((inq) => {
    const key = `${inq.sender_id}__${inq.trip_id || "general"}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(inq);
  });

  const tripInquiries = Array.from(grouped.entries()).filter(([key]) => key.includes("__") && !key.endsWith("__general"));
  const generalMessages = Array.from(grouped.entries()).filter(([key]) => key.endsWith("__general"));

  return (
    <div className="space-y-6">
      <p className="text-xs text-muted-foreground font-body">
        {inquiries.filter((i) => !i.read).length} unread · {inquiries.length} total messages
      </p>

      {/* Trip-specific inquiries */}
      {tripInquiries.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <MapPin className="h-3 w-3" /> Trip Inquiries
          </h3>
          {tripInquiries.map(([key, msgs]) => {
            const sender = msgs[0].sender;
            const trip = msgs[0].trip;
            const unread = msgs.filter((m: any) => !m.read).length;
            const latest = msgs[0];
            return (
              <div key={key} className="bg-card border border-border rounded-lg hover:border-accent/40 transition-colors">
              <Link
                to={`/messages?to=${sender.id}`}
                className="block p-4"
              >
                {trip && (
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary" className="text-[10px] gap-1">
                      <MapPin className="h-2.5 w-2.5" /> {trip.title}
                    </Badge>
                    {trip.countries?.length > 0 && (
                      <span className="text-[10px] text-muted-foreground">{trip.countries.slice(0, 2).join(", ")}</span>
                    )}
                  </div>
                )}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-foreground font-body truncate">{sender.full_name}</p>
                      {unread > 0 && (
                        <Badge className="bg-destructive text-destructive-foreground text-[10px]">{unread} new</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground font-body line-clamp-2">{latest.content}</p>
                    <p className="text-[10px] text-muted-foreground font-body mt-1.5 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {format(new Date(latest.created_at), "dd MMM yyyy · HH:mm")}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="text-xs font-body shrink-0">Reply</Button>
                </div>
              </Link>
              {canQuote && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 border-t border-border px-4 py-2.5">
                  <p className="text-[11px] text-muted-foreground font-body">Ready to price it? Send a written quote. You arrange booking and payment with them directly.</p>
                  <SendQuoteDialog
                    agentMemberId={memberId}
                    travellerMemberId={sender.id}
                    travellerName={sender.full_name}
                    trip={trip ? { id: trip.id, title: trip.title } : null}
                  />
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}

      {/* General messages */}
      {generalMessages.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <MessageSquare className="h-3 w-3" /> General Messages
          </h3>
          {generalMessages.map(([key, msgs]) => {
            const sender = msgs[0].sender;
            const unread = msgs.filter((m: any) => !m.read).length;
            const latest = msgs[0];
            return (
              <div key={key} className="bg-card border border-border rounded-lg hover:border-accent/40 transition-colors">
              <Link
                to={`/messages?to=${sender.id}`}
                className="block p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-sm font-semibold text-foreground font-body truncate">{sender.full_name}</p>
                      {unread > 0 && (
                        <Badge className="bg-destructive text-destructive-foreground text-[10px]">{unread} new</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground font-body line-clamp-2">{latest.content}</p>
                    <p className="text-[10px] text-muted-foreground font-body mt-1.5 flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {format(new Date(latest.created_at), "dd MMM yyyy · HH:mm")}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" className="text-xs font-body shrink-0">Reply</Button>
                </div>
              </Link>
              {canQuote && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 border-t border-border px-4 py-2.5">
                  {isQuoteRequest(msgs) ? (
                    <p className="text-[11px] text-muted-foreground font-body">
                      Quote request. {starter ? (
                        <>
                          Answer it with a quote. Chatting back needs the{" "}
                          <Link to="/subscription?plan=agent" className="text-accent hover:underline">Travel Agent plan</Link>.
                        </>
                      ) : "Answer it with a quote, or reply in Messages."}
                    </p>
                  ) : <span className="hidden sm:block" />}
                  <SendQuoteDialog agentMemberId={memberId} travellerMemberId={sender.id} travellerName={sender.full_name} />
                </div>
              )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TripInquiriesTab;
