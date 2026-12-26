import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, MessageSquare, UserPlus, UserCheck, Users, CheckCheck, Wallet, BadgeCheck, Clock, FileText, Heart, MessageCircle, PenLine, BadgePercent, Handshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useMyMember } from "@/hooks/useConnections";
import {
  useMarkNotificationsRead,
  useNotifications,
  type MemberNotification,
  type NotificationKind,
} from "@/hooks/useNotifications";
import { formatDay } from "@/lib/formatDay";

const ICONS: Record<NotificationKind, typeof Bell> = {
  message: MessageSquare,
  connection_request: UserPlus,
  connection_accepted: UserCheck,
  group_join_request: Users,
  group_invite: Users,
  group_approved: Users,
  creator_commission: Wallet,
  creator_verified: BadgeCheck,
  trial_ending: Clock,
  plan_ended: Clock,
  plan_ending: Clock,
  agent_quote: FileText,
  reaction: Heart,
  comment: MessageCircle,
  article_update: PenLine,
  ad_update: BadgePercent,
  partnership_update: Handshake,
};

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return formatDay(iso);
}

const NotificationBell = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: me } = useMyMember();
  const { items, unread, isLoading } = useNotifications(me?.id);
  const markRead = useMarkNotificationsRead(me?.id);

  if (!me) return null;

  const openItem = (n: MemberNotification) => {
    if (!n.read_at) markRead.mutate([n.id]);
    setOpen(false);
    navigate(n.link || "/messages");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-muted-foreground"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,360px)] p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <p className="font-display text-sm font-semibold text-foreground">Notifications</p>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markRead.mutate(undefined)}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
            </button>
          )}
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {isLoading ? (
            <p className="px-4 py-6 text-sm text-muted-foreground text-center">Loading…</p>
          ) : items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="h-6 w-6 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-foreground font-medium">You're all caught up</p>
              <p className="text-xs text-muted-foreground mt-1">
                New messages, connection requests and group updates will show here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => {
                const Icon = ICONS[n.kind] ?? Bell;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => openItem(n)}
                      className={`w-full text-left flex gap-3 px-4 py-3 min-h-[56px] hover:bg-muted/50 transition-colors ${n.read_at ? "" : "bg-accent/5"}`}
                    >
                      <span className="h-8 w-8 shrink-0 rounded-full bg-accent/10 flex items-center justify-center">
                        <Icon className="h-4 w-4 text-accent" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className={`block text-sm ${n.read_at ? "text-foreground" : "text-foreground font-semibold"}`}>
                          {n.title}
                        </span>
                        {n.body && <span className="block text-xs text-muted-foreground truncate">{n.body}</span>}
                        <span className="block text-[11px] text-muted-foreground mt-0.5">{timeAgo(n.created_at)}</span>
                      </span>
                      {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default NotificationBell;
