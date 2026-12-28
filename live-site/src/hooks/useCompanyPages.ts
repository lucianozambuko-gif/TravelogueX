// Company pages: the public page, links from directory cards, and the owner's own page.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { listingColumns } from "@/lib/dbColumns";
import { toListing, type CBTListing, type ListingRow } from "@/hooks/useCbtListings";
import { exampleHostPage, exampleListingsByHost, isExampleId } from "@/lib/exampleListings";
import type { CompanyPageRow } from "@/lib/companyPages";

export type PublicCompanyPage = Omit<CompanyPageRow, "is_public" | "admin_hidden" | "admin_note"> & {
  is_public: boolean;
  admin_hidden: boolean;
  admin_note: string;
  /** Whether the public can see it right now. Owners and admins see it either way. */
  is_visible: boolean;
  live_listings: number;
  viewer_is_owner: boolean;
};

export type CompanyLink = { slug: string; name: string };

/** One company page by its address, or null when it doesn't exist or isn't public. */
export function useCompanyPage(slug?: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["company-page", slug ?? null, user?.id ?? null],
    enabled: !!slug,
    queryFn: async () => {
      const example = exampleHostPage(slug);
      if (example) return example;
      const { data, error } = await (supabase.rpc as any)("get_company_page", { _slug: slug });
      if (error) throw error;
      const rows = (data ?? []) as PublicCompanyPage[];
      return rows[0] ?? null;
    },
  });
}

/** A company's approved listings, newest first. */
export function useCompanyListings(ownerId?: string | null) {
  const { user } = useAuth();
  const signedIn = !!user;
  return useQuery({
    queryKey: ["company-page-listings", ownerId ?? null, signedIn],
    enabled: !!ownerId,
    queryFn: async (): Promise<CBTListing[]> => {
      if (isExampleId(ownerId)) return exampleListingsByHost(ownerId!);
      const { data, error } = await (supabase.from("cbt_listings") as any)
        .select(listingColumns(signedIn))
        .eq("owner_id", ownerId)
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return ((data ?? []) as ListingRow[]).map(toListing);
    },
  });
}

/** Public company pages keyed by owner, so directory cards can say who runs a listing. */
export function useCompanyPageLinks() {
  return useQuery({
    queryKey: ["company-page-links"],
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<Record<string, CompanyLink>> => {
      const { data, error } = await (supabase.rpc as any)("get_company_page_links");
      if (error) throw error;
      const out: Record<string, CompanyLink> = {};
      for (const r of (data ?? []) as { owner_id: string; slug: string; name: string }[]) {
        out[r.owner_id] = { slug: r.slug, name: r.name };
      }
      return out;
    },
  });
}

/** The signed-in member's own company page, or null if they haven't made one. */
export function useMyCompanyPage() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-company-page", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase.from("company_pages") as any)
        .select("*")
        .eq("owner_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as CompanyPageRow | null;
    },
  });
}
