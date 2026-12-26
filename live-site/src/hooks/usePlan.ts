import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Plans by rank: premium = Traveler (1), bundle = Creator and agent = monthly
 * Travel Agent (2), business = Business (3). my_plan() answers by rank, so it
 * says "bundle" for rank 2; my_trial_status() names "agent" for Travel Agents.
 */
export type PlanKey = "premium" | "bundle" | "agent" | "business";
export const PLAN_RANK: Record<PlanKey, number> = { premium: 1, bundle: 2, agent: 2, business: 3 };

const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await (supabase.rpc as any)(fn, args);
  if (error) throw error;
  return data as T;
};

/**
 * The signed-in member's effective plan (bought, or their portal's plan during the free week).
 * rank: 0 none, 1 Traveler, 2 Creator or Travel Agent, 3 Business.
 */
export function useMyPlan() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ["my-plan", user?.id ?? null],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: () => rpc<PlanKey | null>("my_plan"),
  });
  const plan = user ? (data ?? null) : null;
  return { plan, rank: plan ? PLAN_RANK[plan] : 0, loading: !!user && isLoading };
}

export interface TrialStatus {
  trial_ends_at: string | null;
  in_trial: boolean;
  paid: boolean;
  trial_plan: PlanKey;
}

/** Free-week status of the signed-in member. */
export function useTrialStatus() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["trial-status", user?.id ?? null],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: () => rpc<TrialStatus>("my_trial_status"),
  });
}

/** Members on an active Business plan, with whether the team has verified them. */
export function useBusinessMembers() {
  return useQuery({
    queryKey: ["business-members"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const rows = await rpc<{ member_id: string; verified: boolean }[]>("business_members").catch(() => []);
      return new Map((rows ?? []).map((r) => [r.member_id, r.verified] as const));
    },
  });
}

/** What another member can offer right now (their plan or free week covers it). */
export function useMemberOffers(memberId?: string | null) {
  return useQuery({
    queryKey: ["member-offers", memberId ?? null],
    enabled: !!memberId,
    staleTime: 60_000,
    queryFn: () => rpc<{ consultancy: boolean; organised_trips: boolean } | null>("member_offers", { _member: memberId }),
  });
}

export interface MemberContact {
  contact_email: string | null;
  contact_phone: string | null;
  whatsapp_number: string | null;
}

/** Contact details: answered only for the member themselves, admins and paying members. */
export function useMemberContact(memberId?: string | null, enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["member-contact", memberId ?? null, user?.id ?? null],
    enabled: !!memberId && !!user && enabled,
    queryFn: async () => {
      const rows = await rpc<MemberContact[]>("get_member_contact", { _member: memberId });
      return rows?.[0] ?? null;
    },
  });
}

/** Full day-by-day itinerary: for paying members, the owner and admins. */
export function useTripItinerary(tripId?: string | null) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["trip-itinerary", tripId ?? null, user?.id ?? null],
    enabled: !!tripId,
    queryFn: () => rpc<unknown>("get_trip_itinerary", { _trip: tripId }),
  });
}
