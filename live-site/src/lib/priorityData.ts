import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** One live priority listing slot: the member's trips go first for these countries and trip types. */
export interface PrioritySlot {
  member_id: string;
  countries: string[];
  classifications: string[];
}

/** Live slots from the database (paid, included with a plan, or added by an admin). */
export function usePrioritySlots() {
  return useQuery({
    queryKey: ["priority-slots"],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("active_priority_slots");
      if (error) return [] as PrioritySlot[];
      return (data ?? []) as PrioritySlot[];
    },
  });
}

/**
 * Does this trip get priority placement for the current search? The trip's
 * author needs a live slot that covers one of the trip's countries or trip
 * types, and, when the search is filtered, the slot must match the filter.
 */
export function isTripPriority(
  slots: PrioritySlot[] | undefined,
  tripMemberId: string,
  tripCountries: string[],
  tripClassifications: string[],
  filterCountry?: string,
  filterClassification?: string,
): boolean {
  return (slots ?? []).some((sub) => {
    if (sub.member_id !== tripMemberId) return false;

    const countryMatch = !filterCountry || filterCountry === "all" || sub.countries.includes(filterCountry);
    const classMatch =
      !filterClassification || filterClassification === "all" || sub.classifications.includes(filterClassification);

    const tripMatchesSubCountry = tripCountries.some((c) => sub.countries.includes(c));
    const tripMatchesSubClass = tripClassifications.some((c) => sub.classifications.includes(c));

    return (tripMatchesSubCountry || tripMatchesSubClass) && (countryMatch || classMatch);
  });
}
