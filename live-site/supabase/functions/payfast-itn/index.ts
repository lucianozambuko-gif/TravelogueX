import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import {
  AGENT_PAYMENT_TYPE,
  MIN_ZAR_PER_EUR,
  countSlots,
  expectedZarTotal,
  isMembershipPaymentType,
  isPaidInFull,
  packageForPayment,
} from "../_shared/membershipPricing.ts";
import { legacySessionFloor } from "../_shared/consultancyPayment.ts";

export function md5(input: string): string {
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

/**
 * Minimal subset of the Supabase JS client used by the ITN handler.
 * Exported so tests can inject a stub and assert the exact insert/update
 * calls that get issued for each ITN delivery.
 */
export interface ItnSupabaseClient {
  from: (table: string) => any;
  rpc?: (fn: string, args: Record<string, unknown>) => any;
}

export interface HandleItnDeps {
  /** Override the supabase client (defaults to the real service-role client). */
  supabaseClient?: ItnSupabaseClient;
  /** Override the passphrase (defaults to DB / env lookup). */
  passphraseOverride?: string;
}

export async function handlePayfastItn(
  req: Request,
  deps: HandleItnDeps = {},
): Promise<Response> {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  try {
    const body = await req.text();
    const params = new URLSearchParams(body);
    const pfData: Record<string, string> = {};
    params.forEach((value, key) => { pfData[key] = value; });

    console.log("PayFast ITN received:", JSON.stringify(pfData));

    const supabase = deps.supabaseClient ?? (() => {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      return createClient(supabaseUrl, serviceRoleKey);
    })();

    // Read passphrase from DB first, fall back to env
    const { data: dbSettings } = await supabase
      .from("payment_settings")
      .select("setting_key, setting_value");

    const settingsMap: Record<string, string> = {};
    if (dbSettings) {
      dbSettings.forEach((row: any) => { settingsMap[row.setting_key] = row.setting_value; });
    }

    const passphrase = deps.passphraseOverride
      ?? settingsMap.passphrase
      ?? Deno.env.get("PAYFAST_PASSPHRASE")
      ?? "";

    // Without a passphrase the signature is only a hash of the message itself, so
    // anyone could send a fake "paid" message and get a plan or an ad for free.
    if (!passphrase) {
      console.error("No PayFast passphrase is set; refusing the payment message.");
      return new Response("Passphrase not configured", { status: 503 });
    }

    // Verify signature
    const sigString = Object.keys(pfData)
      .filter(k => k !== "signature" && pfData[k] !== "")
      .map(k => `${k}=${encodeURIComponent(pfData[k]).replace(/%20/g, "+")}`)
      .join("&");
    const sigInput = passphrase
      ? `${sigString}&passphrase=${encodeURIComponent(passphrase).replace(/%20/g, "+")}`
      : sigString;
    const expectedSig = md5(sigInput);

    if (expectedSig !== pfData.signature) {
      console.error("Invalid PayFast signature");
      return new Response("Invalid signature", { status: 400 });
    }

    if (pfData.payment_status !== "COMPLETE") {
      console.log(`Payment not complete: ${pfData.payment_status}`);
      return new Response("OK", { status: 200 });
    }

    const paymentType = pfData.custom_str1;
    const userId = pfData.custom_str2;
    const memberId = pfData.custom_str3;
    let slotsJson = pfData.custom_str4;
    const paymentId = pfData.m_payment_id;
    const amountGross = parseFloat(pfData.amount_gross);

    // Ads: the database checks the amount, switches the ad on and ignores repeats.
    if (paymentType === "ad") {
      const { data: outcome, error: adErr } = await supabase.rpc!("settle_ad_order", {
        _payment: paymentId,
        _amount: amountGross,
        _reference: pfData.pf_payment_id ?? "",
      });
      if (adErr) {
        console.error("Ad payment error:", adErr);
        return new Response("Internal error", { status: 500 });
      }
      console.log(`Ad payment ${paymentId}: ${outcome}`);
      if (outcome === "underpaid") return new Response("Amount mismatch", { status: 400 });
      if (outcome === "unknown") return new Response("Unknown order", { status: 400 });
      return new Response("OK", { status: 200 });
    }

    // supabase client already created above

    const startsAt = new Date().toISOString();
    // How long the purchase lasts comes from its package's duration_days
    // (365 for Plan 1: Traveler, 30 for the monthly plans and extra slots).
    // For plans, a database trigger also starts a new period after any period
    // of the same plan already paid; slots bought with a plan end with it.
    let durationDays = 365;
    if (isMembershipPaymentType(paymentType)) {
      const { data: durRow } = await supabase
        .from("subscription_packages")
        .select("duration_days")
        .eq("package_type", packageForPayment(paymentType))
        .maybeSingle();
      const d = Number(durRow?.duration_days);
      if (Number.isFinite(d) && d > 0) durationDays = d;
    }
    let expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    if (isMembershipPaymentType(paymentType)) {
      // payfast-payment saves each membership payment in payment_intents with
      // the amount it priced on the server, plus any slots that don't fit in
      // PayFast's 255-character custom_str4 (e.g. the Business plan's 3 slots).
      const { data: intent, error: intentErr } = await supabase
        .from("payment_intents")
        .select("slots, expected_amount")
        .eq("payment_id", paymentId)
        .maybeSingle();
      if (intentErr) {
        console.error("Payment intent lookup error:", intentErr);
        return new Response("Internal error", { status: 500 });
      }
      if (!slotsJson && intent?.slots) slotsJson = JSON.stringify(intent.slots);

      // Never activate a plan or slots that PayFast settled for less than
      // the price. Payments started before expected amounts were saved are
      // checked against the package price at a deliberately low rate.
      let expected = Number(intent?.expected_amount);
      if (!(Number.isFinite(expected) && expected > 0)) {
        const { data: pkgRows, error: pkgErr } = await supabase
          .from("subscription_packages")
          .select("package_type, price, currency, is_active")
          .eq("is_active", true);
        if (pkgErr) {
          console.error("Package price lookup error:", pkgErr);
          return new Response("Internal error", { status: 500 });
        }
        const zar = expectedZarTotal(paymentType, countSlots(slotsJson), pkgRows, MIN_ZAR_PER_EUR);
        if (zar === null) {
          console.error(`Cannot price ${paymentType} payment ${paymentId}; refusing to activate.`);
          return new Response("Unknown price", { status: 400 });
        }
        expected = zar;
      }
      if (!isPaidInFull(amountGross, expected)) {
        console.error(
          `Membership payment ${paymentId} (${paymentType}) underpaid: expected ${expected} ZAR, ` +
          `received ${amountGross} ZAR. Refusing to activate.`,
        );
        return new Response("Amount mismatch", { status: 400 });
      }
    }

    // Membership plans: subscription = Plan 1 Traveler (yearly), bundle =
    // Plan 2 Creator, business = Plan 3 Business and agent = Plan 4 Travel
    // Agent (all monthly). All unlock Premium. A database trigger sets each
    // period from the package's duration_days, after any period of the same
    // plan already paid.
    if (paymentType === "subscription" || paymentType === "bundle" || paymentType === "business" ||
        paymentType === AGENT_PAYMENT_TYPE) {
      // ── Idempotency guard ──────────────────────────────────────────────
      // PayFast retries ITNs on any non-200 response and occasionally
      // delivers the same successful event twice. Before inserting we
      // check whether a member_subscriptions row already exists for this
      // payment_id (the m_payment_id we generated when creating the
      // checkout). If it does, we treat the ITN as a no-op.
      const { data: existingSub, error: existingSubErr } = await supabase
        .from("member_subscriptions")
        .select("id, user_id, member_id")
        .eq("payment_id", paymentId)
        .limit(1);

      if (existingSubErr) {
        console.error("Subscription idempotency lookup error:", existingSubErr);
        return new Response("Internal error", { status: 500 });
      }

      if (existingSub && existingSub.length > 0) {
        console.log(
          `Subscription already activated for payment_id=${paymentId} ` +
          `(member=${existingSub[0].member_id}); ignoring duplicate ITN`,
        );
      } else {
        const { data: inserted, error } = await supabase.from("member_subscriptions").insert({
          user_id: userId,
          member_id: memberId,
          status: "active",
          plan: paymentType === "subscription" ? "premium" : paymentType,
          amount_paid: amountGross,
          currency: "ZAR",
          starts_at: startsAt,
          expires_at: expiresAt,
          payment_id: paymentId,
        }).select("expires_at").maybeSingle();
        // Slots bought with Plan 2 or 3 end when the plan's period ends.
        if (!error && inserted?.expires_at) expiresAt = inserted.expires_at;
        if (error) {
          // If a concurrent ITN raced us and inserted first, a unique-ish
          // duplicate (same payment_id) may surface here — treat as success.
          console.error("Subscription insert error:", error);
          return new Response("Internal error", { status: 500 });
        }
        console.log("Subscription activated:", memberId, "payment_id=", paymentId);
      }
    }

    if (paymentType === "priority" || paymentType === "bundle" || paymentType === "business") {
      if (slotsJson) {
        try {
          // Idempotency guard for priority slots: the ITN may carry many
          // slots, but they all share the same payment_id. If ANY priority
          // row already exists for this payment_id we assume the whole
          // batch was processed and skip.
          const { data: existingPriority, error: existingPrioErr } = await supabase
            .from("priority_subscriptions")
            .select("id")
            .eq("payment_id", paymentId)
            .limit(1);

          if (existingPrioErr) {
            console.error("Priority idempotency lookup error:", existingPrioErr);
            return new Response("Internal error", { status: 500 });
          }

          if (existingPriority && existingPriority.length > 0) {
            console.log(
              `Priority slots already activated for payment_id=${paymentId}; ` +
              `ignoring duplicate ITN`,
            );
          } else {
            const slots = JSON.parse(slotsJson);
            for (const slot of slots) {
              const { error } = await supabase.from("priority_subscriptions").insert({
                member_id: memberId,
                countries: slot.countries || [],
                classifications: slot.classifications || [],
                amount_paid: amountGross / (slots.length || 1),
                currency: "ZAR",
                starts_at: startsAt,
                expires_at: expiresAt,
                payment_id: paymentId,
              });
              if (error) console.error("Priority insert error:", error);
            }
            console.log("Priority slots activated:", memberId, "payment_id=", paymentId);
          }
        } catch (e) {
          console.error("Slots parse error:", e);
        }
      }
    }

    if (paymentType === "consultancy_session") {
      // custom_str4 is `{"kind":"consultancy","id":"<sessionId>"}`.
      let sessionId: string | null = null;
      if (slotsJson) {
        try {
          const parsed = JSON.parse(slotsJson);
          if (parsed && parsed.kind === "consultancy" && typeof parsed.id === "string") {
            sessionId = parsed.id;
          }
        } catch (e) {
          console.error("Consultancy session payload parse error:", e);
        }
      }
      if (!sessionId) {
        console.error("Consultancy session paid but no sessionId in payload");
        return new Response("OK", { status: 200 });
      }

      // Idempotency + validation: load the row first and bail out cleanly
      // if PayFast retries an ITN we've already processed, if the session
      // has been cancelled, or if the gross amount doesn't match.
      const { data: existing, error: loadErr } = await supabase
        .from("consultancy_sessions")
        .select("id, status, rate, currency, payment_id, paid_at, member_id, client_user_id")
        .eq("id", sessionId)
        .maybeSingle();

      if (loadErr) {
        console.error("Consultancy session lookup error:", loadErr);
        return new Response("Internal error", { status: 500 });
      }
      if (!existing) {
        console.error("Consultancy session not found:", sessionId);
        return new Response("OK", { status: 200 });
      }
      if (existing.status === "paid" || existing.paid_at) {
        // Already processed — common case when PayFast retries an ITN.
        // If the same paymentId already wrote it, that's fine; otherwise
        // log a warning so admins can investigate duplicate webhooks.
        if (existing.payment_id && existing.payment_id !== paymentId) {
          console.warn(
            `Consultancy session ${sessionId} already paid with payment_id=` +
            `${existing.payment_id}; ignoring duplicate ITN payment_id=${paymentId}`,
          );
        } else {
          console.log(`Consultancy session ${sessionId} already marked paid; ignoring duplicate ITN`);
        }
        return new Response("OK", { status: 200 });
      }
      if (existing.status === "cancelled" || existing.status === "refunded") {
        console.warn(`Consultancy session ${sessionId} is ${existing.status}; refusing to mark paid`);
        return new Response("OK", { status: 200 });
      }

      // Refuse to mark the session paid when PayFast settled less than its
      // price. payfast-payment saves the ZAR price it charged in
      // payment_intents; payments started before that fall back to a floor
      // (the full rate for ZAR sessions, 75% of a fallback conversion for
      // other currencies) so a token payment can't book a session.
      const { data: sessionIntent, error: sessionIntentErr } = await supabase
        .from("payment_intents")
        .select("expected_amount")
        .eq("payment_id", paymentId)
        .maybeSingle();
      if (sessionIntentErr) {
        console.error("Consultancy payment intent lookup error:", sessionIntentErr);
        return new Response("Internal error", { status: 500 });
      }
      let sessionExpected = Number(sessionIntent?.expected_amount);
      if (!(Number.isFinite(sessionExpected) && sessionExpected > 0)) {
        const floor = legacySessionFloor(Number(existing.rate), String(existing.currency ?? "EUR"));
        if (floor === null) {
          console.error(`Cannot price consultancy session ${sessionId} (${existing.rate} ${existing.currency}); refusing to mark paid.`);
          return new Response("Unknown price", { status: 400 });
        }
        sessionExpected = floor;
      }
      if (!isPaidInFull(amountGross, sessionExpected)) {
        console.error(
          `Consultancy session ${sessionId} underpaid: expected ${sessionExpected} ZAR, ` +
          `received ${amountGross} ZAR. Refusing to mark paid.`,
        );
        return new Response("Amount mismatch", { status: 400 });
      }

      // Conditional update: only flip to paid if the row is still pending
      // AND no payment_id has been written yet. This is the database-level
      // idempotency lock: a second concurrent ITN will match 0 rows.
      const { data: updated, error: updateErr } = await supabase
        .from("consultancy_sessions")
        .update({
          status: "paid",
          payment_id: paymentId,
          paid_at: startsAt,
        })
        .eq("id", sessionId)
        .eq("status", "pending")
        .is("paid_at", null)
        .select("id");

      if (updateErr) {
        console.error("Consultancy session update error:", updateErr);
        return new Response("Internal error", { status: 500 });
      }
      if (!updated || updated.length === 0) {
        console.log(`Consultancy session ${sessionId} could not be claimed (race?); already finalized`);
      } else {
        console.log("Consultancy session marked paid:", sessionId);
      }
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("ITN error:", error);
    return new Response("Internal error", { status: 500 });
  }
}

Deno.serve((req: Request) => handlePayfastItn(req));
