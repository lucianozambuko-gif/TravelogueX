/**
 * Admin support queue order: open requests first, Business (priority) first
 * within each status, then oldest first. Sorting by status in the database put
 * "answered" before "open" (alphabetical), so open requests sat at the bottom.
 */
const STATUS_ORDER: Record<string, number> = { open: 0, answered: 1, closed: 2 };

export function sortSupportQueue<T extends { status: string; priority: boolean; created_at: string }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3) ||
      Number(b.priority) - Number(a.priority) ||
      a.created_at.localeCompare(b.created_at),
  );
}
