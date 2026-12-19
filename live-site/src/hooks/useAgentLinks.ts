import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { AgentLink, AgentLinkDraft, PublicAgentLink } from "@/lib/agentLinks";

// agent_links is newer than the generated types, so it is reached untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const links = () => (supabase as any).from("agent_links");
const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data as T;
};

/** The signed-in agent's own links, with their addresses and click counts. */
export function useMyAgentLinks(memberId?: string | null) {
  return useQuery({
    queryKey: ["agent-links", memberId ?? null],
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await links()
        .select("*")
        .eq("member_id", memberId)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AgentLink[];
    },
  });
}

export function useSaveAgentLink(memberId?: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: AgentLinkDraft }) => {
      const row = { label: draft.label.trim(), description: draft.description.trim(), url: draft.url.trim() };
      const q = id ? links().update(row).eq("id", id) : links().insert({ ...row, member_id: memberId });
      const { error } = await q;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-links"] });
      qc.invalidateQueries({ queryKey: ["agent-public-links"] });
    },
  });
}

export function useDeleteAgentLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await links().delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-links"] });
      qc.invalidateQueries({ queryKey: ["agent-public-links"] });
    },
  });
}

/** An agent's links as visitors see them (empty when their plan doesn't cover links). */
export function useAgentPublicLinks(memberId?: string | null) {
  return useQuery({
    queryKey: ["agent-public-links", memberId ?? null],
    enabled: !!memberId,
    staleTime: 60_000,
    queryFn: () => rpc<PublicAgentLink[]>("agent_public_links", { _member: memberId }).catch(() => []),
  });
}

/** Links attached to one quote, for the agent and the traveller on it. */
export function useQuoteLinks(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["agent-quote-links", quoteId],
    enabled,
    staleTime: 60_000,
    queryFn: () => rpc<PublicAgentLink[]>("agent_quote_links", { _quote: quoteId }).catch(() => []),
  });
}

/** Resolve /out/<id>: where to send the visitor, or null when the link is gone. */
export async function openAgentLink(id: string): Promise<{ url: string; label: string; host: string; agent_name: string } | null> {
  const rows = await rpc<{ url: string; label: string; host: string; agent_name: string }[]>("open_agent_link", { _link: id });
  return rows?.[0] ?? null;
}
