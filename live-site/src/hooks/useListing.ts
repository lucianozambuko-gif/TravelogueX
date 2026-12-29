// One listing (for its own page) and the dates it's full.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { listingColumns } from "@/lib/dbColumns";
import { toListing, type CBTListing, type ListingRow } from "@/hooks/useCbtListings";
import { exampleListing, isExampleId } from "@/lib/exampleListings";
import type { BusyRange } from "@/lib/listingEnquiries";

/** A live listing, or the signed-in owner's own listing in any state. Null when not found. */
export function useListing(id?: string) {
  const { user } = useAuth();
  const signedIn = !!user;
  return useQuery({
    queryKey: ["listing", id ?? null, signedIn],
    enabled: !!id,
    queryFn: async (): Promise<(CBTListing & { status: string }) | null> => {
      if (isExampleId(id)) {
        const example = exampleListing(id);
        return example ? { ...example, status: "published" } : null;
      }
      const { data, error } = await (supabase.from("cbt_listings") as any).select(listingColumns(signedIn)).eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return { ...toListing(data as ListingRow), status: (data as { status: string }).status };
    },
  });
}

/** The dates a listing is full, from today on. */
export function useListingBusyDates(id?: string | null) {
  return useQuery({
    queryKey: ["listing-busy", id ?? null],
    enabled: !!id,
    queryFn: async (): Promise<BusyRange[]> => {
      const { data, error } = await (supabase.rpc as any)("get_listing_busy_dates", { _listing: id });
      if (error) throw error;
      return (data ?? []) as BusyRange[];
    },
  });
}
