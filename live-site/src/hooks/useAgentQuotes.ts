import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rpc } from "@/hooks/useCreator";
import type { AgentQuote } from "@/lib/agentQuotes";
import type { QuoteEmailResult } from "@/lib/quoteShare";

// agent_quotes is newer than the generated types, so it is reached untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const quotes = () => (supabase as any).from("agent_quotes");

type Person = { id: string; full_name: string; avatar_url: string | null };
type TripRef = { id: string; title: string };

export interface QuoteWithPeople extends AgentQuote {
  agent: Person | null;
  traveller: Person | null;
  trip: TripRef | null;
}

async function withPeople(rows: AgentQuote[]): Promise<QuoteWithPeople[]> {
  if (rows.length === 0) return [];
  const memberIds = [...new Set(rows.flatMap((r) => [r.agent_member_id, r.traveler_member_id]))];
  const tripIds = [...new Set(rows.map((r) => r.trip_id).filter(Boolean))] as string[];
  const [{ data: members }, { data: trips }] = await Promise.all([
    supabase.from("members").select("id, full_name, avatar_url").in("id", memberIds),
    tripIds.length ? supabase.from("trips").select("id, title").in("id", tripIds) : Promise.resolve({ data: [] as TripRef[] }),
  ]);
  const byId = new Map<string, Person>((members ?? []).map((m: Person) => [m.id, m]));
  const tripById = new Map<string, TripRef>((trips ?? []).map((t: TripRef) => [t.id, t]));
  return rows.map((r) => ({
    ...r,
    total_price: Number(r.total_price),
    link_ids: r.link_ids ?? [],
    agent: byId.get(r.agent_member_id) ?? null,
    traveller: byId.get(r.traveler_member_id) ?? null,
    trip: r.trip_id ? tripById.get(r.trip_id) ?? null : null,
  }));
}

/** Quotes this member sent (as an agent) and received (as a traveller). */
export function useMyQuotes(memberId?: string | null) {
  return useQuery({
    queryKey: ["agent-quotes", memberId ?? null],
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await quotes()
        .select("*")
        .or(`agent_member_id.eq.${memberId},traveler_member_id.eq.${memberId}`)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      const all = await withPeople((data ?? []) as AgentQuote[]);
      return {
        sent: all.filter((q) => q.agent_member_id === memberId),
        received: all.filter((q) => q.traveler_member_id === memberId),
      };
    },
  });
}

/** Can the signed-in member send quotes (any Travel Agent, Starter within its monthly limit, or admin)? */
export function useCanSendQuotes(enabled = true) {
  return useQuery({
    queryKey: ["can-send-agent-quotes"],
    enabled,
    staleTime: 60_000,
    queryFn: () => rpc<boolean>("can_send_agent_quotes").catch(() => false),
  });
}

export interface AgentTier {
  /** paid: Travel Agent plan (or free week, or admin). starter: free Starter tier. none: not an agent. */
  tier: "paid" | "starter" | "none";
  quotes_used: number;
  /** Quotes allowed this month; null means no limit. */
  quote_limit: number | null;
  link_limit: number;
}

/** What the signed-in member's agent tools allow (Starter: 3 quotes a month, 3 booking links). */
export function useAgentTier(enabled = true) {
  return useQuery({
    queryKey: ["agent-tier"],
    enabled,
    staleTime: 30_000,
    queryFn: () =>
      rpc<AgentTier>("my_agent_tier").catch(
        (): AgentTier => ({ tier: "none", quotes_used: 0, quote_limit: 0, link_limit: 0 }),
      ),
  });
}

/** Quotes left this month, or null when there's no limit. */
export const quotesLeft = (t?: AgentTier | null): number | null =>
  !t || t.quote_limit === null ? null : Math.max(0, t.quote_limit - t.quotes_used);

export function useSendQuote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (row: Record<string, unknown>) => {
      const { data, error } = await quotes().insert(row).select().single();
      if (error) throw error;
      return data as AgentQuote;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-quotes"] });
      qc.invalidateQueries({ queryKey: ["agent-tier"] });
      qc.invalidateQueries({ queryKey: ["agent-stats"] });
    },
  });
}

export function useUpdateQuote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Record<string, unknown> }) => {
      const { data, error } = await quotes().update(patch).eq("id", id).select().maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("You can't change this quote.");
      return data as AgentQuote;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-quotes"] });
      qc.invalidateQueries({ queryKey: ["agent-quote-links"] });
      qc.invalidateQueries({ queryKey: ["agent-stats"] });
    },
  });
}

/** Emails a quote to the member it is for. Never throws: the quote itself is already saved. */
export function useEmailQuote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (quoteId: string): Promise<QuoteEmailResult> => {
      try {
        const { data, error } = await supabase.functions.invoke("send-quote-email", { body: { quote_id: quoteId } });
        if (error || typeof data?.emailed !== "boolean") return { emailed: false, reason: "failed" };
        return data as QuoteEmailResult;
      } catch {
        return { emailed: false, reason: "failed" };
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agent-quote-emails"] }),
  });
}

/** When a quote the signed-in agent sent was last emailed, or null. */
export function useQuoteEmailedAt(quoteId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["agent-quote-emails", quoteId],
    enabled,
    queryFn: async (): Promise<string | null> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase as any)
        .from("agent_quote_emails")
        .select("sent_at")
        .eq("quote_id", quoteId)
        .not("sent_at", "is", null)
        .order("sent_at", { ascending: false })
        .limit(1);
      if (error) throw error;
      return data?.[0]?.sent_at ?? null;
    },
  });
}
