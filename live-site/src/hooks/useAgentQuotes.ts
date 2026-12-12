import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rpc } from "@/hooks/useCreator";
import type { AgentQuote } from "@/lib/agentQuotes";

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
    deposit_amount: Number(r.deposit_amount),
    platform_fee: Number(r.platform_fee),
    payout_amount: Number(r.payout_amount),
    fee_pct: Number(r.fee_pct),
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

/** Can the signed-in member send quotes (Travel Agent on Plan 2+, or admin)? */
export function useCanSendQuotes(enabled = true) {
  return useQuery({
    queryKey: ["can-send-agent-quotes"],
    enabled,
    staleTime: 60_000,
    queryFn: () => rpc<boolean>("can_send_agent_quotes").catch(() => false),
  });
}

/** The fee TravelogueX keeps from each deposit, as a percentage. */
export function useDepositFeePct(enabled = true) {
  return useQuery({
    queryKey: ["agent-deposit-fee-pct"],
    enabled,
    staleTime: 60_000,
    queryFn: async () => Number(await rpc<number>("agent_deposit_fee_pct").catch(() => 0)) || 0,
  });
}

export function useSendQuote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (row: Record<string, unknown>) => {
      const { data, error } = await quotes().insert(row).select().single();
      if (error) throw error;
      return data as AgentQuote;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agent-quotes"] }),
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agent-quotes"] }),
  });
}

/**
 * Send the traveller to PayFast for the deposit. The amount comes from the
 * quote on the server, never from here.
 */
export async function startDepositPayment(quote: Pick<AgentQuote, "id">, userId: string) {
  const origin = window.location.origin;
  const { data, error } = await supabase.functions.invoke("payfast-payment", {
    body: {
      paymentType: "agent_deposit",
      agentQuoteId: quote.id,
      userId,
      returnUrl: `${origin}/dashboard?section=quotes&deposit=success`,
      cancelUrl: `${origin}/dashboard?section=quotes&deposit=cancelled`,
    },
  });
  if (error) {
    // supabase-js hides the function's JSON error behind a generic message.
    let message = error.message;
    try {
      const body = await (error as { context?: { json?: () => Promise<{ error?: string }> } }).context?.json?.();
      if (body?.error) message = body.error;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  if (!data?.paymentUrl || !data?.paymentData) throw new Error(data?.error || "Could not start the payment.");
  const form = document.createElement("form");
  form.method = "POST";
  form.action = data.paymentUrl;
  Object.entries(data.paymentData).forEach(([k, v]) => {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = k;
    input.value = String(v);
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
}
