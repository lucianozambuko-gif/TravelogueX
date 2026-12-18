import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Sends an advice (consultancy) request to a member's Messages inbox.
 * TravelogueX takes no payments between members: the two agree the session
 * and how to pay between themselves.
 */
export function useSendConsultancyRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ consultantId, message }: { consultantId: string; message: string }) => {
      // Newer than the generated types, so reached untyped.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.rpc as any)("send_consultancy_request", {
        _consultant: consultantId,
        _message: message,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["messages"] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    },
  });
}
