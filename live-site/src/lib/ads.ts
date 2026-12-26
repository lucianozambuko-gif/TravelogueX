import { supabase } from "@/integrations/supabase/client";

export type AdFormat = "stamp" | "postcard" | "spotlight" | "takeover";
export type AdModel = "monthly" | "annual" | "campaign" | "clicks";
export type AdStatus = "draft" | "review" | "changes" | "approved" | "active" | "paused" | "stopped" | "cancelled";
export type AdSection = "home" | "search" | "community-tourism" | "accommodation" | "articles" | "article" | "trip" | "discover" | "food" | "partnerships";

/** What a visitor sees. */
export interface AdView {
  id: string;
  format: AdFormat;
  company_name: string;
  title: string;
  body: string;
  cta_label: string;
  link_url: string;
  destination: string;
  image_url: string | null;
  logo_url: string | null;
  /** A sample on the Advertise page: labelled as an example and never counted. */
  example?: boolean;
  /** The real ad, shown to its owner or an admin before it runs: looks live, never counted. */
  preview?: boolean;
}

export interface AdContent {
  company_name: string;
  title: string;
  body: string;
  cta_label: string;
  link_url: string;
  destination: string;
  country: string;
  image_path: string | null;
  logo_path: string | null;
}

export interface MyAd extends AdContent {
  id: string;
  member_id: string;
  package_slug: AdFormat;
  status: AdStatus;
  review_note: string;
  pending: AdContent | null;
  billing_model: AdModel | null;
  starts_at: string | null;
  ends_at: string | null;
  click_budget: number;
  clicks_used: number;
  views: number;
  clicks: number;
  created_at: string;
}

export interface AdPackage {
  slug: AdFormat;
  name: string;
  description: string;
  sections: string[];
  max_slots: number;
  monthly_cents: number;
  annual_cents: number;
  weekly_cents: number;
  click_cents: number;
  active: boolean;
  sort: number;
}

/** Picture shape per format, in pixels. Pictures are cropped to this before upload. */
export const AD_PICTURE: Record<AdFormat, { width: number; height: number }> = {
  stamp: { width: 1200, height: 800 },
  postcard: { width: 1200, height: 800 },
  spotlight: { width: 1600, height: 700 },
  takeover: { width: 1920, height: 800 },
};

export const SECTION_LABELS: Record<string, string> = {
  home: "Home page",
  search: "Search Trips",
  "community-tourism": "Community-Based Tourism",
  accommodation: "Accommodation & More",
  articles: "Travel Articles",
  article: "Inside articles",
  trip: "Trip pages",
  discover: "Discover page",
  food: "Food Tourism",
  partnerships: "Partnerships",
};

export const rand = (cents: number) =>
  `R${(cents / 100).toLocaleString("en-ZA", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).replace(/\s/g, " ")}`;

/** Same sum as public.ad_price_cents, for showing a price while choosing. The database sets the real one. */
export function adPriceCents(p: AdPackage, model: AdModel, weeks: number, clicks: number, minOrder: number): number {
  const price = { monthly: p.monthly_cents, annual: p.annual_cents, campaign: p.weekly_cents * weeks, clicks: p.click_cents * clicks }[model];
  return Math.max(minOrder, price);
}

/** Has it been paid for and still has time or clicks left? Same rule as public.ad_is_running. */
export function adIsRunning(ad: Pick<MyAd, "status" | "ends_at" | "billing_model" | "click_budget" | "clicks_used">, now = Date.now()): boolean {
  return (
    (ad.status === "active" || ad.status === "paused") &&
    !!ad.ends_at &&
    new Date(ad.ends_at).getTime() > now &&
    (ad.billing_model !== "clicks" || ad.clicks_used < ad.click_budget)
  );
}

export function adStatusLabel(ad: MyAd): string {
  if (ad.status === "active" || ad.status === "paused") {
    if (!adIsRunning(ad)) return "Ended";
    return ad.status === "active" ? "Live" : "Paused";
  }
  return { draft: "Draft", review: "Being checked", changes: "Needs a change", approved: "Approved, ready to pay", stopped: "Stopped", cancelled: "Cancelled" }[ad.status];
}

/** Only full https addresses are ever linked from an ad. */
export function safeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function adMediaUrl(path: string | null | undefined): string | null {
  return path ? supabase.storage.from("ad-media").getPublicUrl(path).data.publicUrl : null;
}

export function toAdView(ad: AdContent & { id: string }, format: AdFormat): AdView {
  return { ...ad, format, image_url: adMediaUrl(ad.image_path), logo_url: adMediaUrl(ad.logo_path) };
}

/** Fits a picture to an exact size in the browser: photos fill the shape, logos keep their whole outline. */
export async function fitPicture(file: File, width: number, height: number, mode: "fill" | "logo"): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't a picture we can read."));
      i.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const scale = (mode === "fill" ? Math.max : Math.min)(width / img.width, height / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    canvas.getContext("2d")!.drawImage(img, (width - w) / 2, (height - h) / 2, w, h);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not prepare the picture."))),
        mode === "logo" ? "image/png" : "image/jpeg",
        0.85,
      ),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
