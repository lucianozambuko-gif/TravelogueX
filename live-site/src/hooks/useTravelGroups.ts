// Community travel groups: discovery, join requests, admin approval, invites and group chat.
// Every change runs through security-definer SQL functions (see the travel_groups migration),
// so members can never approve their own request or promote themselves.
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";

export type GroupStatus = "active" | "requested" | "invited" | "rejected";

export interface TravelGroup {
  id: string;
  name: string;
  description: string;
  keywords: string[];
  is_private: boolean;
  created_by: string;
  creator_name: string;
  created_at: string;
  member_count: number;
  my_status: GroupStatus | null;
  my_role: "admin" | "member" | null;
}

export interface TravelGroupMember {
  membership_id: string;
  member_id: string;
  full_name: string;
  avatar_url: string | null;
  role: "admin" | "member";
  status: GroupStatus;
  created_at: string;
}

export interface TravelGroupMessage {
  id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  created_at: string;
}

// The generated Supabase types predate these functions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const rpc = (fn: string, args?: Record<string, unknown>) => (supabase.rpc as any)(fn, args);

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const GROUP_KEYWORD_SUGGESTIONS = [
  "Backpacking",
  "Solo travellers",
  "Italy",
  "South Africa",
  "Food tourism",
  "Adventure travel",
  "Budget travel",
];

export function useTravelGroups(search: string) {
  return useQuery({
    queryKey: ["travel-groups", search.trim().toLowerCase()],
    queryFn: () => call<TravelGroup[]>("list_travel_groups", { _q: search.trim() || null }),
    staleTime: 15_000,
  });
}

export function useTravelGroupMembers(groupId: string | null) {
  return useQuery({
    queryKey: ["travel-group-members", groupId],
    enabled: !!groupId,
    queryFn: () => call<TravelGroupMember[]>("list_travel_group_members", { _group: groupId }),
  });
}

export function useTravelGroupMessages(groupId: string | null, enabled: boolean) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["travel-group-messages", groupId],
    enabled: !!groupId && enabled,
    queryFn: async () =>
      (await call<TravelGroupMessage[]>("list_travel_group_messages", { _group: groupId })).reverse(),
    refetchInterval: 20_000,
  });

  useEffect(() => {
    if (!groupId || !enabled) return;
    const channel = supabase
      .channel(`travel-group-${groupId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "travel_group_messages", filter: `group_id=eq.${groupId}` },
        () => qc.invalidateQueries({ queryKey: ["travel-group-messages", groupId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, enabled, qc]);

  return query;
}

function useGroupMutation<A>(fn: (args: A) => Promise<unknown>, success?: (args: A, result: unknown) => string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result, args) => {
      qc.invalidateQueries({ queryKey: ["travel-groups"] });
      qc.invalidateQueries({ queryKey: ["travel-group-members"] });
      const msg = success?.(args, result);
      if (msg) toast({ title: msg });
    },
    onError: (e: Error) => toast({ title: "Something went wrong", description: e.message, variant: "destructive" }),
  });
}

export const useCreateTravelGroup = () =>
  useGroupMutation(
    (a: { name: string; description: string; keywords: string[]; isPrivate: boolean }) =>
      call<string>("create_travel_group", {
        _name: a.name,
        _description: a.description,
        _keywords: a.keywords,
        _is_private: a.isPrivate,
      }),
    () => "Group created. You are its admin.",
  );

export const useUpdateTravelGroup = () =>
  useGroupMutation(
    (a: { groupId: string; name: string; description: string; keywords: string[]; isPrivate: boolean }) =>
      call("update_travel_group", {
        _group: a.groupId,
        _name: a.name,
        _description: a.description,
        _keywords: a.keywords,
        _is_private: a.isPrivate,
      }),
    () => "Group details saved.",
  );

export const useJoinTravelGroup = () =>
  useGroupMutation(
    (groupId: string) => call<GroupStatus>("join_travel_group", { _group: groupId }),
    (_a, status) =>
      status === "active" ? "You joined the group." : "Request sent. The group admin will approve or decline it.",
  );

export const useRespondToGroupRequest = () =>
  useGroupMutation(
    (a: { membershipId: string; approve: boolean }) =>
      call("respond_travel_group_request", { _membership: a.membershipId, _approve: a.approve }),
    (a) => (a.approve ? "Request approved." : "Request declined."),
  );

export const useInviteToGroup = () =>
  useGroupMutation(
    (a: { groupId: string; memberId: string }) =>
      call("invite_to_travel_group", { _group: a.groupId, _member: a.memberId }),
    () => "Invitation sent.",
  );

export const useLeaveTravelGroup = () =>
  useGroupMutation((groupId: string) => call("leave_travel_group", { _group: groupId }), () => "Done.");

export const useManageGroupMember = () =>
  useGroupMutation(
    (a: { membershipId: string; action: "remove" | "make_admin" }) =>
      call("manage_travel_group_member", { _membership: a.membershipId, _action: a.action }),
    (a) => (a.action === "remove" ? "Member removed." : "Member is now an admin."),
  );

export function useSendGroupMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: { groupId: string; senderId: string; content: string }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase.from as any)("travel_group_messages").insert({
        group_id: a.groupId,
        sender_id: a.senderId,
        content: a.content,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: (_r, a) => qc.invalidateQueries({ queryKey: ["travel-group-messages", a.groupId] }),
    onError: (e: Error) => toast({ title: "Message not sent", description: e.message, variant: "destructive" }),
  });
}
