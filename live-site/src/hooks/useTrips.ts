import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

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
  difficulty: number;
  transport: string[];
  itinerary: any;
  is_public: boolean;
  status: string;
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
      const { data, error } = await supabase
        .from("trips")
        .select("*, member:members!trips_member_id_fkey(id, full_name, avatar_url)")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as DbTrip[];
    },
  });
}

export function usePublicTrips() {
  return useQuery({
    queryKey: ["public-trips"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trips")
        .select("*, member:members!trips_member_id_fkey(id, full_name, avatar_url)")
        .eq("is_public", true)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as DbTrip[];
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
      difficulty: number;
      transport: string[];
      itinerary: any;
      is_public: boolean;
    }) => {
      const { data, error } = await supabase
        .from("trips")
        .insert(trip)
        .select()
        .single();
      if (error) throw error;
      return data;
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
      const { data, error } = await supabase
        .from("trips")
        .select("*, member:members!trips_member_id_fkey(id, full_name, avatar_url)")
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data as DbTrip;
    },
  });
}
