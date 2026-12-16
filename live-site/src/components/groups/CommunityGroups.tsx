import { useConversations } from "@/hooks/useMessages";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { format } from "date-fns";
import {
  Check,
  Crown,
  Globe2,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  GROUP_KEYWORD_SUGGESTIONS,
  type TravelGroup,
  useCreateTravelGroup,
  useInviteToGroup,
  useJoinTravelGroup,
  useLeaveTravelGroup,
  useManageGroupMember,
  useRespondToGroupRequest,
  useSendGroupMessage,
  useTravelGroupMembers,
  useTravelGroupMessages,
  useTravelGroups,
  useUpdateTravelGroup,
} from "@/hooks/useTravelGroups";
import type { Connection } from "@/hooks/useConnections";

export const FeatureTag = ({ kind }: { kind: "free" | "premium" }) =>
  kind === "free" ? (
    <span className="inline-flex shrink-0 items-center whitespace-nowrap font-body leading-none rounded-full border border-[#178A45]/50 bg-[#178A45]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#3fc27a]">
      Free
    </span>
  ) : (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-body leading-none rounded-full border border-accent/50 bg-accent/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
      <Crown className="h-3 w-3" /> Premium
    </span>
  );

const parseKeywords = (s: string) =>
  s
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 12);

interface Props {
  myMemberId: string;
  isPaid: boolean;
  connections: Connection[];
}

