import { createContext, useCallback, useContext } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { AffiliatePartner } from "@/lib/affiliates";
import { partnerHref } from "@/lib/creatorProgram";

/**
 * The AI trip a page's booking buttons belong to, so a booking made from that trip's plan
 * shows up linked to the trip in My bookings.
 */
export const BookingTripContext = createContext<string | null>(null);

/** Builds booking links for the current visitor (tracked through /go when signed in). */
export function usePartnerHref() {
  const { user } = useAuth();
  const aiTripId = useContext(BookingTripContext);
  return useCallback(
    (partner: AffiliatePartner) => partnerHref(partner, undefined, { signedIn: !!user, aiTripId }),
    [user, aiTripId],
  );
}
