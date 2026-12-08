/**
 * Startup recovery-flow guard.
 *
 * Runs BEFORE React mounts (called from src/main.tsx). If a password recovery
 * flow is in progress (flag set by /reset-password) but the user is currently
 * NOT on /reset-password and the URL has no recovery indicator, we treat it as
 * an abandoned recovery and:
 *   1. Purge any Supabase auth tokens from localStorage so the app boots
 *      logged-out (preventing the recovery session from being mistaken for
 *      a normal sign-in on cold load).
 *   2. Verify the keys were actually removed (retry once if not).
 *   3. Clear the recovery flag so subsequent visits behave normally.
 *
 * If the user IS on /reset-password (or arriving with a recovery URL), we
 * leave everything in place — the page itself manages the recovery session
 * and clears it on success or unmount (see ResetPasswordPage + AuthContext).
 */

export const RECOVERY_FLAG = "password_recovery_in_progress";

/**
 * URL snapshot captured at module load time.
 *
 * The Supabase client auto-detects legacy implicit-flow recovery links
 * (`#access_token=...&type=recovery`) on init and STRIPS the hash from the
 * URL as soon as it has parsed the session. This races with React mount,
 * so by the time `ResetPasswordPage` reads `window.location.hash` it can
 * already be empty — making it look like the user landed without a
 * recovery indicator.
 *
 * We snapshot `location.search` and `location.hash` the moment this module
 * is first evaluated (which happens before any Supabase async work runs).
 * Consumers should prefer these snapshots over `window.location.*` when
 * deciding whether the user is in the middle of a recovery flow.
 */
export const INITIAL_LOCATION_SEARCH: string =
  typeof window !== "undefined" ? window.location.search : "";
export const INITIAL_LOCATION_HASH: string =
  typeof window !== "undefined" ? window.location.hash : "";
export const INITIAL_LOCATION_PATHNAME: string =
  typeof window !== "undefined" ? window.location.pathname : "";

/**
 * Allowlist of routes that are permitted to clear the recovery lockout flag.
 *
 * Only the dedicated reset-password pages may call `clearRecoveryLockout`
 * after a successful password update. Any other code path that tries to
 * clear the flag (e.g. an unrelated component, a dev page, or a
 * compromised script) will be denied — the flag stays set and the
 * `enforceRecoveryLockout` startup guard continues to suppress the session.
 *
 * Add a route here ONLY if you've audited that it owns the recovery flow
 * end-to-end (verification → password update → sign-out → redirect).
 */
export const RECOVERY_CLEAR_ALLOWLIST: ReadonlyArray<string> = [
  "/reset-password",
];

/**
 * Outcome of a guarded clear attempt.
 */
export type ClearRecoveryOutcome =
  | "cleared"
  | "denied-route"
  | "no-flag"
  | "storage-unavailable";

/**
 * Normalize a path-ish string for allowlist comparison.
 *
 * The caller may legitimately pass any of:
 *   - `/reset-password`
 *   - `/reset-password/`           (trailing slash)
 *   - `/reset-password?code=abc`   (with query)
 *   - `/reset-password#type=recovery` (with hash)
 *   - `https://traveloguex.com/reset-password?code=abc`  (full URL)
 *   - `/Reset-Password`            (case variation)
 *
 * All of these refer to the same logical route and must match the
 * allowlist. We:
 *   1. If a full URL was passed, extract just the pathname.
 *   2. Strip query (`?...`) and hash (`#...`) segments.
 *   3. Remove a single trailing slash (but keep `/` itself intact).
 *   4. Lowercase — route paths in this app are case-insensitive.
 *
 * Returns an empty string for null/undefined/non-string input so the
 * allowlist check fails closed (denied) rather than throwing.
 */
export function normalizeRoutePath(input: unknown): string {
  if (typeof input !== "string" || input.length === 0) return "";
  let path = input;
  // Full URL → pathname only. URL constructor needs a base for relative
  // inputs, so guard it.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return "";
    }
  }
  // Strip query and hash.
  const qIdx = path.indexOf("?");
  if (qIdx !== -1) path = path.slice(0, qIdx);
  const hIdx = path.indexOf("#");
  if (hIdx !== -1) path = path.slice(0, hIdx);
  // Collapse trailing slash (but keep root "/").
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path.toLowerCase();
}

