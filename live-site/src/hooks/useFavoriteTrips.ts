import { withTripCostCurrency } from "@/lib/dbColumns";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { DbTrip } from "@/hooks/useTrips";

/**
 * Fetch all trips the current user has favorited (stored in trip_bookmarks).
 * RLS guarantees only the owner can read their own bookmarks.
 */
export function useMyFavoriteTrips() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-favorite-trips", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: bookmarks, error: bmErr } = await supabase
        .from("trip_bookmarks")
        .select("trip_id, created_at")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (bmErr) throw bmErr;
      const ids = (bookmarks ?? []).map((b) => b.trip_id).filter(Boolean);
      if (ids.length === 0) return [] as DbTrip[];

      const { data: trips, error: tErr } = await withTripCostCurrency((c) =>
        supabase.from("trips").select(c.withAuthor).in("id", ids),
      );
      if (tErr) throw tErr;

      // Preserve favorited-on order
      const order = new Map(ids.map((id, i) => [id, i]));
      return [...((trips ?? []) as unknown as DbTrip[])].sort(
        (a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)
      );
    },
  });
}
