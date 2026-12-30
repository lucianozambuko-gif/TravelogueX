import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { summariseRatings, type RatingSummary } from "@/lib/leaderboard";

/** Average star rating per trip and shield rating per member (both are public). */
export function useLeaderboardRatings() {
  return useQuery({
    queryKey: ["leaderboard-ratings"],
    staleTime: 60_000,
    queryFn: async (): Promise<{ trips: Map<string, RatingSummary>; members: Map<string, RatingSummary> }> => {
      const [tripRes, memberRes] = await Promise.all([
        supabase.from("trip_ratings").select("trip_id, rating").limit(10000),
        supabase.from("member_ratings").select("member_id, rating").limit(10000),
      ]);
      return {
        trips: summariseRatings((tripRes.data ?? []).map((r) => ({ key: r.trip_id as string, rating: r.rating }))),
        members: summariseRatings((memberRes.data ?? []).map((r) => ({ key: r.member_id as string, rating: r.rating }))),
      };
    },
  });
}