const NORMALIZED_ALLOWLIST: ReadonlyArray<string> =
  RECOVERY_CLEAR_ALLOWLIST.map(normalizeRoutePath);

/**
 * Guarded clear of the recovery lockout flag.
 *
 * Refuses to clear the flag unless the call is coming from a route that
 * (after normalization) appears in `RECOVERY_CLEAR_ALLOWLIST`. The path
 * is normalized via {@link normalizeRoutePath} so query strings, hash
 * fragments, trailing slashes, and case variants don't accidentally
 * lock out a legitimate caller.
 *
 * @param currentPath - the path the caller is currently on. Defaults to
 *   `window.location.pathname` for convenience but can be passed explicitly
 *   in tests / SSR contexts. Full URLs are also accepted.
 */
export function clearRecoveryLockout(
  currentPath: string = typeof window !== "undefined"
    ? window.location.pathname
    : ""
): ClearRecoveryOutcome {
  try {
    const normalized = normalizeRoutePath(currentPath);
    if (!normalized || !NORMALIZED_ALLOWLIST.includes(normalized)) {
      if (import.meta.env?.DEV) {
        console.warn(
          "[recovery-guard] refused to clear lockout from disallowed route",
          {
            path: currentPath,
            normalized,
            allowlist: RECOVERY_CLEAR_ALLOWLIST,
          }
        );
      }
      return "denied-route";
    }
    if (sessionStorage.getItem(RECOVERY_FLAG) !== "1") {
      return "no-flag";
    }
    sessionStorage.removeItem(RECOVERY_FLAG);
    if (import.meta.env?.DEV) {
      console.info("[recovery-guard] lockout cleared", { path: currentPath });
    }
    return "cleared";
  } catch {
    return "storage-unavailable";
  }
}


/**
 * URL patterns that indicate the user has just landed from a Supabase
 * password-recovery email. ANY of these triggers the recovery lockout:
 *
 *   QUERY (`?...`)
 *   ─────────────────────────────────────────────────────────────────────
 *   - `?code=...`            — modern PKCE flow (auth code exchange)
 *   - `?token_hash=...&type=recovery` — verifyOtp link variant
 *   - `?type=recovery`       — generic recovery query marker
 *   - `?error=...` / `?error_code=...` — Supabase redirected back with an
 *                              error from a recovery attempt (expired link,
 *                              already used, etc.)
 *
 *   HASH (`#...`)
 *   ─────────────────────────────────────────────────────────────────────
 *   - `#type=recovery`       — legacy implicit-flow recovery marker
 *   - `#access_token=...`    — legacy implicit flow returned a session
 *   - `#refresh_token=...`   — same flow, refresh half
 *   - `#token_hash=...`      — legacy verifyOtp hash variant
 *   - `#error=...` / `#error_code=...` — legacy error redirect
 *
 * Anything matching the above forces the UI to stay logged-out until
 * `/reset-password` either completes (success → sign out + /login) or
 * unmounts without completion (cleanup signs out the recovery session).
 */
export interface RecoveryLockoutResult {
  /** Outcome category for diagnostics / tests. */
  outcome:
    | "no-flag"
    | "kept-active"
    | "purged"
    | "purge-failed"
    | "storage-unavailable";
  /** Number of `sb-*-auth-token` keys that were targeted for removal. */
  tokenKeysFound: number;
  /** Number of token keys that still remained after the purge attempts. */
  tokenKeysRemaining: number;
  /** Whether the recovery flag is still set after running. */
  flagStillSet: boolean;
}

const isAuthTokenKey = (key: string | null): key is string =>
  Boolean(key && key.startsWith("sb-") && key.endsWith("-auth-token"));

const collectAuthTokenKeys = (): string[] => {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (isAuthTokenKey(key)) keys.push(key);
  }
  return keys;
};

