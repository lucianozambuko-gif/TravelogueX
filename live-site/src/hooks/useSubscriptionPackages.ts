import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Centralised hook for fetching subscription package prices from the
 * `subscription_packages` table. Used by both the public About page and the
 * Subscription checkout page so prices always stay in sync — change a price
 * in the database (or via the admin dashboard) and every surface updates.
 *
 * The numbers start as placeholders. Until `ready` is true (the table has
 * actually been read), pages must not show them as prices or let anyone pay,
 * because the placeholders don't match the real prices.
 */
export interface SubscriptionPackagePrices {
  premium: number;
  priority: number;
  bundle: number;
  /** Plan 3 (Business): Premium + 3 priority slots + company portal & marketing help. */
  business: number;
  loading: boolean;
  /** True only once the real prices have been read from the database. */
  ready: boolean;
}

export const useSubscriptionPackages = (): SubscriptionPackagePrices => {
  const [premium, setPremium] = useState(5);
  const [priority, setPriority] = useState(5);
  const [bundle, setBundle] = useState(10);
  const [business, setBusiness] = useState(120);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const fetchPackages = async () => {
      const { data, error } = await supabase
        .from("subscription_packages")
        .select("package_type, price")
        .eq("is_active", true);
      if (cancelled || error || !data || data.length === 0) {
        if (!cancelled) setLoading(false);
        return;
      }
      for (const pkg of data) {
        const value = Number(pkg.price);
        if (Number.isNaN(value)) continue;
        if (pkg.package_type === "premium") setPremium(value);
        else if (pkg.package_type === "priority") setPriority(value);
        else if (pkg.package_type === "bundle") setBundle(value);
        else if (pkg.package_type === "business") setBusiness(value);
      }
      setReady(true);
      setLoading(false);
    };
    fetchPackages();
    return () => {
      cancelled = true;
    };
  }, []);

  return { premium, priority, bundle, business, loading, ready };
};
