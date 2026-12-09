import { describe, expect, it } from "vitest";
import { getEdgeFunctionError, getEdgeFunctionErrorMessage } from "../edgeFunctionError";

const FALLBACK = "Could not generate a teaser. Please try again.";

function httpError(status: number, body: string) {
  const err = new Error("Edge Function returned a non-2xx status code") as Error & { context: Response };
  err.name = "FunctionsHttpError";
  err.context = new Response(body, { status });
  return err;
}

describe("getEdgeFunctionError", () => {
  it("returns the message and code the function sent instead of the generic non-2xx text", async () => {
    const info = await getEdgeFunctionError(
      httpError(503, JSON.stringify({ error: "Our AI planner is very busy right now.", code: "AI_BUSY" })),
      FALLBACK,
    );
    expect(info).toEqual({ message: "Our AI planner is very busy right now.", code: "AI_BUSY", status: 503 });
  });

  it("maps the status code when the body is not JSON", async () => {
    expect(await getEdgeFunctionErrorMessage(httpError(504, "upstream timeout"), FALLBACK)).toMatch(/longer than usual/);
  });

  it("maps the status code when the body is empty", async () => {
    expect(await getEdgeFunctionErrorMessage(httpError(429, ""), FALLBACK)).toMatch(/wait a minute/);
  });

  it("uses the fallback for unknown statuses without a message", async () => {
    expect(await getEdgeFunctionErrorMessage(httpError(418, "{}"), FALLBACK)).toBe(FALLBACK);
  });

  it("explains network failures", async () => {
    const err = new Error("Failed to send a request to the Edge Function");
    err.name = "FunctionsFetchError";
    expect(await getEdgeFunctionErrorMessage(err, FALLBACK)).toMatch(/internet connection/);
    expect(await getEdgeFunctionErrorMessage(new TypeError("Failed to fetch"), FALLBACK)).toMatch(/internet connection/);
  });

  it("keeps ordinary error messages", async () => {
    expect(await getEdgeFunctionErrorMessage(new Error("No teaser returned"), FALLBACK)).toBe("No teaser returned");
  });

  it("uses the fallback for empty errors", async () => {
    expect(await getEdgeFunctionErrorMessage(undefined, FALLBACK)).toBe(FALLBACK);
  });
});
