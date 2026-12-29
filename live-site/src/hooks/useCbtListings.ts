// Published listings (community tourism, stays and food) from Supabase.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { listingColumns } from "@/lib/dbColumns";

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
  /** Food listings: what they cook, and the diets they cater for. */
  cuisine: string;
  dietary: string[];
  /** Invented listing from lib/exampleListings.ts, never from the database. */
  isExample?: boolean;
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
  cuisine?: string | null;
  dietary?: string[] | null;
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
    cuisine: r.cuisine ?? "",
    dietary: Array.isArray(r.dietary) ? r.dietary : [],
  };
}

export function tierRank(t: Tier): number {
  return t === "premium" ? 0 : t === "featured" ? 1 : 2;
}

export function useCbtListings() {
  const { user } = useAuth();
  const signedIn = !!user;
  const [listings, setListings] = useState<CBTListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;

    const load = async () => {
      const { data, error } = await supabase
        .from("cbt_listings")
        .select(listingColumns(signedIn))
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

    // No live updates: they would send contact details to visitors who aren't signed in.
    return () => {
      alive = false;
    };
  }, [signedIn]);

  return { listings, loading, error };
}
