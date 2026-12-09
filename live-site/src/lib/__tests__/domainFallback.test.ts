/**
 * Tests for src/lib/domainFallback.ts
 *
 * Focus: when the current host is missing SPA fallback for /reset-password,
 * the redirect MUST preserve the original `?search` and `#hash` exactly,
 * because those carry the Supabase recovery tokens (access_token,
 * refresh_token, type=recovery, etc).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { enforceDomainFallback } from "../domainFallback";
import { FALLBACK_ORIGIN, readHealthSettingsSync } from "../healthSettings";

// A custom host that differs from the fallback (SITE_URL is https://traveloguex.com in tests).
const CUSTOM_ORIGIN = "https://www.traveloguex.com";
const CACHE_KEY = "tx.healthSettings.v1";
const REDIRECT_FLAG = "tx.domainFallback.redirected";

/**
 * Stub out window.location with a writable replacement and a spy-able
 * `replace` method. Returns the spy so tests can assert on the call.
 */
function stubLocation(url: string): ReturnType<typeof vi.fn> {
  const parsed = new URL(url);
  const replaceSpy = vi.fn();
  const fakeLocation = {
    href: parsed.href,
    origin: parsed.origin,
    pathname: parsed.pathname,
    search: parsed.search,
    hash: parsed.hash,
    host: parsed.host,
    hostname: parsed.hostname,
    protocol: parsed.protocol,
    port: parsed.port,
    replace: replaceSpy,
    assign: vi.fn(),
    reload: vi.fn(),
  };
  Object.defineProperty(window, "location", {
    configurable: true,
    writable: true,
    value: fakeLocation,
  });
  return replaceSpy;
}

const stubFetch = (impl: (input: RequestInfo | URL) => Promise<Response>) => {
  vi.stubGlobal("fetch", vi.fn(impl));
};

const respondWith404 = () =>
  Promise.resolve(
    new Response("Not Found", { status: 404, headers: { "content-type": "text/html" } }),
  );

const respondWithAppShell = () =>
  Promise.resolve(
    new Response('<html><body><div id="root"></div><script src="/src/main.tsx"></script></body></html>', {
      status: 200,
      headers: { "content-type": "text/html" },
    }),
  );

describe("enforceDomainFallback", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("preserves the exact ?search and #hash when redirecting to the fallback host", async () => {
    const search = "?sb=&token_type=bearer&type=recovery";
    const hash =
      "#access_token=eyJhbGciOiJFUzI1NiJ9.PAYLOAD.SIGNATURE" +
      "&expires_at=1776877554&expires_in=3600" +
      "&refresh_token=2r4aqb2766af&type=recovery";

    const replaceSpy = stubLocation(`${CUSTOM_ORIGIN}/reset-password${search}${hash}`);
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).toHaveBeenCalledTimes(1);
    const target = replaceSpy.mock.calls[0][0] as string;

    // The target must point to the fallback reset page, with the
    // original search + hash appended verbatim — no re-encoding, no token
    // loss, no re-ordering.
    expect(target).toBe(`${FALLBACK_ORIGIN}/reset-password${search}${hash}`);

    const targetUrl = new URL(target);
    expect(targetUrl.origin).toBe(FALLBACK_ORIGIN);
    expect(targetUrl.pathname).toBe("/reset-password");
    expect(targetUrl.search).toBe(search);
    expect(targetUrl.hash).toBe(hash);
  });

  it("preserves a hash-only payload (no ?search) when redirecting", async () => {
    const hash = "#access_token=AAA.BBB.CCC&refresh_token=zzz&type=recovery";
    const replaceSpy = stubLocation(`${CUSTOM_ORIGIN}/reset-password${hash}`);
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).toHaveBeenCalledWith(
      `${FALLBACK_ORIGIN}/reset-password${hash}`,
    );
  });

  it("uses the admin-configured fallback origin when one is cached", async () => {
    const altOrigin = "https://staging.traveloguex.com";
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ origins: [CUSTOM_ORIGIN, altOrigin], routes: ["/reset-password"] }),
    );
    // Sanity: cache loaded.
    expect(readHealthSettingsSync().origins).toContain(altOrigin);

    const hash = "#access_token=tok&type=recovery";
    const replaceSpy = stubLocation(`${CUSTOM_ORIGIN}/reset-password${hash}`);
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).toHaveBeenCalledWith(`${altOrigin}/reset-password${hash}`);
  });

  it("does NOT redirect when the current host serves the SPA shell", async () => {
    const replaceSpy = stubLocation(
      `${CUSTOM_ORIGIN}/reset-password#access_token=tok&type=recovery`,
    );
    stubFetch(respondWithAppShell);

    await enforceDomainFallback();

    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("does NOT redirect when the path is not /reset-password", async () => {
    const replaceSpy = stubLocation(
      `${CUSTOM_ORIGIN}/dashboard#access_token=tok&type=recovery`,
    );
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("does NOT redirect when there is no recovery payload in the URL", async () => {
    const replaceSpy = stubLocation(`${CUSTOM_ORIGIN}/reset-password`);
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("does NOT redirect twice (loop guard via sessionStorage)", async () => {
    sessionStorage.setItem(REDIRECT_FLAG, "1");
    const replaceSpy = stubLocation(
      `${CUSTOM_ORIGIN}/reset-password#access_token=tok&type=recovery`,
    );
    stubFetch(respondWith404);

    await enforceDomainFallback();

    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("skips the probe entirely when already on the fallback host (post-302 landing)", async () => {
    const hash = "#access_token=tok&type=recovery";
    const replaceSpy = stubLocation(`${FALLBACK_ORIGIN}/reset-password${hash}`);
    const fetchSpy = vi.fn(respondWith404);
    vi.stubGlobal("fetch", fetchSpy);

    await enforceDomainFallback();

    // No probe and no redirect — we're already where we need to be.
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(replaceSpy).not.toHaveBeenCalled();
  });

  it("short-circuits on the fallback host even if the loop-guard flag is set", async () => {
    // Simulates the request having just landed via a 302 from the custom
    // domain: REDIRECT_FLAG is set, but we should still no-op rather than
    // probing the fallback host or attempting another redirect.
    sessionStorage.setItem(REDIRECT_FLAG, "1");
    const hash = "#access_token=tok&type=recovery";
    const replaceSpy = stubLocation(`${FALLBACK_ORIGIN}/reset-password${hash}`);
    const fetchSpy = vi.fn(respondWith404);
    vi.stubGlobal("fetch", fetchSpy);

    await enforceDomainFallback();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(replaceSpy).not.toHaveBeenCalled();
  });
});
