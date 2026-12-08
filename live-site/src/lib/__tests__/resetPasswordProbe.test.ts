/**
 * Tests for the /reset-password origin probe + redirect-target policy.
 *
 * Two guarantees are verified here:
 *
 *   1. The canonical recovery redirect target (`PASSWORD_RESET_REDIRECT_URL`)
 *      MUST point to the custom domain `traveloguex.com/dashboard?focus=password`.
 *      This routes recovery sessions directly to the dashboard which auto-opens
 *      the password change card.
 *
 *   2. The probe correctly classifies origins:
 *      - Origin returning the SPA shell  → pass
 *      - Any origin returning 404        → fail
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  probeResetPasswordOrigin,
  runResetPasswordOriginProbes,
} from "../resetPasswordProbe";
import { PASSWORD_RESET_REDIRECT_URL } from "../authConfig";

const LOVABLE_ORIGIN = "https://traveloguex.lovable.app";
const CUSTOM_DOMAIN_ORIGIN = "https://traveloguex.com";

const SPA_SHELL_BODY = `<!doctype html><html><body><div id="root"></div><script src="/src/main.tsx"></script></body></html>`;
const NON_SPA_BODY = `<html><body>Not Found</body></html>`;

const mockFetchOnce = (
  responder: (input: RequestInfo | URL) => Response | Promise<Response>,
): void => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => responder(input)),
  );
};

beforeEach(() => {
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("PASSWORD_RESET_REDIRECT_URL policy", () => {
  it("targets the custom-domain dashboard with focus=password", () => {
    expect(PASSWORD_RESET_REDIRECT_URL).toBe(
      `${CUSTOM_DOMAIN_ORIGIN}/dashboard?focus=password`,
    );
  });

  it("points at the custom domain (not the Lovable host)", () => {
    expect(PASSWORD_RESET_REDIRECT_URL.startsWith(CUSTOM_DOMAIN_ORIGIN)).toBe(
      true,
    );
    expect(PASSWORD_RESET_REDIRECT_URL).not.toContain("lovable.app");
  });

  it("includes the focus=password query so the dashboard opens the password card", () => {
    const url = new URL(PASSWORD_RESET_REDIRECT_URL);
    expect(url.pathname).toBe("/dashboard");
    expect(url.searchParams.get("focus")).toBe("password");
  });
});

describe("probeResetPasswordOrigin", () => {
  it("passes when origin returns 200 with SPA shell", async () => {
    mockFetchOnce(() => new Response(SPA_SHELL_BODY, { status: 200 }));
    const r = await probeResetPasswordOrigin(LOVABLE_ORIGIN);
    expect(r.status).toBe("pass");
    expect(r.httpStatus).toBe(200);
    expect(r.url).toBe(`${LOVABLE_ORIGIN}/reset-password`);
  });

  it("fails when origin returns 404 (missing SPA fallback)", async () => {
    mockFetchOnce(() => new Response(NON_SPA_BODY, { status: 404 }));
    const r = await probeResetPasswordOrigin(CUSTOM_DOMAIN_ORIGIN);
    expect(r.status).toBe("fail");
    expect(r.httpStatus).toBe(404);
    expect(r.reason).toMatch(/SPA fallback missing/i);
  });

  it("fails when origin returns 200 but body is not the SPA shell", async () => {
    mockFetchOnce(() => new Response(NON_SPA_BODY, { status: 200 }));
    const r = await probeResetPasswordOrigin(CUSTOM_DOMAIN_ORIGIN);
    expect(r.status).toBe("fail");
    expect(r.reason).toMatch(/SPA shell/i);
  });

  it("fails on network error", async () => {
    mockFetchOnce(() => {
      throw new TypeError("Failed to fetch");
    });
    const r = await probeResetPasswordOrigin(CUSTOM_DOMAIN_ORIGIN);
    expect(r.status).toBe("fail");
    expect(r.httpStatus).toBeNull();
    expect(r.reason).toMatch(/fetch/i);
  });
});

describe("runResetPasswordOriginProbes — redirect-target enforcement", () => {
  it("flags any monitored origin pointing at traveloguex.com as fail", async () => {
    // Simulate the real-world breakage: custom domain serves 404 for
    // /reset-password while the Lovable host serves the SPA shell.
    mockFetchOnce((input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith(CUSTOM_DOMAIN_ORIGIN)) {
        return new Response(NON_SPA_BODY, { status: 404 });
      }
      return new Response(SPA_SHELL_BODY, { status: 200 });
    });

    const { results, passCount, failCount } =
      await runResetPasswordOriginProbes([
        CUSTOM_DOMAIN_ORIGIN,
        LOVABLE_ORIGIN,
      ]);

    const customDomainResult = results.find(
      (r) => r.origin === CUSTOM_DOMAIN_ORIGIN,
    );
    const lovableResult = results.find((r) => r.origin === LOVABLE_ORIGIN);

    expect(customDomainResult?.status).toBe("fail");
    expect(lovableResult?.status).toBe("pass");
    expect(passCount).toBe(1);
    expect(failCount).toBe(1);
  });

  it("passes cleanly when only the Lovable host is monitored", async () => {
    mockFetchOnce(() => new Response(SPA_SHELL_BODY, { status: 200 }));
    const { passCount, failCount } = await runResetPasswordOriginProbes([
      LOVABLE_ORIGIN,
    ]);
    expect(passCount).toBe(1);
    expect(failCount).toBe(0);
  });
});
