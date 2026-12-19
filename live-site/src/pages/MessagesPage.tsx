import { useState, useRef, useEffect } from "react";
import { Send, UserPlus, Check, X, MessageSquare } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { supabase } from "@/integrations/supabase/client";
import { useMyMember, useConnections, useRespondToConnection } from "@/hooks/useConnections";
import { useConversation, useConversations, useMarkConversationRead, useSendMessage } from "@/hooks/useMessages";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { useIsActiveCreator } from "@/hooks/useCreator";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { toast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import PageBanner from "@/components/PageBanner";
import HowItWorksGuide from "@/components/HowItWorksGuide";
import CommunityGroups, { FeatureTag } from "@/components/groups/CommunityGroups";
import { conversationLabels, filterConversations, portalMessaging, replyClosedReason } from "@/lib/messaging";
import { effectivePortal, readAdminPortalView } from "@/lib/portalView";
import { getProfileCategoryLabel } from "@/lib/profileCategories";

const MessagesPage = () => {
  const { data: myMember, isLoading: memberLoading } = useMyMember();
  const { data: connections, isLoading: connectionsLoading } = useConnections();
  const { data: conversations = [], isLoading: conversationsLoading } = useConversations();
  const respond = useRespondToConnection();
  const { isPaid } = useIsViewerPaid();
  // Partner-programme bloggers host and post in group chats without Premium.
  const isCreator = useIsActiveCreator();
  const isAdmin = useIsAdmin();
  const portal = effectivePortal(myMember?.profile_category, isAdmin, readAdminPortalView());
  const guide = portalMessaging(portal);

  const pendingReceived = connections?.filter(
    (c) => c.status === "pending" && c.receiver_id === myMember?.id
  ) || [];

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedId = searchParams.get("to");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(requestedId);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (requestedId) setSelectedMemberId(requestedId);
  }, [requestedId]);

  // /messages#groups jumps straight to the group section once the page has rendered.
  useEffect(() => {
    if (location.hash !== "#groups" || memberLoading || connectionsLoading) return;
    const t = setTimeout(() => document.getElementById("groups")?.scrollIntoView({ behavior: "smooth" }), 50);
    return () => clearTimeout(t);
  }, [location.hash, memberLoading, connectionsLoading]);

  // Open the newest conversation when nothing is picked yet.
  useEffect(() => {
    if (!selectedMemberId && conversations.length > 0) setSelectedMemberId(conversations[0].other_id);
  }, [conversations, selectedMemberId]);

  const selected = conversations.find((c) => c.other_id === selectedMemberId) ?? null;
  // Someone not in the list yet (an admin starting a chat, or a link from a profile).
  const { data: newContact } = useQuery({
    queryKey: ["message-contact", selectedMemberId],
    enabled: !!selectedMemberId && !selected && !conversationsLoading,
    queryFn: async () => {
      const [{ data: m }, { data: allowed }] = await Promise.all([
        supabase.from("members").select("id, full_name, avatar_url, profile_category").eq("id", selectedMemberId!).maybeSingle(),
        (supabase.rpc as any)("can_message_member", { _other: selectedMemberId }),
      ]);
      return m ? { ...m, can_reply: !!allowed } : null;
    },
  });

  const { data: messages } = useConversation(selectedMemberId);
  const sendMessage = useSendMessage();
  const markRead = useMarkConversationRead();
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const unreadInSelected = selected ? Number(selected.unread) || 0 : 0;
  useEffect(() => {
    if (selectedMemberId && unreadInSelected > 0) markRead.mutate(selectedMemberId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMemberId, unreadInSelected]);

  const pick = (id: string) => {
    setSelectedMemberId(id);
    if (requestedId) setSearchParams((p) => { p.delete("to"); return p; }, { replace: true });
  };

  if (memberLoading || connectionsLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground font-body text-sm">Loading...</p>
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!myMember) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <PageBanner image="/images/durban.jpg" title="Stay in touch with fellow travellers" subtitle="Private messages with your connections, and community group chats around the places and travel styles you love." />
        <div className="container flex-1 py-12">
          <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-8 text-center">
            <MessageSquare className="mx-auto mb-3 h-8 w-8 text-accent" />
            <h2 className="font-display text-xl font-semibold">Join TravelogueX to connect</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Registration is free. Connect with travellers, join groups such as Italy, Backpacking or Food tourism,
              and keep up with the people you meet.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
                <Link to="/register">Register free</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const threadName = selected?.full_name ?? newContact?.full_name ?? "";
  const threadCategory = selected?.profile_category ?? newContact?.profile_category ?? null;
  const canReply = selected ? selected.can_reply : !!newContact?.can_reply;
  const closedReason = selected
    ? replyClosedReason(selected, isPaid)
    : newContact && !newContact.can_reply
      ? "You can message this member once you're connected, or once they write to you."
      : null;
  const shown = filterConversations(conversations, search);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedMemberId || !canReply) return;
    sendMessage.mutate(
      { receiverId: selectedMemberId, content: newMessage.trim() },
      {
        onError: (err: Error) =>
          toast({ title: "Message not sent", description: err.message?.includes("row-level security") ? "You can't message this member yet." : err.message, variant: "destructive" }),
      },
    );
    setNewMessage("");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <PageBanner image="/images/durban.jpg" title="Stay in touch with fellow travellers" subtitle="Talk privately with your connections and the people who contact you, and meet travellers who share your interests in community groups." />

      <div className="container py-8 flex-1 space-y-8">
        <div>
          <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">Connect</p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">
            Messages and{" "}
            <a href="#groups" className="text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
              onClick={(e) => { e.preventDefault(); document.getElementById("groups")?.scrollIntoView({ behavior: "smooth" }); history.replaceState(null, "", "#groups"); }}>
              Community Group Chats
            </a>
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Private conversations with your connections, enquiries and answers, plus group chats with travellers who share your plans.
          </p>
        </div>

        {/* Folded by default so the inbox is near the top, above all on phones. */}
        <details className="group rounded-xl border border-border bg-card/50 p-3 sm:p-4">
          <summary className="cursor-pointer list-none font-display text-sm font-semibold text-foreground flex items-center justify-between gap-2">
            How messages work on your plan
            <span className="text-xs font-body font-normal text-accent group-open:hidden">Show</span>
            <span className="text-xs font-body font-normal text-accent hidden group-open:inline">Hide</span>
          </summary>
          <div className="mt-3 space-y-4">
          <div className="rounded-xl border border-accent/30 bg-accent/5 p-4" data-testid="portal-messaging-guide">
            <p className="font-display text-sm font-semibold text-foreground">{guide.title}</p>
            <ul className="mt-1 space-y-0.5">
              {guide.points.map((p) => (
                <li key={p} className="flex gap-1.5 text-xs text-muted-foreground"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />{p}</li>
              ))}
            </ul>
          </div>

          <HowItWorksGuide />
          </div>
        </details>

        {/* Pending connection requests */}
        {pendingReceived.length > 0 && (
          <div className="mb-4 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Connection Requests ({pendingReceived.length})
            </h3>
            {pendingReceived.map((conn) => (
              <div key={conn.id} className="flex items-center justify-between bg-card border border-border rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-accent" />
                  <span className="text-sm font-body font-medium text-foreground">
                    {conn.requester?.full_name}
                  </span>
                  <span className="text-xs text-muted-foreground">wants to connect</span>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1"
                    onClick={() => respond.mutate({ connectionId: conn.id, accept: true })}
                    disabled={respond.isPending}
                  >
                    <Check className="h-3.5 w-3.5" /> Accept
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="font-body text-xs gap-1"
                    onClick={() => respond.mutate({ connectionId: conn.id, accept: false })}
                    disabled={respond.isPending}
                  >
                    <X className="h-3.5 w-3.5" /> Decline
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div>
          <h3 className="mb-1 flex flex-wrap items-center gap-2 font-display text-lg font-semibold">
            Private messages
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">
            You can always answer someone who wrote to you, on any plan.
            {!isPaid && !isAdmin && (
              <> Starting chats with your connections and asking about trips come with a paid plan. <Link to="/subscription?plan=subscription" className="text-accent underline">See plans</Link></>
            )}
          </p>

          {isAdmin && <AdminNewMessage myMemberId={myMember.id} onPick={pick} />}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[500px]">
          {/* Conversation list */}
          <aside className="md:col-span-1 bg-card border border-border rounded-lg overflow-hidden">
            <div className="p-3 border-b border-border space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Conversations</h3>
              {conversations.length > 4 && (
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search conversations" className="h-8 text-xs" />
              )}
            </div>
            <div className="divide-y divide-border">
              {conversationsLoading ? (
                <p className="p-4 text-center text-xs text-muted-foreground">Loading…</p>
              ) : shown.length === 0 ? (
                <div className="p-4 text-center">
                  <p className="text-xs text-muted-foreground font-body">
                    {search ? "No conversation matches that." : "No conversations yet. Enquiries, answers and your connections show here."}
                  </p>
                </div>
              ) : (
                shown.map((c) => (
                  <button
                    key={c.other_id}
                    onClick={() => pick(c.other_id)}
                    className={`w-full text-left p-3 transition-colors ${
                      selectedMemberId === c.other_id ? "bg-secondary" : "hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground font-body">{c.full_name}</p>
                      {Number(c.unread) > 0 && (
                        <span className="rounded-full bg-accent px-1.5 text-[10px] font-semibold text-accent-foreground">{c.unread}</span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      <span className="text-[10px] text-muted-foreground">{getProfileCategoryLabel(c.profile_category)}</span>
                      {conversationLabels(c.kinds).map((l) => (
                        <Badge key={l} variant="outline" className="h-4 px-1 text-[9px]">{l}</Badge>
                      ))}
                    </div>
                    {c.last_message && (
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">
                        {c.last_from_me ? "You: " : ""}{c.last_message}
                      </p>
                    )}
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* Message thread */}
          <main className="md:col-span-2 bg-card border border-border rounded-lg flex flex-col">
            {selectedMemberId && threadName ? (
              <>
                <div className="p-3 border-b border-border flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground font-body">{threadName}</h3>
                    <p className="text-[10px] text-muted-foreground">{getProfileCategoryLabel(threadCategory)}</p>
                  </div>
                  <Link to={`/member/${selectedMemberId}`} className="text-xs text-accent hover:underline">View profile</Link>
                </div>

                <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[480px]">
                  {(!messages || messages.length === 0) && (
                    <p className="text-xs text-muted-foreground text-center py-8 font-body">No messages yet. Start the conversation!</p>
                  )}
                  {messages?.map((msg) => (
                    <div key={msg.id} className={`flex ${msg.sender_id === myMember.id ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[70%] rounded-lg p-3 ${
                        msg.sender_id === myMember.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-secondary text-secondary-foreground"
                      }`}>
                        {msg.trip_id && (
                          <Link to={`/trip/${msg.trip_id}`} className="mb-1 block text-[10px] font-semibold underline opacity-80">About a trip</Link>
                        )}
                        <p className="text-xs font-body whitespace-pre-wrap">{msg.content}</p>
                        <p className={`text-[10px] mt-1 ${
                          msg.sender_id === myMember.id ? "text-primary-foreground/60" : "text-muted-foreground"
                        }`}>
                          {format(new Date(msg.created_at), "d MMM, HH:mm")}
                        </p>
                      </div>
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                <div className="p-3 border-t border-border">
                  {canReply ? (
                    <form onSubmit={handleSend} className="flex gap-2">
                      <Input
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Type a message..."
                        className="font-body text-sm"
                      />
                      <Button
                        type="submit"
                        size="icon"
                        className="bg-accent text-accent-foreground hover:bg-gold-dark flex-shrink-0"
                        disabled={!newMessage.trim() || sendMessage.isPending}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </form>
                  ) : (
                    <p className="text-xs text-muted-foreground text-center">
                      {closedReason}{" "}
                      {!isPaid && <Link to="/subscription?plan=subscription" className="text-accent underline">See plans</Link>}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <p className="text-sm text-muted-foreground font-body">Pick a conversation to read it.</p>
              </div>
            )}
          </main>
        </div>
        </div>

        <section id="groups" className="scroll-mt-28 border-t border-border pt-8">
          <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">Discover travel communities</p>
          <h2 className="flex flex-wrap items-center gap-2 font-display text-2xl font-bold">
            Community Group Chats <FeatureTag kind="free" />
          </h2>
          <p className="mt-1 mb-5 max-w-3xl text-sm text-muted-foreground">
            Find groups by keyword, join public groups straight away or ask to join private ones. Everyone can browse,
            join and read groups for free. Paid members and partner bloggers can also create groups and write in the chats,
            and group admins can invite their connections and anyone they've talked to.
          </p>
          <CommunityGroups myMemberId={myMember.id} isPaid={isPaid || isCreator} connections={connections ?? []} />
        </section>
      </div>

      <SiteFooter />
    </div>
  );
};

/** Admins only: start a conversation with any member. */
const AdminNewMessage = ({ myMemberId, onPick }: { myMemberId: string; onPick: (id: string) => void }) => {
  const [q, setQ] = useState("");
  const { data: members = [] } = useQuery({
    queryKey: ["admin-message-members"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("members")
        .select("id, full_name, profile_category, status")
        .order("full_name")
        .limit(1000);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
  const matches = q.trim()
    ? members.filter((m) => m.id !== myMemberId && m.full_name?.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8)
    : [];
  return (
    <div className="mb-3 rounded-lg border border-border bg-card p-3">
      <p className="text-xs font-semibold text-foreground">Message any member (admin)</p>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a member's name" className="mt-2 h-8 text-xs" />
      {matches.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {matches.map((m) => (
            <Button key={m.id} size="sm" variant="outline" className="h-7 text-xs" onClick={() => { onPick(m.id); setQ(""); }}>
              {m.full_name} · {getProfileCategoryLabel(m.profile_category)}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};

export default MessagesPage;
