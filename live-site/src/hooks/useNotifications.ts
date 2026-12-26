import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export type NotificationKind =
  | "message"
  | "connection_request"
  | "connection_accepted"
  | "group_join_request"
  | "group_invite"
  | "group_approved"
  | "creator_commission"
  | "creator_verified"
  | "trial_ending"
  | "plan_ended"
  | "plan_ending"
  | "agent_quote"
  | "reaction"
  | "comment"
  | "article_update"
  | "ad_update"
  | "partnership_update";

export interface MemberNotification {
  id: string;
  member_id: string;
  actor_id: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  read_at: string | null;
  created_at: string;
}

const KEY = "member-notifications";
// member_notifications is newer than the generated types file.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase as any).from("member_notifications");

/** Latest notifications for this member, kept up to date in real time. */
export function useNotifications(memberId: string | undefined) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: [KEY, memberId],
    enabled: !!memberId,
    staleTime: 30_000,
    queryFn: async (): Promise<MemberNotification[]> => {
      const { data, error } = await table()
        .select("*")
        .eq("member_id", memberId!)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!memberId) return;
    const channel = supabase
      .channel(`member-notifications-${memberId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "member_notifications", filter: `member_id=eq.${memberId}` },
        (payload) => {
          qc.invalidateQueries({ queryKey: [KEY, memberId] });
          const n = payload.new as MemberNotification | undefined;
          // New messages already pop up their own alert, so only announce the rest.
          if (payload.eventType === "INSERT" && n && n.kind !== "message") {
            toast({ title: n.title, description: n.body || undefined });
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [memberId, qc]);

  const items = query.data ?? [];
  return { ...query, items, unread: items.filter((n) => !n.read_at).length };
}

export function useMarkNotificationsRead(memberId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      let q = table().update({ read_at: new Date().toISOString() }).eq("member_id", memberId!).is("read_at", null);
      if (ids && ids.length > 0) q = q.in("id", ids);
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [KEY, memberId] }),
  });
}
