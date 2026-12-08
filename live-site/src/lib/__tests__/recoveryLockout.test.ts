import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearRecoveryLockout,
  detectRecoveryIndicator,
  enforceRecoveryLockout,
  normalizeRoutePath,
  RECOVERY_CLEAR_ALLOWLIST,
  RECOVERY_FLAG,
} from "@/lib/recoveryLockout";

/**
 * Simulates a Supabase-issued auth token entry in localStorage.
 * The shape mirrors what supabase-js writes after a successful session
 * exchange (we only need a non-null value — the lockout guard does not
 * inspect the contents).
 */
const seedAuthToken = (
  projectRef = "wyubtxgjelhqtbqbbhgb",
  payload: Record<string, unknown> = {
    access_token: "fake-jwt",
    refresh_token: "fake-refresh",
    expires_at: Date.now() / 1000 + 3600,
  }
) => {
  const key = `sb-${projectRef}-auth-token`;
  localStorage.setItem(key, JSON.stringify(payload));
  return key;
};

const setLocation = (pathname: string, search = "", hash = "") => {
  // jsdom allows direct mutation of window.location parts.
  window.history.replaceState({}, "", `${pathname}${search}${hash}`);
};

describe("enforceRecoveryLockout — cold-start abandoned recovery", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setLocation("/");
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    setLocation("/");
  });

  it("purges sb-*-auth-token keys when the recovery flag is set and the user is NOT on /reset-password", () => {
    // Arrange: simulate a previous tab that started a recovery (flag set)
    // and Supabase wrote a session token into localStorage before the user
    // closed the tab without completing the password update.
    const tokenKey = seedAuthToken();
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    setLocation("/dashboard");

    // Sanity check the seed worked.
    expect(localStorage.getItem(tokenKey)).not.toBeNull();
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");

    // Act
    const result = enforceRecoveryLockout();

    // Assert: the abandoned-recovery branch ran, tokens were purged,
    // verification confirmed they're gone, and the flag was cleared.
    expect(result.outcome).toBe("purged");
    expect(result.tokenKeysFound).toBe(1);
    expect(result.tokenKeysRemaining).toBe(0);
    expect(result.flagStillSet).toBe(false);
    expect(localStorage.getItem(tokenKey)).toBeNull();
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
  });

  it("purges multiple sb-*-auth-token keys (different project refs)", () => {
    const k1 = seedAuthToken("project-aaa");
    const k2 = seedAuthToken("project-bbb");
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    setLocation("/");

    const result = enforceRecoveryLockout();

    expect(result.outcome).toBe("purged");
    expect(result.tokenKeysFound).toBe(2);
    expect(localStorage.getItem(k1)).toBeNull();
    expect(localStorage.getItem(k2)).toBeNull();
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
  });

  it("does NOT touch unrelated localStorage keys", () => {
    seedAuthToken();
    localStorage.setItem("theme", "dark");
    localStorage.setItem("favoriteTrips", JSON.stringify(["abc"]));
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    setLocation("/");

    enforceRecoveryLockout();

    expect(localStorage.getItem("theme")).toBe("dark");
    expect(localStorage.getItem("favoriteTrips")).toBe(
      JSON.stringify(["abc"])
    );
  });

  it("keeps the lockout active when the user IS on /reset-password", () => {
    const tokenKey = seedAuthToken();
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    setLocation("/reset-password");

    const result = enforceRecoveryLockout();

    // Tokens are NOT purged — the page itself owns the recovery session and
    // will sign out on unmount or after a successful update.
    expect(result.outcome).toBe("kept-active");
    expect(localStorage.getItem(tokenKey)).not.toBeNull();
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    expect(result.flagStillSet).toBe(true);
  });

  it("sets the flag and keeps lockout active when arriving with a PKCE ?code= recovery URL", () => {
    seedAuthToken();
    // Note: no flag yet — the user is hitting the link cold from email.
    setLocation("/reset-password", "?code=abcdef123");

    const result = enforceRecoveryLockout();

    expect(result.outcome).toBe("kept-active");
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
  });

  it("sets the flag and keeps lockout active for legacy #type=recovery URLs", () => {
    setLocation("/reset-password", "", "#type=recovery&access_token=xyz");

    const result = enforceRecoveryLockout();

    expect(result.outcome).toBe("kept-active");
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
  });

  it("returns 'no-flag' and is a no-op when there's no recovery in progress", () => {
    seedAuthToken();
    setLocation("/dashboard");

    const result = enforceRecoveryLockout();

    expect(result.outcome).toBe("no-flag");
    // Tokens belong to a normal signed-in user — must not be touched.
    expect(localStorage.length).toBeGreaterThan(0);
  });

  it("retries once and surfaces a warning if a token key cannot be removed", () => {
    const tokenKey = seedAuthToken();
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    setLocation("/");

    // Stub removeItem to fail silently for the auth-token key (simulates a
    // misbehaving storage backend). After the retry it still won't be gone.
    const originalRemove = localStorage.removeItem.bind(localStorage);
    const removeSpy = vi
      .spyOn(Storage.prototype, "removeItem")
      .mockImplementation(function (this: Storage, key: string) {
        if (key === tokenKey && this === localStorage) {
          // Pretend to remove but don't actually do it.
          return;
        }
        return originalRemove(key);
      });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = enforceRecoveryLockout();

    expect(result.outcome).toBe("purge-failed");
    expect(result.tokenKeysRemaining).toBe(1);
    // Flag is intentionally kept set so AuthContext continues to suppress
    // the session even though purge failed.
    expect(result.flagStillSet).toBe(true);
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    expect(warnSpy).toHaveBeenCalledWith(
      "[recovery-guard] failed to purge auth tokens after retry",
      expect.objectContaining({ count: 1 })
    );

    removeSpy.mockRestore();
    warnSpy.mockRestore();
    // Real cleanup so afterEach can clear.
    originalRemove(tokenKey);
  });
});

