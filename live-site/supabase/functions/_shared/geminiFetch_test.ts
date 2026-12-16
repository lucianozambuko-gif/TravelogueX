import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  backoffMs,
  DEFAULT_GEMINI_FALLBACK_MODELS,
  fallbackModelsFromEnv,
  geminiFetch,
  modelChain,
} from "./geminiFetch.ts";

const BUSY = JSON.stringify([{ error: { code: 503, message: "This model is currently experiencing high demand." } }]);
const OK = JSON.stringify({ choices: [{ message: { content: "{}" } }] });

type Step = { status: number; body?: string; delayMs?: number } | "throw";

/** Fake clock + fetch: each model answers from its own script of steps. */
function harness(scripts: Record<string, Step[]>) {
  let clock = 0;
  const calls: string[] = [];
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    const model = JSON.parse(init.body as string).model as string;
    calls.push(model);
    const step = scripts[model]?.shift() ?? { status: 404, body: "not found" };
    if (step === "throw") {
      clock += 1000;
      throw new Error("network down");
    }
    clock += step.delayMs ?? 1000;
    return new Response(step.body ?? (step.status === 200 ? OK : BUSY), { status: step.status });
  }) as unknown as typeof fetch;
  const sleeps: number[] = [];
  return {
    calls,
    sleeps,
    opts: {
      fetchImpl,
      now: () => clock,
      sleepImpl: (ms: number) => {
        sleeps.push(ms);
        clock += ms;
        return Promise.resolve();
      },
      random: () => 0,
    },
  };
}

const init = { method: "POST", body: JSON.stringify({ model: "x", messages: [] }) };

// Silence the function's warnings during tests.
const quiet = async (fn: () => Promise<void>) => {
  const { warn, log } = console;
  console.warn = () => {};
  console.log = () => {};
  try {
    await fn();
  } finally {
    console.warn = warn;
    console.log = log;
  }
};

Deno.test("model chain puts the primary first and drops duplicates", () => {
  assertEquals(modelChain("gemini-3.5-flash", ["gemini-3.5-flash-lite", "gemini-3.5-flash"]), [
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
  ]);
});

Deno.test("fallback models come from the secret, or the defaults", () => {
  assertEquals(fallbackModelsFromEnv(" a , b,,c "), ["a", "b", "c"]);
  assertEquals(fallbackModelsFromEnv(""), DEFAULT_GEMINI_FALLBACK_MODELS);
  assertEquals(fallbackModelsFromEnv(undefined), DEFAULT_GEMINI_FALLBACK_MODELS);
  assertEquals(DEFAULT_GEMINI_FALLBACK_MODELS.length >= 2, true);
});

Deno.test("backoff grows per round and is capped", () => {
  assertEquals(backoffMs(0, () => 0), 0);
  assertEquals(backoffMs(1, () => 0), 800);
  assertEquals(backoffMs(2, () => 0), 1600);
  assertEquals(backoffMs(9, () => 0), 3000);
});

Deno.test("first try succeeds: one call, no waiting", () =>
  quiet(async () => {
    const h = harness({ p: [{ status: 200 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1"], ...h.opts });
    assertEquals(res.status, 200);
    assertEquals(h.calls, ["p"]);
    assertEquals(h.sleeps, []);
  }));

Deno.test("busy primary falls back to the next model", () =>
  quiet(async () => {
    const h = harness({ p: [{ status: 503 }], b1: [{ status: 200 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1", "b2"], ...h.opts });
    assertEquals(res.status, 200);
    assertEquals(h.calls, ["p", "b1"]);
  }));

Deno.test("today's failure: every model busy once, then the primary answers on its second try", () =>
  quiet(async () => {
    const h = harness({
      p: [{ status: 503, delayMs: 40_000 }, { status: 200 }],
      b1: [{ status: 503 }],
      b2: [{ status: 503 }],
      b3: [{ status: 429 }],
    });
    const res = await geminiFetch("p", init, {
      budgetMs: 130_000,
      attemptTimeoutMs: 55_000,
      minAttemptMs: 12_000,
      fallbackModels: ["b1", "b2", "b3"],
      ...h.opts,
    });
    assertEquals(res.status, 200);
    assertEquals(h.calls, ["p", "b1", "b2", "b3", "p"]);
    assertEquals(h.sleeps, [800]);
  }));

Deno.test("each model gets two tries when all stay busy", () =>
  quiet(async () => {
    const h = harness({ p: [{ status: 503 }, { status: 503 }], b1: [{ status: 503 }, { status: 503 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1"], ...h.opts });
    assertEquals(res.status, 503);
    assertEquals(h.calls, ["p", "b1", "p", "b1"]);
  }));

Deno.test("an unknown model (404) is dropped at once and not retried", () =>
  quiet(async () => {
    const h = harness({ p: [{ status: 503 }, { status: 503 }], gone: [{ status: 404 }], b2: [{ status: 503 }, { status: 200 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["gone", "b2"], ...h.opts });
    assertEquals(res.status, 200);
    assertEquals(h.calls, ["p", "gone", "b2", "p", "b2"]);
  }));

Deno.test("a 400 saying the model doesn't exist is treated like a 404", () =>
  quiet(async () => {
    const h = harness({
      p: [{ status: 400, body: '{"error":{"message":"models/p is not found for API version v1beta"}}' }],
      b1: [{ status: 200 }],
    });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1"], ...h.opts });
    assertEquals(res.status, 200);
    assertEquals(h.calls, ["p", "b1"]);
  }));

Deno.test("a bad key stops straight away without trying other models", () =>
  quiet(async () => {
    const h = harness({ p: [{ status: 401, body: "bad key" }], b1: [{ status: 200 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1"], ...h.opts });
    assertEquals(res.status, 401);
    assertEquals(await res.text(), "bad key");
    assertEquals(h.calls, ["p"]);
  }));

Deno.test("network errors count as busy and move on", () =>
  quiet(async () => {
    const h = harness({ p: ["throw"], b1: [{ status: 200 }] });
    const res = await geminiFetch("p", init, { budgetMs: 60_000, attemptTimeoutMs: 20_000, fallbackModels: ["b1"], ...h.opts });
    assertEquals(res.status, 200);
  }));

Deno.test("stops before the time budget runs out and returns the busy answer", () =>
  quiet(async () => {
    // Each busy answer takes 25 s; budget 60 s, at least 12 s needed per try.
    const slow = { status: 503, delayMs: 25_000 };
    const h = harness({ p: [slow, slow], b1: [slow, slow], b2: [slow, slow] });
    const res = await geminiFetch("p", init, {
      budgetMs: 60_000,
      attemptTimeoutMs: 55_000,
      minAttemptMs: 12_000,
      fallbackModels: ["b1", "b2"],
      ...h.opts,
    });
    assertEquals(res.status, 503);
    assertEquals(h.calls, ["p", "b1"]);
  }));

Deno.test("only the model name changes in the request body", () =>
  quiet(async () => {
    const seen: unknown[] = [];
    const fetchImpl = (async (_u: string, i: RequestInit) => {
      seen.push(JSON.parse(i.body as string));
      return new Response(OK, { status: 200 });
    }) as unknown as typeof fetch;
    const body = { model: "p", messages: [{ role: "user", content: "hi" }], tools: [1] };
    await geminiFetch("p", { method: "POST", body: JSON.stringify(body) }, {
      budgetMs: 60_000,
      attemptTimeoutMs: 20_000,
      fetchImpl,
    });
    assertEquals(seen, [body]);
  }));
