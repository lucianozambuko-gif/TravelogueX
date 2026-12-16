import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

/** Whether the signed-in user has the admin role. Shares its cache with the site header. */
export function useIsAdmin() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["header-admin", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user!.id)
        .eq("role", "admin")
        .maybeSingle();
      return !!data;
    },
    enabled: !!user?.id,
    staleTime: 120_000,
  });
  return !!data;
}
