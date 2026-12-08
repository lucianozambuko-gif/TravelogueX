import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface DbAiTrip {
  id: string;
  user_id: string;
  title: string;
  trip_data: any;
  form_inputs: any;
  created_at: string;
}

/** All AI-built trips belonging to the signed-in user (RLS scopes to owner). */
export function useMyAiTrips() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-ai-trips", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_trips")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as DbAiTrip[];
    },
  });
}

/** A single AI-built trip owned by the signed-in user. */
export function useMyAiTripById(id: string | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-ai-trip", id, user?.id],
    enabled: !!id && !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_trips")
        .select("*")
        .eq("id", id!)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as DbAiTrip | null;
    },
  });
}
