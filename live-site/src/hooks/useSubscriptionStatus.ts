import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface SubscriptionStatus {
  isPaid: boolean;
  subscription: any | null;
  loading: boolean;
}

/** React Query key for the premium check, so other code can refresh it after a payment. */
export const PREMIUM_QUERY_KEY = "premium-status";

/**
 * The single source of truth for "is this member premium?".
 *
 * For the signed-in user it asks the database (is_premium_user), which counts an
 * active, unexpired member_subscriptions row, and also treats admins as premium.
 * That is the same check the database uses to allow premium-only actions, so the
 * screens and the server always agree. Pass memberId to check another member.
 */
export const useSubscriptionStatus = (memberId?: string): SubscriptionStatus => {
  const { user } = useAuth();

  const { data, isLoading } = useQuery({
    queryKey: [PREMIUM_QUERY_KEY, user?.id ?? null, memberId ?? null],
    enabled: !!user,
    staleTime: 60_000,
    queryFn: async () => {
      const now = new Date().toISOString();
      let query = (supabase.from("member_subscriptions") as any)
        .select("*")
        .eq("status", "active")
        .gte("expires_at", now)
        .order("expires_at", { ascending: false })
        .limit(1);
      query = memberId ? query.eq("member_id", memberId) : query.eq("user_id", user!.id);
      const { data: rows } = await query;
      const subscription = rows && rows.length > 0 ? rows[0] : null;

      if (memberId) return { isPaid: !!subscription, subscription };

      const { data: premium, error } = await (supabase.rpc as any)("is_premium_user");
      const isPaid = error ? !!subscription : premium === true || !!subscription;
      return { isPaid, subscription };
    },
  });

  if (!user) return { isPaid: false, subscription: null, loading: false };
  return {
    isPaid: data?.isPaid ?? false,
    subscription: data?.subscription ?? null,
    loading: isLoading,
  };
};

/** Is the signed-in viewer premium? */
export const useIsViewerPaid = (): SubscriptionStatus => useSubscriptionStatus();