describe("detectRecoveryIndicator — Supabase URL pattern coverage", () => {
  const POSITIVE: Array<[string, string, string]> = [
    ["PKCE ?code=", "?code=abc123", ""],
    ["?token_hash=...&type=recovery", "?token_hash=xyz&type=recovery", ""],
    ["bare ?type=recovery", "?type=recovery", ""],
    ["query ?error=access_denied", "?error=access_denied", ""],
    ["query ?error_code=otp_expired", "?error_code=otp_expired", ""],
    ["legacy #type=recovery", "", "#type=recovery"],
    [
      "legacy #access_token=...",
      "",
      "#access_token=jwt&expires_in=3600&type=recovery",
    ],
    ["legacy #refresh_token=...", "", "#refresh_token=rrr"],
    ["legacy #token_hash=...", "", "#token_hash=abc"],
    ["legacy #error=access_denied", "", "#error=access_denied"],
    ["legacy #error_code=otp_expired", "", "#error_code=otp_expired"],
  ];

  it.each(POSITIVE)("detects %s as a recovery URL", (_label, search, hash) => {
    expect(detectRecoveryIndicator(search, hash)).toBe(true);
  });

  const NEGATIVE: Array<[string, string, string]> = [
    ["empty URL", "", ""],
    ["unrelated query ?utm_source=...", "?utm_source=email", ""],
    ["unrelated hash #section", "", "#section"],
    ["search filter params", "?country=ZA&class=adventure", ""],
  ];

  it.each(NEGATIVE)(
    "does NOT treat %s as a recovery URL",
    (_label, search, hash) => {
      expect(detectRecoveryIndicator(search, hash)).toBe(false);
    }
  );

  it("works with hash strings whether or not they include the leading '#'", () => {
    expect(detectRecoveryIndicator("", "type=recovery")).toBe(true);
    expect(detectRecoveryIndicator("", "#type=recovery")).toBe(true);
  });
});

