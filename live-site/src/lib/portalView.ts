import { PORTALS } from "@/lib/portals";

/**
 * Admins can look at the dashboard as any of the four portals. This only
 * changes what the admin's own dashboard shows; it changes nothing in the
 * database, and the server still checks the admin role for every action.
 */
const KEY = "tx-admin-portal-view";

export const PORTAL_IDS = PORTALS.map((p) => p.id as string);

export function isPortalId(v: unknown): v is string {
  return typeof v === "string" && PORTAL_IDS.includes(v);
}

export function readAdminPortalView(storage: Pick<Storage, "getItem"> | undefined = globalThis.localStorage): string | null {
  try {
    const v = storage?.getItem(KEY);
    return isPortalId(v) ? v : null;
  } catch {
    return null;
  }
}

export function saveAdminPortalView(
  portal: string | null,
  storage: Pick<Storage, "setItem" | "removeItem"> | undefined = globalThis.localStorage,
) {
  try {
    if (portal && isPortalId(portal)) storage?.setItem(KEY, portal);
    else storage?.removeItem(KEY);
  } catch {
    /* storage blocked: the choice just won't be remembered */
  }
}

/** The portal a dashboard should show: an admin's chosen view, else the member's own. */
export function effectivePortal(ownCategory: string | null | undefined, isAdmin: boolean, adminView: string | null): string {
  if (isAdmin && isPortalId(adminView)) return adminView;
  return ownCategory || "traveler";
}
