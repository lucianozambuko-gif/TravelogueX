import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SupportRequest {
  id: string;
  member_id: string | null;
  subject: string;
  message: string;
  priority: boolean;
  status: "open" | "answered" | "closed";
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
}

const table = () => (supabase as any).from("support_requests");

export function useMySupportRequests() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-support", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await table().select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SupportRequest[];
    },
  });
}

/** Priority (Business plan) and member are set by the database, not here. */
export function useCreateSupportRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { subject: string; message: string }) => {
      const { error } = await table().insert({ subject: input.subject.trim(), message: input.message.trim() });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-support"] }),
  });
}

/** Admin: every request, Business (priority) first, open before answered. */
export function useAllSupportRequests() {
  return useQuery({
    queryKey: ["all-support"],
    queryFn: async () => {
      const { data, error } = await table()
        .select("*, members:member_id(id, full_name)")
        .order("status", { ascending: true })
        .order("priority", { ascending: false })
        .order("created_at", { ascending: true })
        .limit(300);
      if (error) throw error;
      return (data ?? []) as (SupportRequest & { members: { id: string; full_name: string } | null })[];
    },
  });
}

export function useReplySupportRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; reply: string; close?: boolean }) => {
      const { error } = await table()
        .update({
          admin_reply: input.reply.trim() || null,
          replied_at: new Date().toISOString(),
          status: input.close ? "closed" : "answered",
        })
        .eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["all-support"] }),
  });
}
