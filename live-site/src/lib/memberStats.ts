import { supabase } from "@/integrations/supabase/client";

/**
 * members.trip_count and members.countries_visited are never updated when a
 * member publishes a trip, so profiles said "0 trips" next to a documented
 * trip. These helpers fill both in from the member's published public trips:
 * the trip count becomes the real count and the trip countries are added to
 * the countries the member listed themselves.
 */
type MemberLike = { id: string; trip_count?: number | null; countries_visited?: string[] | null };
type TripRow = { member_id: string | null; countries: string[] | null };

export interface TripStats { count: number; countries: string[] }

export function tripStatsByMember(rows: TripRow[]): Map<string, TripStats> {
  const byMember = new Map<string, { count: number; countries: Set<string> }>();
  for (const row of rows) {
    if (!row.member_id) continue;
    const entry = byMember.get(row.member_id) ?? { count: 0, countries: new Set<string>() };
    entry.count += 1;
    (row.countries ?? []).forEach((c) => c && entry.countries.add(c));
    byMember.set(row.member_id, entry);
  }
  const out = new Map<string, TripStats>();
  byMember.forEach((v, k) => out.set(k, { count: v.count, countries: [...v.countries] }));
  return out;
}

export function withTripStats<T extends MemberLike>(member: T, stats: TripStats | undefined): T {
  const listed = member.countries_visited ?? [];
  const tripCountries = stats?.countries ?? [];
  const countries = [...listed, ...tripCountries.filter((c) => !listed.includes(c))];
  return {
    ...member,
    trip_count: Math.max(member.trip_count ?? 0, stats?.count ?? 0),
    countries_visited: countries,
  };
}

/** Published public trips for the given members (or everyone when ids is omitted). */
export async function fetchTripStats(ids?: string[]): Promise<Map<string, TripStats>> {
  try {
    return await readTripStats(ids);
  } catch {
    // Stats are a nice-to-have: if the read fails, show the stored values.
    return new Map();
  }
}

async function readTripStats(ids?: string[]): Promise<Map<string, TripStats>> {
  let query = supabase
    .from("trips")
    .select("member_id, countries")
    .eq("is_public", true)
    .eq("status", "published");
  if (ids) {
    if (ids.length === 0) return new Map();
    query = query.in("member_id", ids);
  }
  const { data, error } = await query;
  if (error || !data) return new Map();
  return tripStatsByMember(data as unknown as TripRow[]);
}

export async function addTripStats<T extends MemberLike>(members: T[]): Promise<T[]> {
  const stats = await fetchTripStats(members.map((m) => m.id));
  return members.map((m) => withTripStats(m, stats.get(m.id)));
}
