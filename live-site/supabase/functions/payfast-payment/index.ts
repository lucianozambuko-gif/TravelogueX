import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import {
  FALLBACK_ZAR_PER_EUR,
  countSlots,
  expectedEurTotal,
  fetchZarPerEur,
  isMembershipPaymentType,
  pricesFromRows,
  toCents,
} from "../_shared/membershipPricing.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PAYFAST_SANDBOX_URL = "https://sandbox.payfast.co.za/eng/process";
const PAYFAST_LIVE_URL = "https://www.payfast.co.za/eng/process";

function md5(input: string): string {
  const data = new TextEncoder().encode(input);
  const s = [
    7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
    5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
    4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
    6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21,
  ];
  const K = Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*0x100000000)>>>0);
  let a0=0x67452301>>>0,b0=0xefcdab89>>>0,c0=0x98badcfe>>>0,d0=0x10325476>>>0;
  const bitLen=data.length*8;
  const padded=new Uint8Array(Math.ceil((data.length+9)/64)*64);
  padded.set(data);padded[data.length]=0x80;
  const view=new DataView(padded.buffer);
  view.setUint32(padded.length-8,bitLen>>>0,true);
  view.setUint32(padded.length-4,(bitLen/0x100000000)>>>0,true);
  for(let i=0;i<padded.length;i+=64){
    const M=Array.from({length:16},(_,j)=>view.getUint32(i+j*4,true));
    let A=a0,B=b0,C=c0,D=d0;
    for(let j=0;j<64;j++){
      let F:number,g:number;
      if(j<16){F=(B&C)|(~B&D);g=j;}
      else if(j<32){F=(D&B)|(~D&C);g=(5*j+1)%16;}
      else if(j<48){F=B^C^D;g=(3*j+5)%16;}
      else{F=C^(B|~D);g=(7*j)%16;}
      F=(F+A+K[j]+M[g])>>>0;A=D;D=C;C=B;
      B=(B+((F<<s[j])|(F>>>(32-s[j]))))>>>0;
    }
    a0=(a0+A)>>>0;b0=(b0+B)>>>0;c0=(c0+C)>>>0;d0=(d0+D)>>>0;
  }
  const hex=(n:number)=>Array.from({length:4},(_,i)=>((n>>>(i*8))&0xff).toString(16).padStart(2,"0")).join("");
  return hex(a0)+hex(b0)+hex(c0)+hex(d0);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const {
      paymentType,
      amount,
      itemName,
      userId,
      memberId,
      slots,
      consultancySessionId,
      returnUrl,
      cancelUrl,
    } = await req.json();

    // Try to read settings from database first, fall back to env vars
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: dbSettings } = await supabase
      .from("payment_settings")
      .select("setting_key, setting_value");

    const settingsMap: Record<string, string> = {};
    if (dbSettings) {
      dbSettings.forEach((row: any) => { settingsMap[row.setting_key] = row.setting_value; });
    }

    const merchantId = settingsMap.merchant_id || Deno.env.get("PAYFAST_MERCHANT_ID")!;
    const merchantKey = settingsMap.merchant_key || Deno.env.get("PAYFAST_MERCHANT_KEY")!;
    const passphrase = settingsMap.passphrase || Deno.env.get("PAYFAST_PASSPHRASE") || "";
    const mode = settingsMap.mode || "sandbox";

    const paymentUrl = mode === "production" ? PAYFAST_LIVE_URL : PAYFAST_SANDBOX_URL;
    const notifyUrl = `${supabaseUrl}/functions/v1/payfast-itn`;
    const paymentId = crypto.randomUUID();

    // Membership plans and priority slots are priced here, from the
    // subscription_packages table, never from the amount the browser sends.
    // The expected amount is saved with the payment so payfast-itn can refuse
    // to activate anything PayFast settled for less.
    let chargeAmount = Number(amount);
    let expectedAmount: number | null = null;
    if (isMembershipPaymentType(paymentType)) {
      const { data: pkgRows, error: pkgErr } = await supabase
        .from("subscription_packages")
        .select("package_type, price")
        .eq("is_active", true);
      const eurTotal = pkgErr ? null : expectedEurTotal(paymentType, countSlots(slots), pricesFromRows(pkgRows));
      if (eurTotal === null) {
        console.error("Could not price membership payment:", paymentType, pkgErr);
        return new Response(JSON.stringify({ error: "Could not work out the price. Please try again." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const liveRate = await fetchZarPerEur();
      const storedRate = Number(settingsMap.eur_zar_rate);
      const zarPerEur = liveRate ?? (Number.isFinite(storedRate) && storedRate > 0 ? storedRate : FALLBACK_ZAR_PER_EUR);
      expectedAmount = toCents(eurTotal * zarPerEur);
      if (!Number.isFinite(chargeAmount) || Math.abs(chargeAmount - expectedAmount) > expectedAmount * 0.05) {
        console.warn(
          `Browser amount ${amount} differs from server price ${expectedAmount} ZAR for ${paymentType}; charging the server price.`,
        );
      }
      chargeAmount = expectedAmount;
    }

    // custom_str4 carries either the priority slots payload OR a marker
    // pointing at the consultancy session row that should be marked paid
    // when the ITN webhook fires.
    let customStr4 = "";
    let needsIntent = expectedAmount !== null;
    if (paymentType === "consultancy_session" && consultancySessionId) {
      customStr4 = JSON.stringify({ kind: "consultancy", id: consultancySessionId });
    } else if (slots) {
      // PayFast caps custom_str fields at 255 characters. Small slot lists
      // ride along in custom_str4; larger ones (Business plan: 3 slots) are
      // kept in payment_intents and read back by payfast-itn.
      const slotsStr = JSON.stringify(slots);
      if (slotsStr.length <= 255) {
        customStr4 = slotsStr;
      } else {
        needsIntent = true;
      }
    }

    if (needsIntent) {
      const { error: intentErr } = await supabase.from("payment_intents").insert({
        payment_id: paymentId,
        payment_type: paymentType,
        user_id: userId,
        member_id: memberId,
        slots: slots ?? null,
        expected_amount: expectedAmount,
      });
      if (intentErr) {
        console.error("Payment intent insert error:", intentErr);
        return new Response(JSON.stringify({ error: "Could not start the payment. Please try again." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const pfData: Record<string, string> = {
      merchant_id: merchantId,
      merchant_key: merchantKey,
      return_url: returnUrl || "",
      cancel_url: cancelUrl || "",
      notify_url: notifyUrl,
      m_payment_id: paymentId,
      amount: chargeAmount.toFixed(2),
      item_name: itemName || "Subscription",
      custom_str1: paymentType,
      custom_str2: userId,
      custom_str3: memberId,
      custom_str4: customStr4,
    };

    const paramString = Object.keys(pfData)
      .filter(k => pfData[k] !== "")
      .map(k => `${k}=${encodeURIComponent(pfData[k]).replace(/%20/g, "+")}`)
      .join("&");
    const sigInput = passphrase
      ? `${paramString}&passphrase=${encodeURIComponent(passphrase).replace(/%20/g, "+")}`
      : paramString;
    pfData.signature = md5(sigInput);

    return new Response(
      JSON.stringify({ paymentId, paymentUrl, paymentData: pfData }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error) {
    console.error("PayFast payment error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
