import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useSessionUser() {
  return useQuery({
    queryKey: ["session-user"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);
      return {
        id: data.user.id,
        email: data.user.email ?? "",
        isAdmin: (roles ?? []).some((r) => r.role === "admin"),
      };
    },
  });
}

export function useMyAdvertiser(userId: string | undefined) {
  return useQuery({
    queryKey: ["my-advertiser", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("advertisers")
        .select("*")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export function usePackages() {
  return useQuery({
    queryKey: ["ad-packages-and-placements"],
    queryFn: async () => {
      const [p, pl] = await Promise.all([
        supabase.from("ad_packages").select("*").order("sort"),
        supabase.from("ad_placements").select("*").order("sort"),
      ]);
      if (p.error) throw p.error;
      if (pl.error) throw pl.error;
      return { packages: p.data, placements: pl.data };
    },
  });
}
