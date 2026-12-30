/**
 * Leaderboard ranking. Trips rank by members' star ratings, then by how many
 * ratings they have, then newest first. Authors rank by trips shared, then by
 * their average rating. Authors with no public trips aren't listed, and only
 * entries with a rating get a trophy.
 */

export interface RatingSummary {
  avg: number;
  count: number;
}

export function summariseRatings<K extends string>(
  rows: { key: K | null | undefined; rating: number | null | undefined }[],
): Map<K, RatingSummary> {
  const sums = new Map<K, { total: number; count: number }>();
  for (const r of rows) {
    const k = r.key;
    const v = Number(r.rating);
    if (!k || !Number.isFinite(v) || v <= 0) continue;
    const cur = sums.get(k) ?? { total: 0, count: 0 };
    cur.total += v;
    cur.count += 1;
    sums.set(k, cur);
  }
  const out = new Map<K, RatingSummary>();
  sums.forEach((v, k) => out.set(k, { avg: v.total / v.count, count: v.count }));
  return out;
}

export function rankTrips<T extends { id: string; createdAt?: string }>(
  trips: T[],
  ratings: Map<string, RatingSummary>,
): (T & { rating?: RatingSummary })[] {
  return trips
    .map((t) => ({ ...t, rating: ratings.get(t.id) }))
    .sort((a, b) => {
      const ra = a.rating?.avg ?? 0;
      const rb = b.rating?.avg ?? 0;
      if (rb !== ra) return rb - ra;
      const ca = a.rating?.count ?? 0;
      const cb = b.rating?.count ?? 0;
      if (cb !== ca) return cb - ca;
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });
}

export function rankAuthors<M extends { id: string }>(
  members: M[],
  publicTripCounts: Map<string, number>,
  ratings: Map<string, RatingSummary>,
): (M & { publicTrips: number; rating?: RatingSummary })[] {
  return members
    .map((m) => ({ ...m, publicTrips: publicTripCounts.get(m.id) ?? 0, rating: ratings.get(m.id) }))
    .filter((m) => m.publicTrips > 0)
    .sort((a, b) => {
      if (b.publicTrips !== a.publicTrips) return b.publicTrips - a.publicTrips;
      const ra = a.rating?.avg ?? 0;
      const rb = b.rating?.avg ?? 0;
      if (rb !== ra) return rb - ra;
      return (b.rating?.count ?? 0) - (a.rating?.count ?? 0);
    });
}

/** A trophy only for a top-3 place that has at least one rating. */
export function earnsTrophy(rank: number, rating?: RatingSummary): boolean {
  return rank <= 3 && !!rating && rating.count > 0;
}
