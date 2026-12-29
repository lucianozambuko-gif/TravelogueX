import { DbTrip } from "@/hooks/useTrips";
import { DbMember } from "@/hooks/useMembers";
import type { DisplayTrip } from "@/components/TripCard";
import type { DisplayMember } from "@/components/MemberCard";

export function dbTripToDisplay(trip: DbTrip): DisplayTrip {
  return {
    id: trip.id,
    title: trip.title,
    memberId: trip.member_id ?? "",
    memberName: trip.member?.full_name ?? "Unknown",
    countries: trip.countries ?? [],
    locations: trip.locations ?? [],
    totalDays: trip.total_days ?? 0,
    totalCost: trip.total_cost ?? 0,
    costCurrency: trip.cost_currency ?? "USD",
    classifications: trip.classifications ?? [],
    source: "user",
    isOrganised: !!trip.is_organised,
  };
}

export function dbMemberToDisplay(member: DbMember): DisplayMember {
  return {
    id: member.id,
    fullName: member.full_name,
    description: member.description ?? "",
    countriesVisited: member.countries_visited ?? [],
    citiesVisited: member.cities_visited ?? [],
    classifications: member.classifications ?? [],
    tripCount: member.trip_count ?? 0,
    consultancyAvailable: member.consultancy_available,
    consultancyType: member.consultancy_type,
    consultancyRate: member.consultancy_rate,
    consultancyCurrency: member.consultancy_currency,
    avatarUrl: member.avatar_url,
    profileCategory: member.profile_category ?? "traveler",
    currentCountry: member.current_country ?? null,
    languages: member.languages ?? [],
    companyType: member.company_type ?? null,
    companyTypeOther: member.company_type_other ?? null,
  };
}
