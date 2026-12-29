import { supabase } from "@/integrations/supabase/client";

/**
 * Bank details for paying by EFT, or {} while EFT is switched off. Members can't
 * read payment_settings itself, because it also holds the PayFast keys.
 */
export async function fetchEftDetails(): Promise<Record<string, string>> {
  const { data, error } = await (supabase.rpc as any)("get_eft_details");
  return error || !data ? {} : (data as Record<string, string>);
}

/** The file's path in the private eft-proofs bucket. Older rows saved a public link, which never opened. */
export function eftProofPath(saved: string): string {
  const [, path] = saved.split("/eft-proofs/");
  return path ? decodeURIComponent(path.split("?")[0]) : saved;
}

/** Opens a proof of payment in a new tab with a link that works for one minute. Returns the problem, if any. */
export async function openEftProof(saved: string): Promise<string | null> {
  // Open the tab first: browsers block tabs opened after waiting for a reply.
  const tab = window.open("", "_blank");
  const { data, error } = await supabase.storage.from("eft-proofs").createSignedUrl(eftProofPath(saved), 60);
  if (error || !data?.signedUrl) {
    tab?.close();
    return error?.message ?? "The file could not be found.";
  }
  if (!tab) return "Your browser blocked the new tab. Allow pop-ups for this site and try again.";
  tab.opener = null;
  tab.location.href = data.signedUrl;
  return null;
}
