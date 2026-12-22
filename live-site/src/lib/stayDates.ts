/** Date helpers for the step-by-step stays search. Dates are yyyy-mm-dd strings. */

/** Adds days to a yyyy-mm-dd date, in UTC so time zones never shift the day. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole nights between two yyyy-mm-dd dates, or 0 when either is missing. */
export function nightsBetween(checkin: string, checkout: string): number {
  const a = Date.parse(`${checkin}T12:00:00Z`);
  const b = Date.parse(`${checkout}T12:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}
