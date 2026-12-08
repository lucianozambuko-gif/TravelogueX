/**
 * Domain fallback: when the user lands on a custom domain with a Supabase
 * password-recovery payload (`#access_token=...&type=recovery`) but the
 * current host is missing SPA fallback (returns 404 for `/reset-password`),
 * transparently redirect them to the Lovable-hosted equivalent so the flow
 * still works.
 *
 * Settings (configurable by admins under Diagnostics → Health monitor):
 *   - `health_monitor_origins` — first non-current origin is treated as the
 *     fallback target.
 *
 * Falls back to LOVABLE_FALLBACK_ORIGIN if no admin-configured origin matches.
 */
import { LOVABLE_FALLBACK_ORIGIN, readHealthSettingsSync } from "./healthSettings";

const REDIRECT_FLAG = "tx.domainFallback.redirected";

const hasRecoveryPayload = (): boolean => {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash || "";
  const search = window.location.search || "";
  const blob = `${hash}${search}`;
  // Success payloads: PKCE `?code=` or legacy `#access_token=...&type=recovery`
  if (/access_token=/.test(blob) && /type=recovery/.test(blob)) return true;
  if (/[?&]code=/.test(search)) return true;
  // Error payloads: Supabase redirects with `#error=...&error_code=otp_expired`
  // when the link is expired/consumed/invalid. Bounce these to the Lovable
  // host too so the user reaches the working "expired link" UI instead of
  // a 404 on the custom domain.
  if (/error_code=|[#&?]error=/.test(blob)) return true;
  return false;
};

const isResetPath = (): boolean => {
  if (typeof window === "undefined") return false;
  return window.location.pathname === "/reset-password";
};

/**
 * Probe the current origin's `/reset-password` to confirm it returns the
 * SPA shell. If we get a 404, the host is missing SPA fallback.
 */
const isCurrentOriginBroken = async (): Promise<boolean> => {
  try {
    const url = new URL("/reset-password", window.location.origin).toString();
    const res = await fetch(url, { method: "GET", cache: "no-store", credentials: "omit" });
    if (res.status === 404) return true;
    if (!res.ok) return false; // non-404 errors: don't bounce, let app handle
    const text = await res.text();
    const looksLikeApp =
      text.includes('<div id="root"') ||
      text.includes("/src/main.tsx") ||
      text.includes("TravelogueX");
    return !looksLikeApp;
  } catch {
    // Same-origin fetch shouldn't throw on success — treat as broken.
    return true;
  }
};

const stripTrailingSlash = (s: string): string => s.replace(/\/$/, "");

/**
 * True when the current origin is the Lovable-hosted fallback. In that case
 * SPA fallback is guaranteed to work, so the probe + redirect is unnecessary
 * (and would be a no-op anyway, since we'd be redirecting to ourselves).
 *
 * Also true if the request landed on the Lovable host after a 302 from the
 * custom domain — the loop guard sessionStorage flag will be set, but this
 * check short-circuits earlier and skips the network probe entirely.
 */
const isOnLovableHost = (currentOrigin: string): boolean => {
  return stripTrailingSlash(currentOrigin) === stripTrailingSlash(LOVABLE_FALLBACK_ORIGIN);
};

const pickFallbackOrigin = (currentOrigin: string): string => {
  const { origins } = readHealthSettingsSync();
  const candidate = origins.find((o) => stripTrailingSlash(o) !== stripTrailingSlash(currentOrigin));
  return candidate ?? LOVABLE_FALLBACK_ORIGIN;
};

/**
 * Run the fallback check. If conditions match, performs `location.replace`
 * to the Lovable-hosted reset page, preserving the original search/hash
 * (which carry the recovery tokens).
 */
export const enforceDomainFallback = async (): Promise<void> => {
  if (typeof window === "undefined") return;
  if (!isResetPath() || !hasRecoveryPayload()) return;

  const currentOrigin = window.location.origin;

  // Short-circuit: we're already on the Lovable host (either landed here
  // directly, or arrived via a 302 from the custom domain). SPA fallback
  // is guaranteed here, so don't probe and don't redirect.
  if (isOnLovableHost(currentOrigin)) return;

  // Prevent redirect loops if the destination also somehow 404s.
  try {
    if (sessionStorage.getItem(REDIRECT_FLAG) === "1") return;
  } catch {
    /* sessionStorage may be unavailable — proceed without loop guard */
  }

  const fallbackOrigin = pickFallbackOrigin(currentOrigin);
  if (stripTrailingSlash(fallbackOrigin) === stripTrailingSlash(currentOrigin)) {
    // Nothing to fall back to.
    return;
  }

  const broken = await isCurrentOriginBroken();
  if (!broken) return;

  try {
    sessionStorage.setItem(REDIRECT_FLAG, "1");
  } catch {
    /* ignore */
  }

  const target = `${fallbackOrigin}/reset-password${window.location.search}${window.location.hash}`;
  window.location.replace(target);
};
