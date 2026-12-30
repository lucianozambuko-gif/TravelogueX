import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { rpc } from "@/lib/rpc";
import { adMediaUrl, type AdPackage, type AdSection, type AdView, type MyAd } from "@/lib/ads";

// The ad tables are newer than the generated types file.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (table: string) => (supabase as any).from(table);

/** The ads running on one page. An error simply means no ads: a page never breaks over an ad. */
export function useLiveAds(section: AdSection, country = "") {
  const { data } = useQuery({
    queryKey: ["live-ads", section, country],
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async (): Promise<AdView[]> => {
      const rows = await rpc<(AdView & { image_path: string | null; logo_path: string | null })[] | null>("get_live_ads", {
        _section: section,
        _country: country,
      });
      return (rows ?? []).map((r) => ({ ...r, image_url: adMediaUrl(r.image_path), logo_url: adMediaUrl(r.logo_path) }));
    },
  });
  return data ?? [];
}

export function useAdPackages() {
  return useQuery({
    queryKey: ["ad-packages"],
    queryFn: async () => {
      const [packages, settings, slots] = await Promise.all([
        from("ad_packages").select("*").order("sort"),
        from("ad_settings").select("sales_open, min_order_cents").maybeSingle(),
        rpc<{ slug: string; max_slots: number; taken: number }[] | null>("ad_slots"),
      ]);
      if (packages.error) throw packages.error;
      if (settings.error) throw settings.error;
      const free: Record<string, number> = {};
      for (const s of slots ?? []) free[s.slug] = Math.max(0, s.max_slots - s.taken);
      return {
        packages: packages.data as AdPackage[],
        settings: settings.data as { sales_open: boolean; min_order_cents: number },
        free,
      };
    },
  });
}

export function useMyAds(memberId: string | undefined) {
  return useQuery({
    queryKey: ["my-ads", memberId],
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await from("ads").select("*").eq("member_id", memberId).order("created_at", { ascending: false });
      if (error) throw error;
      return data as MyAd[];
    },
  });
}

export interface AdOrder {
  payment_id: string;
  order_number: number;
  ad_id: string;
  billing_model: string;
  weeks: number;
  clicks: number;
  amount_cents: number;
  paid_at: string;
}

/** Paid orders, newest first. */
export function useMyAdOrders(memberId: string | undefined) {
  return useQuery({
    queryKey: ["my-ads", memberId, "orders"],
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await from("ad_orders").select("*").eq("member_id", memberId).eq("status", "paid").order("paid_at", { ascending: false });
      if (error) throw error;
      return data as AdOrder[];
    },
  });
}

export function useRefreshAds() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: ["my-ads"] }),
    qc.invalidateQueries({ queryKey: ["ad-packages"] }),
    qc.invalidateQueries({ queryKey: ["live-ads"] }),
  ]);
}
