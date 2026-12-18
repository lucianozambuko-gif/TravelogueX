import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { withTripCostCurrency, isMissingCostCurrency, TRIP_COLUMNS, TRIP_COLUMNS_WITH_CURRENCY } from "@/lib/dbColumns";
import { normaliseCostCurrency } from "@/lib/tripCost";

export interface DbTrip {
  id: string;
  user_id: string;
  member_id: string | null;
  title: string;
  description: string | null;
  countries: string[];
  locations: string[];
  classifications: string[];
  start_date: string | null;
  end_date: string | null;
  total_days: number;
  total_cost: number;
  /** Currency total_cost was entered in (ISO 4217). Missing on older databases: treat as USD. */
  cost_currency?: string | null;
  difficulty: number;
  transport: string[];
  /** Not readable directly: load it with useTripItinerary(). */
  itinerary?: any;
  is_public: boolean;
  status: string;
  is_organised?: boolean;
  organised_info?: string | null;
  created_at: string;
  updated_at: string;
  // joined
  member?: { id: string; full_name: string; avatar_url: string | null };
}

export function useMyTrips() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-trips", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await withTripCostCurrency((c) =>
        supabase
          .from("trips")
          .select(c.withAuthor)
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false }),
      );
      if (error) throw error;
      return data as unknown as DbTrip[];
    },
  });
}

export function usePublicTrips() {
  return useQuery({
    queryKey: ["public-trips"],
    queryFn: async () => {
      const { data, error } = await withTripCostCurrency((c) =>
        supabase
          .from("trips")
          .select(c.withAuthor)
          .eq("is_public", true)
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(50),
      );
      if (error) throw error;
      return data as unknown as DbTrip[];
    },
  });
}

export function useCreateTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (trip: {
      user_id: string;
      member_id: string;
      title: string;
      description?: string;
      countries: string[];
      locations: string[];
      classifications: string[];
      start_date?: string;
      end_date?: string;
      total_days: number;
      total_cost: number;
      cost_currency?: string;
      difficulty: number;
      transport: string[];
      itinerary: any;
      is_public: boolean;
      is_organised?: boolean;
      organised_info?: string | null;
    }) => {
      const row = { ...trip, cost_currency: normaliseCostCurrency(trip.cost_currency) };
      let { data, error }: { data: any; error: any } = await supabase
        .from("trips")
        .insert(row)
        .select(TRIP_COLUMNS_WITH_CURRENCY)
        .single();
      if (isMissingCostCurrency(error)) {
        // Database without the cost_currency column yet: only USD costs can be
        // saved without changing what the cost means.
        if (row.cost_currency !== "USD") {
          throw new Error("Trip costs in other currencies need the latest site update. Choose USD for now, or try again later.");
        }
        const { cost_currency: _omit, ...legacy } = row;
        ({ data, error } = await supabase.from("trips").insert(legacy).select(TRIP_COLUMNS).single());
      }
      if (error) throw error;
      return data as unknown as DbTrip;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-trips"] });
      qc.invalidateQueries({ queryKey: ["public-trips"] });
      toast({ title: "Trip published successfully!" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to save trip", description: err.message, variant: "destructive" });
    },
  });
}

export function useDeleteTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tripId: string) => {
      const { error } = await supabase.from("trips").delete().eq("id", tripId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-trips"] });
      qc.invalidateQueries({ queryKey: ["public-trips"] });
      toast({ title: "Trip deleted" });
    },
  });
}

export function useTripById(id: string | undefined) {
  return useQuery({
    queryKey: ["trip", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await withTripCostCurrency((c) =>
        supabase
          .from("trips")
          .select(c.withAuthor)
          .eq("id", id!)
          .single(),
      );
      if (error) throw error;
      return data as unknown as DbTrip;
    },
  });
}
