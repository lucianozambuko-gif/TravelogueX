/**
 * Lightweight CSV export utility.
 * - escapeCell wraps values containing commas, quotes or newlines.
 * - toCSV builds the file body from headers + row dicts.
 * - downloadCSV triggers a browser download.
 * - filterByDateRange filters any object array on a date field (ISO string).
 */

export type CsvRow = Record<string, string | number | null | undefined>;

const escapeCell = (val: unknown): string => {
  if (val === null || val === undefined) return "";
  const s = String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

export function toCSV(headers: string[], rows: CsvRow[]): string {
  const head = headers.map(escapeCell).join(",");
  const body = rows
    .map((r) => headers.map((h) => escapeCell(r[h])).join(","))
    .join("\r\n");
  return `${head}\r\n${body}`;
}

export function downloadCSV(filename: string, csv: string) {
  // Prefix BOM so Excel opens UTF-8 correctly.
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Inclusive date range filter; from/to are YYYY-MM-DD strings (or empty). */
export function filterByDateRange<T extends Record<string, any>>(
  rows: T[],
  field: keyof T,
  from: string,
  to: string,
): T[] {
  if (!from && !to) return rows;
  const fromMs = from ? new Date(from + "T00:00:00").getTime() : -Infinity;
  const toMs = to ? new Date(to + "T23:59:59").getTime() : Infinity;
  return rows.filter((r) => {
    const t = new Date(r[field] as string).getTime();
    return t >= fromMs && t <= toMs;
  });
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
