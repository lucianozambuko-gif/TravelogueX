/**
 * One date style across the site: "9 Dec 2026". The browser default gave
 * "12/9/2026" on some pages, which reads as 12 September outside the US.
 */
export function formatDay(value: string | number | Date): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
