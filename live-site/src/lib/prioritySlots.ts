/** Most countries and trip types one priority slot can cover (the database checks the same). */
export const SLOT_LIMIT = 6;

export function toggleIn(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/** Why a slot can't be saved yet, or null when it can. */
export function slotDraftError(countries: string[], types: string[]): string | null {
  if (countries.length + types.length === 0) return "Pick at least one country or trip type.";
  if (countries.length > SLOT_LIMIT || types.length > SLOT_LIMIT) return `Pick up to ${SLOT_LIMIT} countries and ${SLOT_LIMIT} trip types.`;
  return null;
}
