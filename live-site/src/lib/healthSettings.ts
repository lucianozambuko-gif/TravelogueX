/**
 * Centralised storage for the "Health monitor" admin settings.
 *
 * Two values are persisted in the `payment_settings` table (reused as a
 * generic key/value store so we don't need a new migration):
 *
 *   - `health_monitor_origins` — JSON array of origin URLs to probe
 *   - `health_monitor_routes`  — JSON array of route paths to probe
 *
 * Defaults are returned when nothing has been saved yet. Reads also cache
 * the result in `localStorage` so unauthenticated code paths (e.g. the
 * pre-mount domain fallback in `main.tsx`) can synchronously access the
 * most recently fetched values without waiting on a network round-trip.
 *
 * NOTE: `payment_settings` SELECT is admin-only via RLS. Non-admin code
 * must rely on the cached/default values rather than the live row.
 */
import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "./siteUrl";

export const ORIGINS_KEY = "health_monitor_origins";
export const ROUTES_KEY = "health_monitor_routes";
const CACHE_KEY = "tx.healthSettings.v1";

/**
 * Built-in defaults. Used until an admin saves explicit values. The site's own
 * address comes first: it is the one the browser can always probe (another
 * domain is blocked by CORS and reads as "inconclusive").
 */
export const DEFAULT_ORIGINS: string[] = Array.from(
  new Set([SITE_URL, "https://traveloguex.com"].map((o) => o.replace(/\/+$/, ""))),
);

export const DEFAULT_ROUTES: string[] = [
  "/",
  "/login",
  "/register",
  "/dashboard",
  "/reset-password",
  "/about",
  "/search",
  "/leaderboard",
];

/** Fallback origin used by the recovery redirect: the site's own address. */
export const FALLBACK_ORIGIN = SITE_URL;

export interface HealthSettings {
  origins: string[];
  routes: string[];
}

const sanitizeOrigin = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    try {
      return new URL(`https://${trimmed}`).origin;
    } catch {
      return null;
    }
  }
};

const sanitizeRoute = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Strip query/hash — only the path portion is meaningful for SPA fallback.
  const pathOnly = trimmed.split("?")[0].split("#")[0];
  if (!pathOnly) return null;
  return pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`;
};

export const normalizeOrigins = (input: unknown): string[] => {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const v of input) {
    if (typeof v !== "string") continue;
    const o = sanitizeOrigin(v);
    if (o) seen.add(o);
  }
  return Array.from(seen);
};

export const normalizeRoutes = (input: unknown): string[] => {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  for (const v of input) {
    if (typeof v !== "string") continue;
    const r = sanitizeRoute(v);
    if (r) seen.add(r);
  }
  return Array.from(seen);
};

const parseJsonArray = (value: string | null | undefined): string[] => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
};

const writeCache = (settings: HealthSettings): void => {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(settings));
  } catch {
    /* quota errors – ignore */
  }
};

/**
 * Synchronously read the most recently fetched settings from localStorage,
 * falling back to defaults. Safe to call before React mounts.
 */
export const readHealthSettingsSync = (): HealthSettings => {
  if (typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<HealthSettings>;
        const origins = normalizeOrigins(parsed.origins);
        const routes = normalizeRoutes(parsed.routes);
        return {
          origins: origins.length ? origins : DEFAULT_ORIGINS,
          routes: routes.length ? routes : DEFAULT_ROUTES,
        };
      }
    } catch {
      /* fall through to defaults */
    }
  }
  return { origins: [...DEFAULT_ORIGINS], routes: [...DEFAULT_ROUTES] };
};

/**
 * Fetch settings from the database. Falls back to defaults on error or
 * when the rows haven't been created yet. Only admins can read these
 * rows — non-admin callers will get the default values.
 */
export const loadHealthSettings = async (): Promise<HealthSettings> => {
  try {
    const { data, error } = await supabase
      .from("payment_settings")
      .select("setting_key, setting_value")
      .in("setting_key", [ORIGINS_KEY, ROUTES_KEY]);

    if (error || !data) {
      return readHealthSettingsSync();
    }

    const map = new Map<string, string>();
    for (const row of data) map.set(row.setting_key, row.setting_value);

    const origins = normalizeOrigins(parseJsonArray(map.get(ORIGINS_KEY)));
    const routes = normalizeRoutes(parseJsonArray(map.get(ROUTES_KEY)));

    const settings: HealthSettings = {
      origins: origins.length ? origins : DEFAULT_ORIGINS,
      routes: routes.length ? routes : DEFAULT_ROUTES,
    };
    writeCache(settings);
    return settings;
  } catch {
    return readHealthSettingsSync();
  }
};

/**
 * Persist updated settings (admin-only via RLS). Returns true on success.
 * The cached copy is updated immediately so dependent UI reflects the change.
 */
export const saveHealthSettings = async (
  settings: HealthSettings,
  updatedBy?: string | null,
): Promise<boolean> => {
  const origins = normalizeOrigins(settings.origins);
  const routes = normalizeRoutes(settings.routes);

  const rows = [
    {
      setting_key: ORIGINS_KEY,
      setting_value: JSON.stringify(origins),
      updated_by: updatedBy ?? null,
      updated_at: new Date().toISOString(),
    },
    {
      setting_key: ROUTES_KEY,
      setting_value: JSON.stringify(routes),
      updated_by: updatedBy ?? null,
      updated_at: new Date().toISOString(),
    },
  ];

  const { error } = await supabase
    .from("payment_settings")
    .upsert(rows, { onConflict: "setting_key" });

  if (error) return false;

  writeCache({ origins, routes });
  return true;
};