/**
 * Returns `true` if the given URL fragments look like a Supabase password
 * recovery callback. See the JSDoc on `RecoveryLockoutResult` for the full
 * list of patterns that trigger the lockout.
 *
 * Exported so tests and other guards (e.g. RecoveryRouteGuard) can reuse
 * the exact same detection logic.
 */
export function detectRecoveryIndicator(
  searchString: string,
  hashString: string
): boolean {
  const search = new URLSearchParams(searchString || "");
  const hashRaw = hashString?.startsWith("#")
    ? hashString.slice(1)
    : hashString || "";
  const hash = new URLSearchParams(hashRaw);

  // --- Query (?...) variants ---
  if (search.has("code")) return true; // PKCE auth-code exchange
  if (search.has("token_hash")) return true; // verifyOtp token_hash
  if (search.get("type") === "recovery") return true; // generic ?type=recovery
  if (search.has("error") || search.has("error_code")) return true;

  // --- Hash (#...) variants (legacy implicit flow) ---
  if (hash.get("type") === "recovery") return true;
  if (hash.has("access_token") || hash.has("refresh_token")) return true;
  if (hash.has("token_hash")) return true;
  if (hash.has("error") || hash.has("error_code")) return true;

  return false;
}

export function enforceRecoveryLockout(): RecoveryLockoutResult {
  try {
    const recoveryInProgress =
      sessionStorage.getItem(RECOVERY_FLAG) === "1";
    const path = window.location.pathname;
    const onResetRoute = path === "/reset-password";

    // Use the module-load snapshots so that, even if Supabase has already
    // stripped the recovery hash from the live URL by the time this runs,
    // we still see the original `?code=...` / `#access_token=...`.
    const hasRecoveryIndicator = detectRecoveryIndicator(
      INITIAL_LOCATION_SEARCH || window.location.search,
      INITIAL_LOCATION_HASH || window.location.hash
    );

    if (onResetRoute || hasRecoveryIndicator) {
      if (!recoveryInProgress) sessionStorage.setItem(RECOVERY_FLAG, "1");
      if (import.meta.env?.DEV) {
        console.info(
          "[recovery-guard] active — suppressing app session until /reset-password completes",
          { path, hasRecoveryIndicator }
        );
      }
      return {
        outcome: "kept-active",
        tokenKeysFound: 0,
        tokenKeysRemaining: 0,
        flagStillSet: true,
      };
    }

    if (!recoveryInProgress) {
      return {
        outcome: "no-flag",
        tokenKeysFound: 0,
        tokenKeysRemaining: 0,
        flagStillSet: false,
      };
    }

    // Abandoned recovery — purge tokens, verify, retry once if needed.
    const tokenKeys = collectAuthTokenKeys();
    tokenKeys.forEach((key) => localStorage.removeItem(key));

    let remaining = tokenKeys.filter(
      (key) => localStorage.getItem(key) !== null
    );

    if (remaining.length > 0) {
      remaining.forEach((key) => localStorage.removeItem(key));
      remaining = remaining.filter(
        (key) => localStorage.getItem(key) !== null
      );
    }

    if (remaining.length > 0) {
      console.warn(
        "[recovery-guard] failed to purge auth tokens after retry",
        { count: remaining.length }
      );
      // Keep the flag set so AuthContext continues to suppress the session.
      return {
        outcome: "purge-failed",
        tokenKeysFound: tokenKeys.length,
        tokenKeysRemaining: remaining.length,
        flagStillSet: true,
      };
    }

    sessionStorage.removeItem(RECOVERY_FLAG);

    if (import.meta.env?.DEV) {
      console.info(
        "[recovery-guard] abandoned recovery cleaned up — auth tokens purged",
        { purged: tokenKeys.length, verified: true }
      );
    }

    return {
      outcome: "purged",
      tokenKeysFound: tokenKeys.length,
      tokenKeysRemaining: 0,
      flagStillSet: false,
    };
  } catch (err) {
    if (import.meta.env?.DEV) {
      console.warn("[recovery-guard] storage unavailable", {
        name: (err as Error)?.name,
      });
    }
    return {
      outcome: "storage-unavailable",
      tokenKeysFound: 0,
      tokenKeysRemaining: 0,
      flagStillSet: false,
    };
  }
}
