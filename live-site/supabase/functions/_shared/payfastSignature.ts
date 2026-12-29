/**
 * PayFast signatures.
 *
 * Checkout forms leave empty fields out of the signature. PayFast's payment
 * messages (ITN) keep them in, so the two are built differently. Both encode
 * values the way PHP's urlencode() does.
 */

/** encodeURIComponent leaves ! ' ( ) * ~ alone; PHP's urlencode() doesn't, and writes a space as +. */
export function phpUrlencode(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*~]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, "+");
}

const withPassphrase = (params: string, passphrase: string) =>
  passphrase ? `${params}&passphrase=${phpUrlencode(passphrase)}` : params;

/** The text to hash for a checkout form: filled-in fields only, in the order given. */
export function checkoutSignatureInput(fields: Record<string, string>, passphrase: string): string {
  const params = Object.keys(fields)
    .filter((k) => k !== "signature" && fields[k] !== "")
    .map((k) => `${k}=${phpUrlencode(fields[k])}`)
    .join("&");
  return withPassphrase(params, passphrase);
}

/** The text to hash for a payment message: every field except the signature, empty ones too, in the order received. */
export function itnSignatureInput(body: string, passphrase: string): string {
  const params: string[] = [];
  new URLSearchParams(body).forEach((value, key) => {
    if (key !== "signature") params.push(`${key}=${phpUrlencode(value)}`);
  });
  return withPassphrase(params.join("&"), passphrase);
}
