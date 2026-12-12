/**
 * Agent quote deposits paid through PayFast.
 *
 * payfast-payment puts `{"kind":"agent_quote","id":"<quote id>"}` in
 * custom_str4, prices the deposit from the agent_quotes row (never from the
 * browser), and payfast-itn hands the settled amount to the database
 * function mark_agent_quote_paid, which does the checks and the wallet credit.
 */

export const AGENT_DEPOSIT_PAYMENT_TYPE = "agent_deposit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function agentQuotePayload(quoteId: string): string {
  return JSON.stringify({ kind: "agent_quote", id: quoteId });
}

/** The quote id carried in custom_str4, or null when it isn't a quote payload. */
export function parseAgentQuotePayload(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.kind === "agent_quote" && isUuid(parsed.id)) return parsed.id;
  } catch {
    // not JSON
  }
  return null;
}

/** PayFast item names are capped at 100 characters. */
export function depositItemName(title: string, agentName: string): string {
  const base = `Deposit: ${title.trim()} (${agentName.trim()})`;
  return base.length <= 100 ? base : `${base.slice(0, 99)}…`;
}

export type MarkPaidResult = "paid" | "already_paid" | "not_found" | "not_open" | "underpaid";

/**
 * How the ITN answers PayFast for each outcome. PayFast retries anything
 * that isn't a 200, so only an underpayment (a real problem the merchant
 * must look at) is refused, matching how consultancy payments are handled.
 */
export function itnResponseFor(result: string | null | undefined): { status: number; body: string } {
  switch (result) {
    case "paid":
    case "already_paid":
    case "not_found":
    case "not_open":
      return { status: 200, body: "OK" };
    case "underpaid":
      return { status: 400, body: "Amount mismatch" };
    default:
      return { status: 500, body: "Internal error" };
  }
}
