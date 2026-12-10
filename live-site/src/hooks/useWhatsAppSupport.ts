import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const KEY = "whatsapp_support";

/** Reads the admin WhatsApp support number from withdrawal_settings (auth users can read). */
export function useWhatsAppSupportNumber() {
  return useQuery({
    queryKey: ["whatsapp-support"],
    queryFn: async (): Promise<string> => {
      const { data, error } = await (supabase.from("withdrawal_settings") as any)
        .select("setting_value")
        .eq("setting_key", KEY)
        .maybeSingle();
      if (error) throw error;
      return (data?.setting_value?.number as string) ?? "";
    },
  });
}

/** Admins update the support number. */
export function useUpdateWhatsAppSupportNumber() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (number: string) => {
      const { error } = await (supabase.from("withdrawal_settings") as any).upsert(
        {
          setting_key: KEY,
          setting_value: { number },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["whatsapp-support"] }),
  });
}

/** Updates the signed-in consultant's WhatsApp number on their member row. */
export function useUpdateMyWhatsAppNumber() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { memberId: string; number: string }) => {
      const { error } = await (supabase.from("members") as any)
        .update({ whatsapp_number: args.number || null })
        .eq("id", args.memberId);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["member", vars.memberId] });
      qc.invalidateQueries({ queryKey: ["member-contact", vars.memberId] });
      qc.invalidateQueries({ queryKey: ["all-wallets"] });
    },
  });
}
