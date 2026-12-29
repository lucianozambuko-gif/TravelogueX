import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkoutSignatureInput, itnSignatureInput, phpUrlencode } from "../../../supabase/functions/_shared/payfastSignature";
import { eftProofPath, fetchEftDetails, openEftProof } from "@/lib/eftPayments";

const h = vi.hoisted(() => ({ rpc: vi.fn(), sign: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: h.rpc, storage: { from: () => ({ createSignedUrl: h.sign }) } },
}));

const md5 = (s: string) => createHash("md5").update(s).digest("hex");
const read = (path: string) => readFileSync(path, "utf8");

describe("PayFast signatures", () => {
  // A payment message recorded from PayFast's sandbox (published in the django-payfast tests).
  const message = {
    m_payment_id: "", pf_payment_id: "558900", payment_status: "COMPLETE", item_name: "Flux capacitor", item_description: "",
    amount_gross: "123.00", amount_fee: "-2.80", amount_net: "120.20",
    custom_str1: "", custom_str2: "", custom_str3: "", custom_str4: "", custom_str5: "",
    custom_int1: "", custom_int2: "", custom_int3: "", custom_int4: "", custom_int5: "",
    name_first: "Test", name_last: "User 01", email_address: "sbtu01@payfast.co.za", merchant_id: "10000100",
  };
  const signature = "94b05677771813701468289ed3cabed1";

  it("accepts a real payment message, whose empty fields are part of the signature", () => {
    const body = new URLSearchParams({ ...message, signature }).toString();
    expect(md5(itnSignatureInput(body, ""))).toBe(signature);
  });

  it("gives another signature when the amount is changed", () => {
    const body = new URLSearchParams({ ...message, amount_gross: "1.00", signature }).toString();
    expect(md5(itnSignatureInput(body, ""))).not.toBe(signature);
  });

  it("encodes like PHP and adds the passphrase last", () => {
    expect(phpUrlencode("O'Neil (2) *~! é")).toBe("O%27Neil+%282%29+%2A%7E%21+%C3%A9");
    expect(itnSignatureInput("a=1&b=&signature=x", "p w")).toBe("a=1&b=&passphrase=p+w");
    expect(checkoutSignatureInput({ a: "1", b: "", c: "x y" }, "p")).toBe("a=1&c=x+y&passphrase=p");
  });
});

describe("EFT", () => {
  beforeEach(() => { h.rpc.mockReset(); h.sign.mockReset(); });

  it("reads the bank details through the function, never the settings table", async () => {
    h.rpc.mockResolvedValue({ data: { eft_enabled: "true" }, error: null });
    expect(await fetchEftDetails()).toEqual({ eft_enabled: "true" });
    expect(h.rpc).toHaveBeenCalledWith("get_eft_details");
    h.rpc.mockResolvedValue({ data: null, error: { message: "missing" } });
    expect(await fetchEftDetails()).toEqual({});
    expect(read("src/pages/SubscriptionPage.tsx")).not.toContain("payment_settings");
  });

  it("finds the proof from a path or an old public link", () => {
    expect(eftProofPath("u1/2.pdf")).toBe("u1/2.pdf");
    expect(eftProofPath("https://x.supabase.co/storage/v1/object/public/eft-proofs/u1/my%20proof.pdf")).toBe("u1/my proof.pdf");
  });

  it("opens the proof with a short-lived link, and closes the tab when it can't", async () => {
    const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    h.sign.mockResolvedValue({ data: { signedUrl: "https://signed" }, error: null });
    expect(await openEftProof("u1/2.pdf")).toBeNull();
    expect(h.sign).toHaveBeenCalledWith("u1/2.pdf", 60);
    expect(tab.location.href).toBe("https://signed");
    h.sign.mockResolvedValue({ data: null, error: { message: "Object not found" } });
    expect(await openEftProof("u1/2.pdf")).toBe("Object not found");
    expect(tab.close).toHaveBeenCalled();
  });
});

it("the admin password reset sends an email instead of making a link nobody sees", () => {
  const src = read("supabase/functions/admin-reset-password/index.ts");
  expect(src).toContain("resetPasswordForEmail(");
  expect(src).not.toContain("auth.admin.generateLink({");
});

it("cPanel sends the same apps to the link preview as Vercel", () => {
  const bots = (s: string) => [...s.matchAll(/\((WhatsApp\|[^)]+)\)/g)].map((m) => m[1]);
  const vercel = bots(read("vercel.json"));
  const cpanel = bots(read("cpanel/.htaccess"));
  expect(vercel.length).toBeGreaterThan(0);
  expect(cpanel).toHaveLength(2);
  expect(new Set([...vercel, ...cpanel]).size).toBe(1);
});
