import type { Database } from "@/integrations/supabase/types";

export type BillingModel = Database["public"]["Enums"]["billing_model"];
export type CampaignStatus = Database["public"]["Enums"]["campaign_status"];
export type AdPackage = Database["public"]["Tables"]["ad_packages"]["Row"];
export type AdPlacement = Database["public"]["Tables"]["ad_placements"]["Row"];
export type Campaign = Database["public"]["Tables"]["campaigns"]["Row"];
export type Advertiser = Database["public"]["Tables"]["advertisers"]["Row"];
export type Payment = Database["public"]["Tables"]["ad_payments"]["Row"];
export type LiveAd = Omit<
  Database["public"]["Functions"]["get_live_ads"]["Returns"][number],
  "image_url" | "logo_url"
> & {
  image_url: string | null;
  logo_url: string | null;
};

export const billingLabels: Record<BillingModel, { label: string; hint: string }> = {
  monthly: { label: "Monthly subscription", hint: "Renews every month" },
  annual: { label: "Annual subscription", hint: "12 months for the price of 10" },
  campaign: { label: "One-off campaign", hint: "Pick 1–52 weeks, no renewal" },
  cpc: { label: "Pay per click", hint: "Prepaid clicks; ad pauses when used up" },
};

export const MIN_CPC_CLICKS = 100;
/** Every ad order costs at least €15 (mirrors the database floor). */
export const MIN_ORDER_CENTS = 1500;

/** Mirrors public.ad_price_cents in the database. */
export function priceCents(
  pkg: Pick<AdPackage, "monthly_cents" | "annual_cents" | "weekly_cents" | "cpc_cents">,
  model: BillingModel,
  weeks = 4,
  clicks = 0,
): number {
  const raw = (() => {
    switch (model) {
      case "monthly":
        return pkg.monthly_cents;
      case "annual":
        return pkg.annual_cents;
      case "campaign":
        return pkg.weekly_cents * Math.max(1, Math.min(52, Math.round(weeks)));
      case "cpc":
        return pkg.cpc_cents * Math.max(0, Math.round(clicks));
    }
  })();
  return Math.max(MIN_ORDER_CENTS, raw);
}

export function money(cents: number, currency = "EUR") {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(cents / 100);
}

/** Status a visitor would effectively see, deriving expiry from dates and click budget. */
export function effectiveStatus(
  c: Pick<Campaign, "status" | "ends_at" | "billing_model" | "clicks_used" | "click_budget">,
  now = new Date(),
): CampaignStatus | "expired" | "budget_used" {
  if (c.status === "active") {
    if (c.ends_at && new Date(c.ends_at) <= now) return "expired";
    if (c.billing_model === "cpc" && c.clicks_used >= c.click_budget) return "budget_used";
  }
  return c.status;
}

export function daysLeft(ends_at: string | null, now = new Date()) {
  if (!ends_at) return null;
  return Math.ceil((new Date(ends_at).getTime() - now.getTime()) / 86_400_000);
}

export const formatSizes: Record<string, { w: number; h: number; label: string }> = {
  stamp: { w: 400, h: 400, label: "Square 400×400" },
  postcard: { w: 1200, h: 800, label: "Landscape 1200×800" },
  spotlight: { w: 1600, h: 700, label: "Wide 1600×700" },
  takeover: { w: 1920, h: 800, label: "Panorama 1920×800" },
};

export const advertiserCategories = [
  "Hotels & stays",
  "Airlines & transport",
  "Travel agencies & tour operators",
  "Restaurants & food tourism",
  "Travel insurance",
  "Car rental",
  "Attractions & activities",
  "Travel gear",
  "Travel technology",
  "Destinations & tourism boards",
  "Local businesses",
  "International brands",
  "Other",
];

/** Resize/crop an image file to the target format in the browser, returning a compressed JPEG data URL. */
export async function resizeImage(
  file: File,
  w: number,
  h: number,
  quality = 0.82,
): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("This file could not be read as an image"));
      i.src = url;
    });
    const scale = Math.max(w / img.width, h / img.height);
    const sw = w / scale,
      sh = h / scale;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function safeUrl(u: string) {
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:" ? p.toString() : null;
  } catch {
    return null;
  }
}