const CommunityGroups = ({ myMemberId, isPaid, connections }: Props) => {
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [tab, setTab] = useState<"discover" | "mine">("discover");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const { data: groups, isLoading } = useTravelGroups(submitted);
  const { data: allGroups } = useTravelGroups("");

  const mine = useMemo(() => (allGroups ?? []).filter((g) => g.my_status && g.my_status !== "rejected"), [allGroups]);
  const invites = mine.filter((g) => g.my_status === "invited");
  const shown = tab === "mine" ? mine : groups ?? [];
  const selected = (allGroups ?? []).find((g) => g.id === selectedId) ?? null;

  const runSearch = (q: string) => {
    setSearch(q);
    setSubmitted(q);
    setTab("discover");
  };

  return (
    <div className="space-y-6">
      {invites.length > 0 && (
        <div className="rounded-lg border border-accent/40 bg-accent/10 p-4">
          <p className="mb-2 text-sm font-semibold text-foreground">
            You have {invites.length} group invitation{invites.length > 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {invites.map((g) => (
              <InviteChip key={g.id} group={g} />
            ))}
          </div>
        </div>
      )}

      {/* Search */}
      <div className="rounded-lg border border-border bg-card p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(search);
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search groups by keyword, e.g. Italy, backpacking, food tourism"
              className="pl-9 font-body"
              aria-label="Search groups"
            />
          </div>
          <Button type="submit" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body">
            Search groups
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {GROUP_KEYWORD_SUGGESTIONS.map((k) => (
            <button
              key={k}
              onClick={() => runSearch(k)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                submitted.toLowerCase() === k.toLowerCase()
                  ? "border-accent bg-accent/15 text-accent"
                  : "border-border text-muted-foreground hover:border-accent/60 hover:text-foreground"
              }`}
            >
              {k}
            </button>
          ))}
          {submitted && (
            <button onClick={() => runSearch("")} className="px-2 text-xs font-semibold text-accent hover:underline">
              Show all groups
            </button>
          )}
        </div>
      </div>

      {/* Tabs + create */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border bg-card p-1">
          {(["discover", "mine"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === t ? "bg-accent/15 text-accent" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t === "discover" ? `Discover groups${groups ? ` (${groups.length})` : ""}` : `My groups (${mine.length})`}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <FeatureTag kind="premium" />
          <Button
            onClick={() => setCreating((v) => !v)}
            variant={creating ? "outline" : "default"}
            className={creating ? "font-body" : "bg-accent text-accent-foreground hover:bg-gold-dark font-body gap-1.5"}
          >
            {creating ? "Close" : (<><Plus className="h-4 w-4" /> Create a group</>)}
          </Button>
        </div>
      </div>

      {creating &&
        (isPaid ? (
          <GroupForm
            onDone={(id) => {
              setCreating(false);
              if (id) {
                setSelectedId(id);
                setTab("mine");
              }
            }}
          />
        ) : (
          <div className="rounded-lg border border-accent/40 bg-accent/10 p-5 text-sm">
            <p className="font-semibold text-foreground">Creating a group is a Premium feature.</p>
            <p className="mt-1 text-muted-foreground">
              As a free member you can already search, join and read groups. Premium lets you start your own
              travel community and chat in every group you belong to.
            </p>
            <Button asChild className="mt-3 bg-accent text-accent-foreground hover:bg-gold-dark">
              <Link to="/subscription?plan=subscription">See Premium benefits</Link>
            </Button>
          </div>
        ))}

      {/* Group cards */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 rounded-lg" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {tab === "mine"
            ? "You are not in any group yet. Search above to find one, or create your own."
            : submitted
            ? `No groups match "${submitted}" yet. Why not create one?`
            : "No groups yet. Be the first to create one."}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((g) => (
            <GroupCard key={g.id} group={g} onOpen={() => setSelectedId(g.id)} selected={g.id === selectedId} />
          ))}
        </div>
      )}

      {selected && selected.my_status === "active" && (
        <GroupPanel
          key={selected.id}
          group={selected}
          myMemberId={myMemberId}
          isPaid={isPaid}
          connections={connections}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
};

function InviteChip({ group }: { group: TravelGroup }) {
  const join = useJoinTravelGroup();
  const leave = useLeaveTravelGroup();
  return (
    <div className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-3 pr-1 text-sm">
      <span className="font-medium">{group.name}</span>
      <Button size="sm" className="h-7 rounded-full bg-accent px-3 text-xs text-accent-foreground" onClick={() => join.mutate(group.id)}>
        Accept
      </Button>
      <Button size="sm" variant="ghost" className="h-7 rounded-full px-2 text-xs" onClick={() => leave.mutate(group.id)}>
        Decline
      </Button>
    </div>
  );
}

function GroupCard({ group, onOpen, selected }: { group: TravelGroup; onOpen: () => void; selected: boolean }) {
  const join = useJoinTravelGroup();
  const leave = useLeaveTravelGroup();
  const initials = group.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <article
      className={`flex h-full flex-col rounded-lg border bg-card p-4 transition-colors ${
        selected ? "border-accent" : "border-border hover:border-accent/50"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-accent/15 font-display text-sm font-bold text-accent">
          {initials}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-base font-semibold text-foreground">{group.name}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" /> {group.member_count} member{group.member_count === 1 ? "" : "s"}
            </span>
            <span className="inline-flex items-center gap-1">
              {group.is_private ? <Lock className="h-3 w-3" /> : <Globe2 className="h-3 w-3" />}
              {group.is_private ? "Private" : "Public"}
            </span>
          </p>
        </div>
      </div>
      {group.description && <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{group.description}</p>}
      {group.keywords.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {group.keywords.slice(0, 5).map((k) => (
            <Badge key={k} variant="outline" className="text-[10px] font-normal capitalize">
              {k}
            </Badge>
          ))}
        </div>
      )}
      <p className="mt-3 text-[11px] text-muted-foreground">Created by {group.creator_name}</p>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {group.my_status === "active" ? (
          <Button size="sm" onClick={onOpen} className="gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark">
            <MessageCircle className="h-3.5 w-3.5" /> Open group chat
          </Button>
        ) : group.my_status === "requested" ? (
          <>
            <Button size="sm" variant="outline" disabled>
              Request sent
            </Button>
            <Button size="sm" variant="ghost" onClick={() => leave.mutate(group.id)}>
              Withdraw
            </Button>
          </>
        ) : group.my_status === "invited" ? (
          <Button size="sm" onClick={() => join.mutate(group.id)} className="bg-accent text-accent-foreground">
            Accept invitation
          </Button>
        ) : group.my_status === "rejected" ? (
          <span className="text-xs text-muted-foreground">The admin declined your request.</span>
        ) : (
          <Button
            size="sm"
            onClick={() => join.mutate(group.id)}
            disabled={join.isPending}
            className="gap-1.5 bg-[#178A45] text-white hover:bg-[#136f38]"
          >
            <UserPlus className="h-3.5 w-3.5" /> {group.is_private ? "Request to join" : "Join group"}
          </Button>
        )}
      </div>
    </article>
  );
}

function GroupForm({ group, onDone }: { group?: TravelGroup; onDone: (id?: string) => void }) {
  const create = useCreateTravelGroup();
  const update = useUpdateTravelGroup();
  const [name, setName] = useState(group?.name ?? "");
  const [description, setDescription] = useState(group?.description ?? "");
  const [keywords, setKeywords] = useState(group?.keywords.join(", ") ?? "");
  const [isPrivate, setIsPrivate] = useState(group?.is_private ?? false);
  const pending = create.isPending || update.isPending;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) return;
    const args = { name, description, keywords: parseKeywords(keywords), isPrivate };
    if (group) {
      await update.mutateAsync({ groupId: group.id, ...args });
      onDone(group.id);
    } else {
      const id = await create.mutateAsync(args);
      onDone(id as string);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-border bg-card p-5">
      <h3 className="font-display text-base font-semibold">{group ? "Edit group details" : "Create a new group"}</h3>
      <div>
        <label className="mb-1 block text-xs font-medium" htmlFor="group-name">
          Group name
        </label>
        <Input id="group-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Solo travellers in Italy" required />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium" htmlFor="group-desc">
          Description
        </label>
        <Textarea
          id="group-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="What is the group about, and who should join?"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium" htmlFor="group-keywords">
          Keywords (separated by commas, so people can find the group)
        </label>
        <Input id="group-keywords" value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="italy, food tourism, budget travel" />
      </div>
      <label className="flex items-center gap-3 text-sm">
        <Switch checked={isPrivate} onCheckedChange={setIsPrivate} />
        <span>
          <span className="font-medium">Private group</span>
          <span className="block text-xs text-muted-foreground">
            {isPrivate ? "People must ask to join and you approve or decline them." : "Anyone can join straight away."}
          </span>
        </span>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || name.trim().length < 3} className="bg-accent text-accent-foreground hover:bg-gold-dark">
          {group ? "Save changes" : "Create group"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => onDone()}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function GroupPanel({
  group,
  myMemberId,
  isPaid,
  connections,
  onClose,
}: {
  group: TravelGroup;
  myMemberId: string;
  isPaid: boolean;
  connections: Connection[];
  onClose: () => void;
}) {
  const isAdmin = group.my_role === "admin";
  const { data: members } = useTravelGroupMembers(group.id);
  const { data: messages } = useTravelGroupMessages(group.id, true);
  const send = useSendGroupMessage();
  const respond = useRespondToGroupRequest();
  const invite = useInviteToGroup();
  const manage = useManageGroupMember();
  const leave = useLeaveTravelGroup();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [inviteId, setInviteId] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  const active = (members ?? []).filter((m) => m.status === "active");
  const requests = (members ?? []).filter((m) => m.status === "requested");
  const pendingInvites = (members ?? []).filter((m) => m.status === "invited");
  const inGroup = new Set((members ?? []).map((m) => m.member_id));
  // Connections plus anyone the admin has a conversation with (the server allows both).
  const { data: conversations = [] } = useConversations();
  const invitableById = new Map<string, { id: string; full_name: string }>();
  connections
    .filter((c) => c.status === "accepted")
    .map((c) => (c.requester_id === myMemberId ? c.receiver : c.requester))
    .forEach((m) => { if (m) invitableById.set(m.id, { id: m.id, full_name: m.full_name }); });
  conversations.forEach((c) => invitableById.set(c.other_id, { id: c.other_id, full_name: c.full_name }));
  const invitable = [...invitableById.values()].filter((m) => !inGroup.has(m.id));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    send.mutate({ groupId: group.id, senderId: myMemberId, content: text.trim() });
    setText("");
  };

  return (
    <section ref={panelRef} className="scroll-mt-28 rounded-lg border border-accent/50 bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-4">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold">{group.name}</h3>
          <p className="text-xs text-muted-foreground">
            {group.member_count} member{group.member_count === 1 ? "" : "s"} · {group.is_private ? "Private" : "Public"} group
            {isAdmin && " · You are an admin"}
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          {isAdmin && (
            <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEditing((v) => !v)}>
              <Settings2 className="h-3.5 w-3.5" /> Edit
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => leave.mutate(group.id, { onSuccess: onClose })}
          >
            <LogOut className="h-3.5 w-3.5" /> Leave
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onClose} aria-label="Close group">
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {editing && (
        <div className="border-b border-border p-4">
          <GroupForm group={group} onDone={() => setEditing(false)} />
        </div>
      )}

      <div className="grid md:grid-cols-[minmax(0,1fr)_280px]">
        {/* Chat */}
        <div className="flex min-h-[380px] flex-col border-b border-border md:border-b-0 md:border-r">
          <div className="max-h-[420px] flex-1 space-y-3 overflow-y-auto p-4">
            {(messages ?? []).length === 0 && (
              <p className="py-10 text-center text-xs text-muted-foreground">No messages yet. Say hello to the group!</p>
            )}
            {(messages ?? []).map((m) => {
              const mine = m.sender_id === myMemberId;
              return (
                <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-lg p-3 ${mine ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground"}`}>
                    {!mine && <p className="mb-0.5 text-[11px] font-semibold text-accent">{m.sender_name}</p>}
                    <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                    <p className={`mt-1 text-[10px] ${mine ? "text-accent-foreground/70" : "text-muted-foreground"}`}>
                      {format(new Date(m.created_at), "d MMM, HH:mm")}
                    </p>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>
          <div className="border-t border-border p-3">
            {isPaid ? (
              <form onSubmit={submit} className="flex gap-2">
                <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write to the group..." maxLength={4000} />
                <Button type="submit" size="icon" disabled={!text.trim() || send.isPending} className="shrink-0 bg-accent text-accent-foreground hover:bg-gold-dark" aria-label="Send">
                  <Send className="h-4 w-4" />
                </Button>
              </form>
            ) : (
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <FeatureTag kind="premium" /> You can read this group. Upgrade to Premium to write messages.
                <Link to="/subscription?plan=subscription" className="font-semibold text-accent hover:underline">
                  Upgrade
                </Link>
              </p>
            )}
          </div>
        </div>

        {/* Members + admin tools */}
        <aside className="space-y-5 p-4">
          {isAdmin && requests.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-accent">Join requests ({requests.length})</h4>
              <ul className="space-y-2">
                {requests.map((r) => (
                  <li key={r.membership_id} className="flex items-center gap-2 text-sm">
                    <Link to={`/member/${r.member_id}`} className="flex-1 truncate hover:underline">
                      {r.full_name}
                    </Link>
                    <Button size="icon" className="h-7 w-7 bg-[#178A45] text-white hover:bg-[#136f38]" aria-label={`Approve ${r.full_name}`} onClick={() => respond.mutate({ membershipId: r.membership_id, approve: true })}>
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                    <Button size="icon" variant="outline" className="h-7 w-7" aria-label={`Decline ${r.full_name}`} onClick={() => respond.mutate({ membershipId: r.membership_id, approve: false })}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {isAdmin && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Invite someone</h4>
              {invitable.length === 0 ? (
                <p className="text-xs text-muted-foreground">Everyone you're connected to or have talked to is already in this group.</p>
              ) : (
                <div className="flex gap-2">
                  <select
                    value={inviteId}
                    onChange={(e) => setInviteId(e.target.value)}
                    className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm"
                    aria-label="Choose someone to invite"
                  >
                    <option value="">Choose...</option>
                    {invitable.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    disabled={!inviteId}
                    onClick={() => invite.mutate({ groupId: group.id, memberId: inviteId }, { onSuccess: () => setInviteId("") })}
                  >
                    Invite
                  </Button>
                </div>
              )}
              {pendingInvites.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">Invited: {pendingInvites.map((m) => m.full_name).join(", ")}</p>
              )}
            </div>
          )}

          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Members ({active.length})</h4>
            <ul className="space-y-1.5">
              {active.map((m) => (
                <li key={m.membership_id} className="group flex items-center gap-2 text-sm">
                  <Link to={`/member/${m.member_id}`} className="min-w-0 flex-1 truncate hover:underline">
                    {m.full_name}
                    {m.member_id === myMemberId && <span className="text-muted-foreground"> (you)</span>}
                  </Link>
                  {m.role === "admin" && <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-label="Admin" />}
                  {isAdmin && m.member_id !== myMemberId && (
                    <span className="flex gap-1">
                      {m.role !== "admin" && (
                        <Button size="icon" variant="ghost" className="h-6 w-6" title="Make admin" onClick={() => manage.mutate({ membershipId: m.membership_id, action: "make_admin" })}>
                          <ShieldCheck className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" className="h-6 w-6" title="Remove from group" onClick={() => manage.mutate({ membershipId: m.membership_id, action: "remove" })}>
                        <UserMinus className="h-3.5 w-3.5" />
                      </Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </section>
  );
}

export default CommunityGroups;
