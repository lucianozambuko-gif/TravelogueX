/**
 * Paystack (South Africa) helpers for creator payouts. Plain TypeScript so the site's tests can
 * check them. Docs: paystack.com/docs (Transfers, Verify account number for ZA).
 */

export const PAYSTACK_API = "https://api.paystack.co";

export interface PaystackBank {
  name: string;
  code: string;
}

const norm = (s: string) => s.toLowerCase().replace(/\b(bank|limited|ltd|of|south africa|sa)\b/g, "").replace(/[^a-z0-9]/g, "");

/**
 * Paystack's bank code for a creator's bank: the universal branch code when Paystack lists it as a
 * code, otherwise a bank whose name matches. null when unsure, so nothing is sent to a guessed bank.
 */
export function matchBankCode(banks: PaystackBank[], branchCode: string, bankName: string): string | null {
  const byCode = banks.find((b) => b.code === branchCode);
  if (byCode) return byCode.code;
  const want = norm(bankName);
  if (!want) return null;
  const hits = banks.filter((b) => norm(b.name) === want);
  if (hits.length === 1) return hits[0].code;
  const loose = banks.filter((b) => norm(b.name).includes(want) || want.includes(norm(b.name)));
  return loose.length === 1 ? loose[0].code : null;
}

/** Rand to cents for Paystack's amount field. */
export const toCents = (zar: number) => Math.round(zar * 100);

/** Paystack wants references of 16 to 50 characters: lowercase letters, digits, - and _. A payout item id fits. */
export const isPaystackReference = (ref: string) => /^[a-z0-9_-]{16,50}$/.test(ref);

/** Hex HMAC-SHA512 of the raw webhook body with the secret key, compared with x-paystack-signature. */
export async function paystackSignature(secret: string, rawBody: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string comparison. */
export function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** What a Paystack transfer event means for a payout item: paid, failed, or still on its way. */
export function transferOutcome(event: string, status?: string): "paid" | "failed" | null {
  if (event === "transfer.success" || status === "success") return "paid";
  if (event === "transfer.failed" || event === "transfer.reversed" || status === "failed" || status === "reversed") return "failed";
  return null;
}
