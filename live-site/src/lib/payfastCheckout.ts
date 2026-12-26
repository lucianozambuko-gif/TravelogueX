import { supabase } from "@/integrations/supabase/client";
import { getEdgeFunctionErrorMessage } from "@/lib/edgeFunctionError";

/** Asks payfast-payment for a signed order and sends the browser to PayFast's own payment page. */
export async function goToPayfast(body: Record<string, unknown>): Promise<void> {
  const { data, error } = await supabase.functions.invoke("payfast-payment", { body });
  if (error) throw new Error(await getEdgeFunctionErrorMessage(error, "Could not start the payment. Please try again."));
  const form = document.createElement("form");
  form.method = "POST";
  form.action = data.paymentUrl;
  for (const [name, value] of Object.entries(data.paymentData as Record<string, string>)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
