import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// These functions are newer than the generated types, so they are reached untyped.
const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data as T;
};

export interface AgentContactOptions {
  /** The agent takes quote requests (Starter or Travel Agent plan). */
  quote_requests: boolean;
  /** The agent is on the Travel Agent plan, switched WhatsApp enquiries on and saved a number. */
  whatsapp: boolean;
}

/** How a visitor can reach this Travel Agent. No phone numbers come back here. */
export function useAgentContactOptions(agentId?: string | null) {
  return useQuery({
    queryKey: ["agent-contact-options", agentId ?? null],
    enabled: !!agentId,
    staleTime: 60_000,
    queryFn: () =>
      rpc<AgentContactOptions>("agent_contact_options", { _member: agentId }).catch(
        (): AgentContactOptions => ({ quote_requests: false, whatsapp: false }),
      ),
  });
}

/** Sends a quote request to the agent's Messages inbox. */
export function useSendQuoteRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ agentId, message }: { agentId: string; message: string }) =>
      rpc<string>("send_agent_quote_request", { _agent: agentId, _message: message }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages"] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}

/** Gets the agent's WhatsApp number for the signed-in visitor, and counts the tap. Null when it's off. */
export function useAgentWhatsApp() {
  return useMutation({
    mutationFn: (agentId: string) => rpc<string | null>("agent_whatsapp_contact", { _agent: agentId }),
  });
}

export interface AgentStats {
  open_quotes: number;
  accepted_30d: number;
  quotes_this_month: number;
  unread_enquiries: number;
  quote_requests_30d: number;
  link_clicks: number;
  whatsapp_taps_30d: number;
  whatsapp_on: boolean;
  plan_expires_at: string | null;
}

/** The signed-in agent's numbers for the Overview. */
export function useMyAgentStats(enabled = true) {
  return useQuery({
    queryKey: ["agent-stats"],
    enabled,
    staleTime: 30_000,
    queryFn: () => rpc<AgentStats>("my_agent_stats"),
  });
}

/** Turns WhatsApp enquiries on or off for the signed-in agent (on needs the Travel Agent plan). */
export function useSetAgentWhatsApp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (on: boolean) => rpc<boolean>("set_agent_whatsapp_enquiries", { _on: on }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-stats"] });
      qc.invalidateQueries({ queryKey: ["agent-contact-options"] });
    },
  });
}
