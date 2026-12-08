import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { WithdrawalMethod } from "@/hooks/useWallet";

export interface PayoutPreferences {
  id: string;
  member_id: string;
  default_currency: string;
  default_method: WithdrawalMethod;
  eft_details: Record<string, string>;
  paypal_details: Record<string, string>;
  payfast_details: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export type PayoutPreferencesUpsert = {
  member_id: string;
  default_currency: string;
  default_method: WithdrawalMethod;
  eft_details: Record<string, string>;
  paypal_details: Record<string, string>;
  payfast_details: Record<string, string>;
};

export function usePayoutPreferences(memberId: string | null | undefined) {
  return useQuery({
    queryKey: ["payout-prefs", memberId],
    enabled: !!memberId,
    queryFn: async (): Promise<PayoutPreferences | null> => {
      const { data, error } = await (supabase.from("consultant_payout_preferences") as any)
        .select("*")
        .eq("member_id", memberId)
        .maybeSingle();
      if (error) throw error;
      return (data as PayoutPreferences) ?? null;
    },
  });
}

export function useSavePayoutPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: PayoutPreferencesUpsert) => {
      const { error } = await (supabase.from("consultant_payout_preferences") as any)
        .upsert(
          { ...args, updated_at: new Date().toISOString() },
          { onConflict: "member_id" },
        );
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["payout-prefs", vars.member_id] });
    },
  });
}
