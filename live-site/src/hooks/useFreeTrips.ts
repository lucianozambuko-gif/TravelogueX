import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";

/** How many full AI trip plans a member can build before paying. Matches the database. */
export const FREE_TRIP_LIMIT = 2;

export const FREE_TRIPS_QUERY_KEY = "free-trips";

interface FreeTrips {
  limit: number;
  used: number;
  remaining: number;
  /** Premium members have no limit. */
  unlimited: boolean;
  loading: boolean;
}

/**
 * The free trial: every member gets 2 full AI trip plans, no card needed.
 * The ai-trip-builder function spends them; this only reads the count.
 */
export const useFreeTrips = (): FreeTrips => {
  const { user } = useAuth();
  const { isPaid, loading: paidLoading } = useSubscriptionStatus();

  const { data, isLoading } = useQuery({
    queryKey: [FREE_TRIPS_QUERY_KEY, user?.id ?? null],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data: status, error } = await (supabase.rpc as any)("free_trip_status");
      if (error || !status) return { used: 0 };
      return { used: Number(status.used) || 0 };
    },
  });

  const used = Math.min(data?.used ?? 0, FREE_TRIP_LIMIT);
  return {
    limit: FREE_TRIP_LIMIT,
    used,
    remaining: FREE_TRIP_LIMIT - used,
    unlimited: isPaid,
    loading: !!user && (isLoading || paidLoading),
  };
};