describe("clearRecoveryLockout — allowlisted-route guard", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it("includes /reset-password in the allowlist", () => {
    expect(RECOVERY_CLEAR_ALLOWLIST).toContain("/reset-password");
  });

  it("clears the flag when called from /reset-password", () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const outcome = clearRecoveryLockout("/reset-password");
    expect(outcome).toBe("cleared");
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
  });

  it("returns 'no-flag' when the flag is not set, even from an allowlisted route", () => {
    const outcome = clearRecoveryLockout("/reset-password");
    expect(outcome).toBe("no-flag");
  });

  it.each([
    "/",
    "/dashboard",
    "/login",
    "/admin",
    "/dev/reset-test",
    "/reset-password/extra",
    "/reset-passwords", // similar but distinct route
  ])("REFUSES to clear the flag from disallowed route %s", (path) => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const outcome = clearRecoveryLockout(path);

    expect(outcome).toBe("denied-route");
    // Flag MUST still be set so the lockout stays active.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    warnSpy.mockRestore();
  });

  it("returns 'storage-unavailable' when sessionStorage throws", () => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const getSpy = vi
      .spyOn(Storage.prototype, "getItem")
      .mockImplementation(() => {
        throw new Error("storage disabled");
      });

    const outcome = clearRecoveryLockout("/reset-password");

    expect(outcome).toBe("storage-unavailable");
    getSpy.mockRestore();
  });

  it("flag remains set after a simulated password update if clear is attempted from a non-allowlisted route", () => {
    // Arrange: recovery flow is in progress (flag set, recovery session
    // token in localStorage as if Supabase had exchanged the PKCE code).
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const tokenKey = "sb-wyubtxgjelhqtbqbbhgb-auth-token";
    localStorage.setItem(
      tokenKey,
      JSON.stringify({ access_token: "fake", refresh_token: "fake" })
    );
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Act: a misbehaving / compromised caller on /dashboard (NOT in the
    // allowlist) tries to clear the flag right after a "password update".
    const outcome = clearRecoveryLockout("/dashboard");

    // Assert 1: the clear was refused.
    expect(outcome).toBe("denied-route");
    // Assert 2: the recovery flag is STILL set — the lockout stays armed.
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    // Assert 3: a dev-mode warning was emitted with the rejected path.
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining("refused to clear lockout"),
      expect.objectContaining({ path: "/dashboard" })
    );

    // Assert 4: on the next cold load (user lands somewhere that's not
    // /reset-password and has no recovery URL), the startup guard fires
    // and purges the leftover token — exactly because the flag survived.
    setLocation("/dashboard");
    const lockoutResult = enforceRecoveryLockout();
    expect(lockoutResult.outcome).toBe("purged");
    expect(lockoutResult.tokenKeysFound).toBe(1);
    expect(lockoutResult.tokenKeysRemaining).toBe(0);
    expect(localStorage.getItem(tokenKey)).toBeNull();
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();

    warnSpy.mockRestore();
  });
});

describe("normalizeRoutePath — allowlist matching helper", () => {
  it.each([
    ["bare path", "/reset-password", "/reset-password"],
    ["trailing slash", "/reset-password/", "/reset-password"],
    ["query string", "/reset-password?code=abc", "/reset-password"],
    ["hash fragment", "/reset-password#type=recovery", "/reset-password"],
    [
      "query + hash",
      "/reset-password?code=abc#type=recovery",
      "/reset-password",
    ],
    ["uppercase", "/Reset-Password", "/reset-password"],
    [
      "full HTTPS URL",
      "https://traveloguex.com/reset-password",
      "/reset-password",
    ],
    [
      "full URL with query",
      "https://traveloguex.com/reset-password?code=abc",
      "/reset-password",
    ],
    [
      "full URL with trailing slash",
      "https://traveloguex.com/reset-password/",
      "/reset-password",
    ],
    ["root path stays as '/'", "/", "/"],
  ])("normalizes %s correctly", (_label, input, expected) => {
    expect(normalizeRoutePath(input)).toBe(expected);
  });

  it.each([
    ["null", null],
    ["undefined", undefined],
    ["empty string", ""],
    ["number", 42],
    ["object", {}],
  ])("returns '' (fail-closed) for %s input", (_label, input) => {
    expect(normalizeRoutePath(input as unknown)).toBe("");
  });
});

describe("clearRecoveryLockout — normalized route matching", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  /**
   * Real-world URL formats that browsers and routers may pass into
   * `clearRecoveryLockout` for the same logical /reset-password route.
   * All MUST be accepted — blocking any of them would lock a legitimate
   * user out of completing their password reset.
   */
  it.each([
    ["with PKCE query param", "/reset-password?code=fake-pkce-code"],
    ["with legacy recovery hash", "/reset-password#type=recovery"],
    ["with trailing slash", "/reset-password/"],
    ["with trailing slash + query", "/reset-password/?code=abc"],
    ["with mixed case", "/Reset-Password"],
    ["full production URL", "https://traveloguex.com/reset-password"],
    [
      "full production URL with query",
      "https://traveloguex.com/reset-password?code=abc",
    ],
  ])("clears the flag when called with %s", (_label, path) => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const outcome = clearRecoveryLockout(path);
    expect(outcome).toBe("cleared");
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBeNull();
  });

  it.each([
    ["sub-path", "/reset-password/confirm"],
    ["different route with prefix", "/reset-passwords"],
    ["empty string", ""],
  ])("still REFUSES disallowed variant %s", (_label, path) => {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const outcome = clearRecoveryLockout(path);
    expect(outcome).toBe("denied-route");
    expect(sessionStorage.getItem(RECOVERY_FLAG)).toBe("1");
    warnSpy.mockRestore();
  });
});
