import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyMember } from "./useConnections";
import { useEffect } from "react";
import { toast } from "@/hooks/use-toast";
import { playNotificationSound, sendBrowserNotification } from "@/lib/notificationSound";
import { sortConversations, type Conversation } from "@/lib/messaging";

export interface PrivateMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
  trip_id?: string | null;
}

export function useConversation(otherMemberId: string | null) {
  const { data: myMember } = useMyMember();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["messages", myMember?.id, otherMemberId],
    enabled: !!myMember?.id && !!otherMemberId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("private_messages")
        .select("*")
        .or(
          `and(sender_id.eq.${myMember!.id},receiver_id.eq.${otherMemberId}),and(sender_id.eq.${otherMemberId},receiver_id.eq.${myMember!.id})`
        )
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as PrivateMessage[];
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });

  // Realtime subscription
  useEffect(() => {
    if (!myMember?.id || !otherMemberId) return;
    const channel = supabase
      .channel(`messages-${myMember.id}-${otherMemberId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "private_messages" },
        (payload) => {
          const msg = payload.new as PrivateMessage;
          if (
            (msg.sender_id === myMember.id && msg.receiver_id === otherMemberId) ||
            (msg.sender_id === otherMemberId && msg.receiver_id === myMember.id)
          ) {
            qc.invalidateQueries({ queryKey: ["messages", myMember.id, otherMemberId] });
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [myMember?.id, otherMemberId, qc]);

  return query;
}

export function useSendMessage() {
  const qc = useQueryClient();
  const { data: myMember } = useMyMember();

  return useMutation({
    mutationFn: async ({ receiverId, content, tripId }: { receiverId: string; content: string; tripId?: string }) => {
      if (!myMember) throw new Error("Not logged in");
      const row: any = { sender_id: myMember.id, receiver_id: receiverId, content };
      if (tripId) row.trip_id = tripId;
      const { error } = await supabase
        .from("private_messages")
        .insert(row);
      if (error) throw error;
    },
    onSuccess: (_, { receiverId }) => {
      qc.invalidateQueries({ queryKey: ["messages", myMember?.id, receiverId] });
      qc.invalidateQueries({ queryKey: ["conversations", myMember?.id] });
      qc.invalidateQueries({ queryKey: ["trip-inquiries"] });
      qc.invalidateQueries({ queryKey: ["unread-inquiries"] });
    },
  });
}

/** Count of unread messages received by this member, with realtime updates */
export function useUnreadInquiriesCount(memberId: string | undefined) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["unread-inquiries", memberId],
    enabled: !!memberId,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("private_messages")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", memberId!)
        .eq("read", false);
      if (error) throw error;
      return count ?? 0;
    },
  });

  // Realtime: re-fetch count on any INSERT or UPDATE to private_messages
  useEffect(() => {
    if (!memberId) return;
    const channel = supabase
      .channel(`unread-inquiries-${memberId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "private_messages", filter: `receiver_id=eq.${memberId}` },
        (payload) => {
          qc.invalidateQueries({ queryKey: ["unread-inquiries", memberId] });
          const msg = payload.new as PrivateMessage;
          const title = msg.trip_id ? "New trip inquiry" : "New message";
          const body = msg.trip_id
            ? "You have a new inquiry about one of your trips."
            : "You have a new message.";
          toast({ title, description: body });
          playNotificationSound();
          sendBrowserNotification(title, body);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "private_messages" },
        () => {
          qc.invalidateQueries({ queryKey: ["unread-inquiries", memberId] });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [memberId, qc]);

  return query;
}

/**
 * Everyone the signed-in member has a conversation with: accepted connections
 * plus anyone they've exchanged a message with (trip and stay enquiries,
 * messages from the TravelogueX team). Refreshes when a message arrives.
 */
export function useConversations() {
  const { data: myMember } = useMyMember();
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ["conversations", myMember?.id],
    enabled: !!myMember?.id,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("list_my_conversations");
      if (error) throw error;
      return sortConversations((data ?? []) as Conversation[]);
    },
    refetchInterval: 30_000,
    staleTime: 10_000,
  });

  useEffect(() => {
    if (!myMember?.id) return;
    const channel = supabase
      .channel(`conversations-${myMember.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "private_messages", filter: `receiver_id=eq.${myMember.id}` },
        () => qc.invalidateQueries({ queryKey: ["conversations", myMember.id] }),
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [myMember?.id, qc]);

  return query;
}

/** Marks every message from otherMemberId to me as read. */
export function useMarkConversationRead() {
  const qc = useQueryClient();
  const { data: myMember } = useMyMember();
  return useMutation({
    mutationFn: async (otherMemberId: string) => {
      if (!myMember) return;
      const { error } = await supabase
        .from("private_messages")
        .update({ read: true })
        .eq("sender_id", otherMemberId)
        .eq("receiver_id", myMember.id)
        .eq("read", false);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations", myMember?.id] });
      qc.invalidateQueries({ queryKey: ["unread-inquiries", myMember?.id] });
    },
  });
}
