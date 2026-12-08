/**
 * Lightweight client-side tracking + support-ID generation for the
 * /reset-password flow.
 *
 * We don't want to ship a heavy analytics SDK just for this page, so we:
 *  1. Generate a short, human-readable support ID per error render.
 *     (Format: "RP-XXXXXX" where X = base36 chars — easy for users to read
 *      over the phone or paste into a support email.)
 *  2. Emit a structured `console.info` log with a stable namespace so it
 *     surfaces in browser logs and any console-bridging analytics tool.
 *  3. Best-effort dispatch a custom DOM event (`reset-password:event`) so an
 *     external listener (e.g. a future analytics pipe) can subscribe without
 *     this module needing to know about it.
 *
 * This module is intentionally framework-agnostic and side-effect-free until
 * `trackResetPasswordEvent` is called.
 */

export type ResetPasswordOutcome =
  // Verification outcomes
  | "verify_started"
  | "verify_ready"
  | "verify_invalid_expired"
  | "verify_invalid_consumed"
  | "verify_invalid_missing"
  | "verify_invalid_unknown"
  // Submit outcomes
  | "submit_success"
  | "submit_error_session"
  | "submit_error_other"
  // Resend outcomes
  | "resend_attempted"
  | "resend_success"
  | "resend_error"
  // Origin probe outcomes (admin diagnostics "Run tests now")
  | "probe_started"
  | "probe_origin_ok"
  | "probe_origin_failed";

export interface ResetPasswordEvent {
  outcome: ResetPasswordOutcome;
  /** Short support ID shown to the user; present on error events. */
  supportId?: string;
  /** Free-form metadata: error_code, error_description, etc. */
  context?: Record<string, unknown>;
  /** ISO timestamp the event was emitted at. */
  at: string;
}

const TRACK_NAMESPACE = "[reset-password]";
const SUPPORT_ID_PREFIX = "RP-";

/**
 * Generate a short, human-readable support ID. Uses crypto.getRandomValues
 * when available (browser + modern Node) and falls back to Math.random.
 *
 * Output is intentionally short (RP- + 6 chars) — it's not a security token,
 * just a correlation handle.
 */
export function generateSupportId(): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  // Pack 4 bytes → base36, uppercase, take 6 chars
  let n = 0;
  for (const b of bytes) n = n * 256 + b;
  const code = n.toString(36).toUpperCase().padStart(6, "0").slice(-6);
  return `${SUPPORT_ID_PREFIX}${code}`;
}

/**
 * Emit a structured tracking event. Safe to call from any context — never
 * throws and never blocks. Returns the event payload so callers can inspect
 * (e.g., for tests).
 */
/**
 * Persistent ring-buffer of recent recovery events, stored in localStorage
 * so the admin Diagnostics page can show pass/fail history across reloads
 * (and from any browser tab on the same device).
 *
 * Capped at RECENT_EVENTS_MAX entries (newest first) to bound storage.
 */
const RECENT_EVENTS_KEY = "tx.resetPassword.recentEvents.v1";
const RECENT_EVENTS_MAX = 25;

const PASS_OUTCOMES: ReadonlySet<ResetPasswordOutcome> = new Set([
  "verify_ready",
  "submit_success",
  "resend_success",
  "probe_origin_ok",
]);
const FAIL_OUTCOMES: ReadonlySet<ResetPasswordOutcome> = new Set([
  "verify_invalid_expired",
  "verify_invalid_consumed",
  "verify_invalid_missing",
  "verify_invalid_unknown",
  "submit_error_session",
  "submit_error_other",
  "resend_error",
  "probe_origin_failed",
]);

export type RecoveryAttemptStatus = "pass" | "fail" | "info";

export const classifyOutcome = (
  outcome: ResetPasswordOutcome
): RecoveryAttemptStatus => {
  if (PASS_OUTCOMES.has(outcome)) return "pass";
  if (FAIL_OUTCOMES.has(outcome)) return "fail";
  return "info";
};

const appendRecentEvent = (event: ResetPasswordEvent): void => {
  if (typeof localStorage === "undefined") return;
  try {
    const raw = localStorage.getItem(RECENT_EVENTS_KEY);
    const existing: ResetPasswordEvent[] = raw ? JSON.parse(raw) : [];
    const next = [event, ...existing].slice(0, RECENT_EVENTS_MAX);
    localStorage.setItem(RECENT_EVENTS_KEY, JSON.stringify(next));
  } catch {
    /* quota / parse errors – ignore */
  }
};

/**
 * Read the persisted recent recovery events (newest first). Returns an
 * empty array on any storage / parse error so callers can render safely.
 */
export const readRecentResetPasswordEvents = (): ResetPasswordEvent[] => {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ResetPasswordEvent[]) : [];
  } catch {
    return [];
  }
};

/** Wipe the persisted recent events log. */
export const clearRecentResetPasswordEvents = (): void => {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(RECENT_EVENTS_KEY);
  } catch {
    /* ignore */
  }
};

export function trackResetPasswordEvent(
  outcome: ResetPasswordOutcome,
  options: { supportId?: string; context?: Record<string, unknown> } = {}
): ResetPasswordEvent {
  const event: ResetPasswordEvent = {
    outcome,
    supportId: options.supportId,
    context: options.context,
    at: new Date().toISOString(),
  };

  // Stable, machine-parseable console line for log scrapers.
  try {
    // eslint-disable-next-line no-console
    console.info(TRACK_NAMESPACE, JSON.stringify(event));
  } catch {
    // ignore
  }

  // Persist to localStorage ring-buffer for admin diagnostics.
  appendRecentEvent(event);

  // Best-effort DOM dispatch so external listeners (analytics pipes,
  // playwright spec hooks, etc.) can opt in without coupling.
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    try {
      window.dispatchEvent(new CustomEvent("reset-password:event", { detail: event }));
    } catch {
      // ignore
    }
  }

  return event;
}
