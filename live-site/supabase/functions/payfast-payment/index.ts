import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import {
  AGENT_PAYMENT_TYPE,
  FALLBACK_ZAR_PER_EUR,
  agentMonthlyPrice,
  countSlots,
  expectedZarTotal,
  fetchZarPerEur,
  isMembershipPaymentType,
  needsEurRate,
  priceInZar,
} from "../_shared/membershipPricing.ts";
import { fetchEurRates, sessionZarPrice } from "../_shared/consultancyPayment.ts";

/** Advertising orders, priced and settled by the database (create_ad_order, settle_ad_order). */
const AD_PAYMENT_TYPE = "ad";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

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
      ad,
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

    if (!merchantId || !merchantKey) {
      return new Response(
        JSON.stringify({ error: "Card payments aren't switched on yet. Please contact support from your dashboard." }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const paymentUrl = mode === "production" ? PAYFAST_LIVE_URL : PAYFAST_SANDBOX_URL;
    const notifyUrl = `${supabaseUrl}/functions/v1/payfast-itn`;
    const paymentId = crypto.randomUUID();

    // Membership plans and priority slots are priced here, from the
    // subscription_packages table, never from the amount the browser sends.
    // The expected amount is saved with the payment so payfast-itn can refuse
    // to activate anything PayFast settled for less.
    // TravelogueX only takes payment for its own products: plans, priority slots
    // and ads. Members never pay each other here (19 Dec 2026).
    if (paymentType !== AD_PAYMENT_TYPE && paymentType !== AGENT_PAYMENT_TYPE && !isMembershipPaymentType(paymentType) && paymentType !== "consultancy_session") {
      return new Response(
        JSON.stringify({ error: "TravelogueX only takes payment for its own plans. Members arrange any other payment directly." }),
        { status: 410, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    let chargeAmount = Number(amount);
    let expectedAmount: number | null = null;
    // Ads: the database prices the order, checks the ad is approved and has a free
    // place, and keeps the order in ad_orders. The payer comes from the sign-in
    // token, not from the request body.
    let adOrder: { item_name: string; member_id: string; user_id: string } | null = null;
    if (paymentType === AD_PAYMENT_TYPE) {
      const jsonError = (message: string, status: number) =>
        new Response(JSON.stringify({ error: message }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: authData, error: authErr } = await supabase.auth.getUser(token);
      if (authErr || !authData?.user) return jsonError("Please sign in to pay for the ad.", 401);
      if (!isUuid(ad?.id)) return jsonError("Missing ad.", 400);
      const { data: rows, error: orderErr } = await supabase.rpc("create_ad_order", {
        _payment: paymentId,
        _ad: ad.id,
        _user: authData.user.id,
        _model: String(ad.model ?? ""),
        _weeks: Math.trunc(Number(ad.weeks)) || 0,
        _clicks: Math.trunc(Number(ad.clicks)) || 0,
      });
      const order = rows?.[0];
      if (orderErr || !order) return jsonError(orderErr?.message ?? "Could not start the payment. Please try again.", 400);
      adOrder = { item_name: order.item_name, member_id: order.member_id, user_id: authData.user.id };
      chargeAmount = Number(order.amount);
    } else if (paymentType === AGENT_PAYMENT_TYPE) {
      // Monthly Travel Agent plan: only for members with the Travel Agent
      // portal, priced from its own row (ZAR or EUR), one month per payment.
      const jsonError = (message: string, status: number) =>
        new Response(JSON.stringify({ error: message }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      const { data: agentMember } = await supabase
        .from("members")
        .select("id, user_id, profile_category")
        .eq("id", memberId)
        .maybeSingle();
      if (!agentMember || agentMember.user_id !== userId || agentMember.profile_category !== "travel_agent") {
        return jsonError("The Travel Agent plan is for members with a Travel Agent account.", 403);
      }
      const { data: pkgRows, error: pkgErr } = await supabase
        .from("subscription_packages")
        .select("package_type, price, currency, is_active")
        .eq("package_type", AGENT_PAYMENT_TYPE);
      const price = pkgErr ? null : agentMonthlyPrice(pkgRows);
      if (!price) return jsonError("The monthly Travel Agent plan isn't on sale yet.", 400);
      let zarPerEur = 1;
      if (price.currency === "EUR") {
        const liveRate = await fetchZarPerEur();
        const storedRate = Number(settingsMap.eur_zar_rate);
        zarPerEur = liveRate ?? (Number.isFinite(storedRate) && storedRate > 0 ? storedRate : FALLBACK_ZAR_PER_EUR);
      }
      expectedAmount = priceInZar(price, zarPerEur);
      chargeAmount = expectedAmount;
    } else if (isMembershipPaymentType(paymentType)) {
      // Each package is priced in its own row's currency: rand for every plan
      // and slot since 22 Dec 2026. Only an EUR-priced row needs the rate.
      const { data: pkgRows, error: pkgErr } = await supabase
        .from("subscription_packages")
        .select("package_type, price, currency, is_active")
        .eq("is_active", true);
      let zarPerEur = 1;
      if (!pkgErr && needsEurRate(pkgRows)) {
        const liveRate = await fetchZarPerEur();
        const storedRate = Number(settingsMap.eur_zar_rate);
        zarPerEur = liveRate ?? (Number.isFinite(storedRate) && storedRate > 0 ? storedRate : FALLBACK_ZAR_PER_EUR);
      }
      const zarTotal = pkgErr ? null : expectedZarTotal(paymentType, countSlots(slots), pkgRows, zarPerEur);
      if (zarTotal === null) {
        console.error("Could not price membership payment:", paymentType, pkgErr);
        return new Response(JSON.stringify({ error: "Could not work out the price. Please try again." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      expectedAmount = zarTotal;
      if (!Number.isFinite(chargeAmount) || Math.abs(chargeAmount - expectedAmount) > expectedAmount * 0.05) {
        console.warn(
          `Browser amount ${amount} differs from server price ${expectedAmount} ZAR for ${paymentType}; charging the server price.`,
        );
      }
      chargeAmount = expectedAmount;
    }

    const itemNameOut = adOrder?.item_name ?? (itemName || "Subscription");
    const memberIdOut = adOrder?.member_id ?? memberId;
    // Consultancy sessions: the signed-in client pays the session's booked
    // rate, converted to ZAR here. The amount from the browser is ignored and
    // the expected amount is saved so payfast-itn can refuse an underpayment.
    let sessionIntent = false;
    if (paymentType === "consultancy_session") {
      const jsonError = (message: string, status: number) =>
        new Response(JSON.stringify({ error: message }), {
          status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      // No payments between members on TravelogueX (18 Dec 2026): advice
      // sessions are agreed and paid directly between the two members.
      const consultancyPaymentsClosed = true;
      if (consultancyPaymentsClosed) {
        return jsonError(
          "Advice sessions are arranged directly with the member. TravelogueX takes no payments between members.",
          410,
        );
      }
      if (!isUuid(consultancySessionId)) return jsonError("Missing session.", 400);
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
      const { data: authData, error: authErr } = await supabase.auth.getUser(token);
      const caller = authData?.user;
      if (authErr || !caller) return jsonError("Please sign in to pay for the session.", 401);
      const { data: session, error: sessionErr } = await supabase
        .from("consultancy_sessions")
        .select("id, client_user_id, rate, currency, status, paid_at")
        .eq("id", consultancySessionId)
        .maybeSingle();
      if (sessionErr || !session) return jsonError("Session not found.", 400);
      if (session.client_user_id !== caller.id) return jsonError("This session was booked by someone else.", 403);
      if (session.status !== "pending" || session.paid_at) return jsonError("This session is no longer waiting for payment.", 400);
      const zar = sessionZarPrice(Number(session.rate), String(session.currency ?? "EUR"), await fetchEurRates());
      if (zar === null || zar <= 0) return jsonError("Could not work out the price. Please try again.", 400);
      if (Number.isFinite(chargeAmount) && Math.abs(chargeAmount - zar) > zar * 0.05) {
        console.warn(`Browser amount ${amount} differs from session price ${zar} ZAR; charging the session price.`);
      }
      chargeAmount = zar;
      expectedAmount = zar;
      sessionIntent = true;
    }

    // custom_str4 carries the priority slots payload.
    let customStr4 = "";
    let needsIntent = expectedAmount !== null || sessionIntent;
    if (paymentType === "consultancy_session" && consultancySessionId) {
      customStr4 = JSON.stringify({ kind: "consultancy", id: consultancySessionId });
    } else if (slots && !adOrder) {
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
        member_id: memberIdOut,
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
      item_name: itemNameOut,
      custom_str1: paymentType,
      custom_str2: adOrder?.user_id ?? userId,
      custom_str3: memberIdOut,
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
      JSON.stringify({ error: error instanceof Error ? error.message : "Payment could not be started" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500 }
    );
  }
});
