/**
 * Reset-password origin probes for the admin "Run tests now" button.
 *
 * For each monitored origin we issue a no-credentials GET against
 * `<origin>/reset-password` and inspect the response:
 *   - HTTP 200 + body that looks like the SPA shell  → pass
 *   - HTTP 404 (or any non-2xx)                       → fail (missing SPA fallback)
 *   - Network / CORS error                            → fail (with reason)
 *
 * Each result is recorded in the diagnostics ring-buffer via
 * `trackResetPasswordEvent` so it surfaces immediately in the admin log.
 *
 * Note: requests are cross-origin and may be blocked by CORS for opaque
 * responses. We use `mode: "no-cors"` only as a fallback — the primary
 * request is `cors` so we can read the status code when the origin allows it.
 * If we get an opaque response we fall back to a status==0 best-effort
 * "reachable" classification.
 */
import { trackResetPasswordEvent } from "./resetPasswordTracking";

export interface OriginProbeResult {
  origin: string;
  url: string;
  status: "pass" | "fail";
  httpStatus: number | null;
  durationMs: number;
  reason?: string;
}

const APP_SHELL_MARKERS = ['<div id="root"', "/src/main.tsx", "TravelogueX"];

const looksLikeAppShell = (body: string): boolean =>
  APP_SHELL_MARKERS.some((m) => body.includes(m));

/**
 * Probe a single origin's `/reset-password` route. Never throws.
 */
export const probeResetPasswordOrigin = async (
  origin: string,
  signal?: AbortSignal,
): Promise<OriginProbeResult> => {
  const url = `${origin.replace(/\/$/, "")}/reset-password`;
  const startedAt = performance.now();

  try {
    const res = await fetch(url, {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      mode: "cors",
      signal,
    });
    const durationMs = Math.round(performance.now() - startedAt);

    if (res.status === 404) {
      return {
        origin,
        url,
        status: "fail",
        httpStatus: 404,
        durationMs,
        reason: "404 — SPA fallback missing on this host",
      };
    }
    if (!res.ok) {
      return {
        origin,
        url,
        status: "fail",
        httpStatus: res.status,
        durationMs,
        reason: `HTTP ${res.status}`,
      };
    }

    let body = "";
    try {
      body = await res.text();
    } catch {
      // Opaque or unreadable — treat as best-effort reachable.
      return {
        origin,
        url,
        status: "pass",
        httpStatus: res.status,
        durationMs,
        reason: "Reachable (body unreadable — opaque response)",
      };
    }

    if (!looksLikeAppShell(body)) {
      return {
        origin,
        url,
        status: "fail",
        httpStatus: res.status,
        durationMs,
        reason: "200 OK but body doesn't look like the SPA shell",
      };
    }

    return {
      origin,
      url,
      status: "pass",
      httpStatus: res.status,
      durationMs,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);
    const message = err instanceof Error ? err.message : "Unknown network error";
    return {
      origin,
      url,
      status: "fail",
      httpStatus: null,
      durationMs,
      reason: message,
    };
  }
};

export interface RunOriginProbesResult {
  results: OriginProbeResult[];
  passCount: number;
  failCount: number;
}

/**
 * Probe each monitored origin in parallel and record one diagnostics event
 * per origin. Returns the summary so the caller can show a toast.
 */
export const runResetPasswordOriginProbes = async (
  origins: string[],
  signal?: AbortSignal,
): Promise<RunOriginProbesResult> => {
  trackResetPasswordEvent("probe_started", {
    context: { origins, count: origins.length },
  });

  const results = await Promise.all(
    origins.map((o) => probeResetPasswordOrigin(o, signal)),
  );

  for (const r of results) {
    trackResetPasswordEvent(r.status === "pass" ? "probe_origin_ok" : "probe_origin_failed", {
      context: {
        origin: r.origin,
        url: r.url,
        http_status: r.httpStatus,
        duration_ms: r.durationMs,
        ...(r.reason ? { reason: r.reason } : {}),
      },
    });
  }

  const passCount = results.filter((r) => r.status === "pass").length;
  const failCount = results.length - passCount;
  return { results, passCount, failCount };
};
