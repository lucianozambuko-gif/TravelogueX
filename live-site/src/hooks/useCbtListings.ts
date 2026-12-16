// Live (realtime) community-based tourism listings from Supabase.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type Tier = "free" | "featured" | "premium";

export type CBTListing = {
  id: string;
  name: string;
  country: string;
  city: string;
  description: string;
  email: string | null;
  email2: string | null;
  phone: string | null;
  address: string | null;
  image: string | null;
  website: string | null;
  category: string;
  tier: Tier;
  createdAt: number;
  /** The member who added it, if a company added it from the dashboard. */
  ownerId: string | null;
  priceFrom: number | null;
  priceCurrency: string;
  priceUnit: string | null;
  maxGuests: number | null;
  minNights: number | null;
  durationLabel: string;
  inclusions: string[];
  cancellationPolicy: string;
  /** Extra photos after the main image. */
  photos: string[];
  offerText: string;
  offerEnds: string | null;
  acceptsEnquiries: boolean;
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?auto=format&fit=crop&w=1200&q=70";

export type ListingRow = {
  id: string;
  name: string;
  country: string;
  city: string | null;
  description: string | null;
  email: string | null;
  email2: string | null;
  phone: string | null;
  address: string | null;
  image: string | null;
  website?: string | null;
  category?: string | null;
  tier: string;
  created_at: string;
  owner_id?: string | null;
  price_from?: number | string | null;
  price_currency?: string | null;
  price_unit?: string | null;
  max_guests?: number | null;
  min_nights?: number | null;
  duration_label?: string | null;
  inclusions?: string[] | null;
  cancellation_policy?: string | null;
  photos?: string[] | null;
  offer_text?: string | null;
  offer_ends?: string | null;
  accepts_enquiries?: boolean | null;
};

export function toListing(r: ListingRow): CBTListing {
  return {
    id: r.id,
    name: r.name,
    country: r.country,
    city: r.city ?? "",
    description: r.description ?? "",
    email: r.email,
    email2: r.email2,
    phone: r.phone,
    address: r.address,
    image: r.image || FALLBACK_IMAGE,
    website: r.website ?? null,
    category: r.category ?? "experience",
    tier: (["free", "featured", "premium"].includes(r.tier) ? r.tier : "free") as Tier,
    createdAt: new Date(r.created_at).getTime(),
    ownerId: r.owner_id ?? null,
    priceFrom: r.price_from == null || r.price_from === "" ? null : Number(r.price_from),
    priceCurrency: r.price_currency || "ZAR",
    priceUnit: r.price_unit ?? null,
    maxGuests: r.max_guests ?? null,
    minNights: r.min_nights ?? null,
    durationLabel: r.duration_label ?? "",
    inclusions: Array.isArray(r.inclusions) ? r.inclusions : [],
    cancellationPolicy: r.cancellation_policy ?? "",
    photos: Array.isArray(r.photos) ? r.photos : [],
    offerText: r.offer_text ?? "",
    offerEnds: r.offer_ends ?? null,
    acceptsEnquiries: r.accepts_enquiries !== false,
  };
}

export function tierRank(t: Tier): number {
  return t === "premium" ? 0 : t === "featured" ? 1 : 2;
}

export function useCbtListings() {
  const [listings, setListings] = useState<CBTListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const { data, error } = await supabase
        .from("cbt_listings")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false });
      if (!alive) return;
      if (error) setError(error.message);
      else {
        setListings(((data ?? []) as unknown as ListingRow[]).map(toListing));
        setError(null);
      }
      setLoading(false);
    };

    load();

    const channel = supabase
      .channel("cbt-listings-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "cbt_listings" },
        () => {
          load();
        }
      )
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, []);

  return { listings, loading, error };
}
