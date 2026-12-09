/**
 * Turn an error from `supabase.functions.invoke()` into a message a visitor
 * can understand.
 *
 * When an edge function answers with a non-2xx status, supabase-js throws a
 * FunctionsHttpError whose message is always the generic
 * "Edge Function returned a non-2xx status code". The useful text the
 * function sent ({ error, code }) is in the response body, kept on
 * `error.context`. This helper reads that body; if it can't, it maps the
 * status code or error type to a plain-English message.
 */

export interface EdgeFunctionErrorInfo {
  message: string;
  /** Stable code sent by the function (e.g. "AI_BUSY"), if any. */
  code?: string;
  status?: number;
}

const GENERIC_HTTP = "Edge Function returned a non-2xx status code";

const STATUS_MESSAGES: Record<number, string> = {
  400: "That request couldn't be processed. Please check what you entered and try again.",
  401: "Please sign in again and retry.",
  403: "You don't have access to this feature.",
  404: "This service isn't available right now. Please try again later.",
  429: "Lots of people are using this right now. Please wait a minute and try again.",
  500: "Something went wrong on our side. Please try again.",
  502: "The service is busy right now. Please try again in a minute.",
  503: "The service is busy right now. Please try again in a minute.",
  504: "This is taking longer than usual. Please try again in a minute.",
  546: "This is taking longer than usual. Please try again in a minute.",
};

const NETWORK_MESSAGE = "We couldn't reach our servers. Check your internet connection and try again.";

async function readBody(context: unknown): Promise<{ error?: unknown; code?: unknown } | string | null> {
  if (!context || typeof context !== "object") return null;
  const res = context as Response;
  try {
    // Clone so a caller can still read the body after us.
    const copy = typeof res.clone === "function" ? res.clone() : res;
    const text = await copy.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch {
    return null;
  }
}

export async function getEdgeFunctionError(err: unknown, fallback: string): Promise<EdgeFunctionErrorInfo> {
  if (!err) return { message: fallback };
  const e = err as { name?: string; message?: string; context?: unknown };

  if (e.name === "FunctionsFetchError") return { message: NETWORK_MESSAGE, code: "NETWORK" };
  if (e.name === "FunctionsRelayError") return { message: STATUS_MESSAGES[503], code: "RELAY" };

  if (e.name === "FunctionsHttpError" || e.message === GENERIC_HTTP) {
    const status = typeof (e.context as Response | undefined)?.status === "number" ? (e.context as Response).status : undefined;
    const body = await readBody(e.context);
    if (body && typeof body === "object" && typeof body.error === "string" && body.error.trim()) {
      return { message: body.error, code: typeof body.code === "string" ? body.code : undefined, status };
    }
    return { message: (status && STATUS_MESSAGES[status]) || fallback, status };
  }

  if (typeof e.message === "string" && e.message.trim()) {
    if (/failed to fetch|networkerror|load failed/i.test(e.message)) return { message: NETWORK_MESSAGE, code: "NETWORK" };
    return { message: e.message };
  }
  return { message: fallback };
}

export async function getEdgeFunctionErrorMessage(err: unknown, fallback: string): Promise<string> {
  return (await getEdgeFunctionError(err, fallback)).message;
}
