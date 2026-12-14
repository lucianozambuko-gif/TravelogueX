// Calls Gemini (OpenAI-compatible endpoint) and rides out busy spells.
//
// Gemini often answers 503 "This model is currently experiencing high demand"
// for a minute or two. Each model has its own capacity, so the fastest way
// round a spike is usually another model, then a second try of the first.
//
// How it works:
//   • Models are tried round by round: round 1 tries every model once, round 2
//     tries them all again after a short wait, and so on (attemptsPerModel).
//   • 429 / 5xx / 408 / network error / timeout: the model is busy, move on.
//   • 404 (or a 400 that says the model doesn't exist): the model is retired
//     or unknown for this key, so it is dropped for the rest of this request.
//   • Any other error (bad key, bad request): retrying won't help, so that
//     response is returned straight away.
//   • Everything stays inside one time budget so the edge function answers
//     before the platform stops it. No attempt starts with less than
//     minAttemptMs left, because a trip plan can't be written that fast.
//
// The caller gets the first OK response, or the last failure (or a synthetic
// 503) to turn into a friendly message.

export const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

/** Default primary model when GEMINI_MODEL is not set. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

/**
 * Backup models, tried after the primary one. Each has separate capacity.
 * gemini-3.5-flash-lite: same family, lighter.
 * gemini-3.1-flash-lite: older stable model (Google lists its shutdown as May 2027).
 * gemini-3-flash-preview: older Flash model, still listed by Google.
 * A model this API key can't use answers 404 and is skipped at once, so an
 * extra name here costs about a second at most.
 * Override without a code change with the GEMINI_FALLBACK_MODELS secret
 * (comma-separated).
 */
export const DEFAULT_GEMINI_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
];

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

export interface GeminiFetchOptions {
  /** Tries per model for busy/temporary errors (default 2). */
  attemptsPerModel?: number;
  /** Total time for all attempts, in ms. */
  budgetMs: number;
  /** Longest single attempt, in ms. */
  attemptTimeoutMs: number;
  /** Don't start an attempt with less time than this left (default 8000). */
  minAttemptMs?: number;
  /** Backup models; defaults to DEFAULT_GEMINI_FALLBACK_MODELS. */
  fallbackModels?: string[];
  /** Label for logs. */
  label?: string;
  // Test hooks.
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  now?: () => number;
  random?: () => number;
}

/** Read GEMINI_FALLBACK_MODELS ("a,b,c") or use the defaults. */
export function fallbackModelsFromEnv(raw: string | undefined | null): string[] {
  const list = (raw ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return list.length ? list : [...DEFAULT_GEMINI_FALLBACK_MODELS];
}

/** Primary first, then backups, without duplicates. */
export function modelChain(primary: string, fallbacks: string[]): string[] {
  const out: string[] = [];
  for (const m of [primary, ...fallbacks]) if (m && !out.includes(m)) out.push(m);
  return out;
}

/** Wait before round `round` (1-based; round 0 never waits). */
export function backoffMs(round: number, random: () => number = Math.random): number {
  if (round <= 0) return 0;
  return Math.min(800 * round, 3000) + Math.floor(random() * 400);
}

function isUnknownModel(status: number, detail: string): boolean {
  if (status === 404) return true;
  return status === 400 && /model[^.]*\b(not found|not supported|does not exist|is not available)/i.test(detail);
}

export function syntheticBusy(): Response {
  return new Response(JSON.stringify({ error: { code: 503, message: "Gemini unreachable" } }), { status: 503 });
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function geminiFetch(model: string, init: RequestInit, opts: GeminiFetchOptions): Promise<Response> {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleepImpl ?? defaultSleep;
  const now = opts.now ?? Date.now;
  const random = opts.random ?? Math.random;
  const label = opts.label ?? "Gemini";
  const rounds = Math.max(1, opts.attemptsPerModel ?? 2);
  const minAttemptMs = opts.minAttemptMs ?? 8000;
  const deadline = now() + opts.budgetMs;
  const baseBody = JSON.parse(init.body as string);

  let models = modelChain(model, opts.fallbackModels ?? [...DEFAULT_GEMINI_FALLBACK_MODELS]);
  let last: Response | undefined;
  let attemptNo = 0;

  for (let round = 0; round < rounds && models.length; round++) {
    const wait = backoffMs(round, random);
    if (wait && deadline - now() - wait < minAttemptMs) break;
    if (wait) await sleep(wait);

    for (const m of [...models]) {
      const remaining = deadline - now();
      if (remaining < minAttemptMs) {
        console.warn(`${label}: time budget used up after ${attemptNo} attempts, giving up`);
        return last ?? syntheticBusy();
      }
      attemptNo++;
      const started = now();
      try {
        const res = await doFetch(GEMINI_URL, {
          ...init,
          body: JSON.stringify({ ...baseBody, model: m }),
          signal: AbortSignal.timeout(Math.min(opts.attemptTimeoutMs, remaining)),
        });
        if (res.ok) {
          if (attemptNo > 1) console.log(`${label}: ${m} answered on attempt ${attemptNo}`);
          return res;
        }
        const detail = await res.text();
        if (isUnknownModel(res.status, detail)) {
          console.warn(`${label}: model ${m} unavailable (${res.status}), dropping it`);
          models = models.filter((x) => x !== m);
          continue;
        }
        if (!RETRYABLE_STATUS.has(res.status)) {
          // Bad key, bad request… retrying won't help.
          return new Response(detail, { status: res.status, headers: res.headers });
        }
        console.warn(
          `${label}: ${m} round ${round + 1} failed after ${now() - started}ms: ${res.status} ${detail.slice(0, 300)}`,
        );
        last = new Response(detail, { status: res.status, headers: res.headers });
      } catch (e) {
        console.warn(
          `${label}: ${m} round ${round + 1} network/timeout error after ${now() - started}ms:`,
          e instanceof Error ? e.message : e,
        );
        last = last ?? syntheticBusy();
      }
    }
  }
  console.warn(`${label}: all models busy after ${attemptNo} attempts`);
  return last ?? syntheticBusy();
}
