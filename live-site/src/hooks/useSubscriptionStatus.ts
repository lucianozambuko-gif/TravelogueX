import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface SubscriptionStatus {
  isPaid: boolean;
  subscription: any | null;
  loading: boolean;
}

export const useSubscriptionStatus = (memberId?: string): SubscriptionStatus => {
  const { user } = useAuth();
  const [isPaid, setIsPaid] = useState(false);
  const [subscription, setSubscription] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const check = async () => {
      const now = new Date().toISOString();
      // Check by user_id (current user) or member_id (viewing another member)
      let query = (supabase.from("member_subscriptions") as any)
        .select("*")
        .eq("status", "active")
        .gte("expires_at", now)
        .order("expires_at", { ascending: false })
        .limit(1);

      if (memberId) {
        query = query.eq("member_id", memberId);
      } else {
        query = query.eq("user_id", user.id);
      }

      const { data } = await query;
      const active = data && data.length > 0;
      setIsPaid(active);
      setSubscription(active ? data[0] : null);
      setLoading(false);
    };

    check();
  }, [user, memberId]);

  return { isPaid, subscription, loading };
};

/**
 * Check if any user (by user_id) has an active premium subscription.
 * Useful for gating on public profile pages.
 */
export const useIsViewerPaid = (): SubscriptionStatus => {
  return useSubscriptionStatus();
};
