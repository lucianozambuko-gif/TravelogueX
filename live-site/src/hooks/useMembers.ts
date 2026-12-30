import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { withCompanyTypeColumns } from "@/lib/dbColumns";
import { addTripStats } from "@/lib/memberStats";

export interface DbMember {
  id: string;
  user_id: string;
  full_name: string;
  description: string | null;
  avatar_url: string | null;
  countries_visited: string[];
  cities_visited: string[];
  classifications: string[];
  /** Not readable directly: use useMemberContact(). */
  contact_email?: string | null;
  contact_phone?: string | null;
  website: string | null;
  trip_count: number | null;
  created_at: string;
  consultancy_available: boolean;
  consultancy_type: string;
  consultancy_rate: number | null;
  consultancy_currency: string;
  consultancy_description: string | null;
  status: string;
  current_country: string | null;
  languages: string[];
  profile_category: string;
  category_consent: boolean;
  category_consent_at: string | null;
  /** Tourism companies only (portals 4 and 5); missing until migration 20261229100000 runs. */
  company_type?: string | null;
  company_type_other?: string | null;
}

/** Member statuses shown in the directory, search, leaderboard and member counts. */
export const PUBLIC_MEMBER_STATUSES = ["active", "verified"];

export function usePublicMembers() {
  return useQuery({
    queryKey: ["public-members"],
    queryFn: async () => {
      const { data, error } = await withCompanyTypeColumns((cols) =>
        supabase
          .from("members")
          .select(cols)
          // Verified members are active members with a check mark, so they count too.
          .in("status", PUBLIC_MEMBER_STATUSES)
          .order("created_at", { ascending: false }),
      );
      if (error) throw error;
      return addTripStats(data as unknown as DbMember[]);
    },
  });
}

export function useMemberById(id: string | undefined) {
  return useQuery({
    queryKey: ["member", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await withCompanyTypeColumns((cols) =>
        supabase.from("members").select(cols).eq("id", id!).single(),
      );
      if (error) throw error;
      const [withStats] = await addTripStats([data as unknown as DbMember]);
      return withStats;
    },
  });
}
