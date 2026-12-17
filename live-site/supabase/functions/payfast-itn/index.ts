import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.2";
import {
  AGENT_PAYMENT_TYPE,
  MIN_ZAR_PER_EUR,
  agentMonthlyPrice,
  countSlots,
  expectedEurTotal,
  isMembershipPaymentType,
  isPaidInFull,
  priceInZar,
  pricesFromRows,
  toCents,
} from "../_shared/membershipPricing.ts";
import {
  AGENT_DEPOSIT_PAYMENT_TYPE,
  itnResponseFor,
  parseAgentQuotePayload,
} from "../_shared/agentDeposit.ts";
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

    // supabase client already created above

    const startsAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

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
        if (paymentType === AGENT_PAYMENT_TYPE) {
          const price = agentMonthlyPrice(pkgRows);
          if (!price) {
            console.error(`Cannot price ${paymentType} payment ${paymentId}; refusing to activate.`);
            return new Response("Unknown price", { status: 400 });
          }
          expected = priceInZar(price, MIN_ZAR_PER_EUR);
        } else {
          const eur = expectedEurTotal(paymentType, countSlots(slotsJson), pricesFromRows(pkgRows));
          if (eur === null) {
            console.error(`Cannot price ${paymentType} payment ${paymentId}; refusing to activate.`);
            return new Response("Unknown price", { status: 400 });
          }
          expected = toCents(eur * MIN_ZAR_PER_EUR);
        }
      }
      if (!isPaidInFull(amountGross, expected)) {
        console.error(
          `Membership payment ${paymentId} (${paymentType}) underpaid: expected ${expected} ZAR, ` +
          `received ${amountGross} ZAR. Refusing to activate.`,
        );
        return new Response("Amount mismatch", { status: 400 });
      }
    }

    // Membership plans: subscription = Plan 1 Traveler, bundle = Plan 2
    // Creator, business = Business, agent = the monthly Travel Agent plan.
    // All unlock Premium. For "agent", a database trigger sets the period
    // (one month, after any month already paid).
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
        const { error } = await supabase.from("member_subscriptions").insert({
          user_id: userId,
          member_id: memberId,
          status: "active",
          plan: paymentType === "subscription" ? "premium" : paymentType,
          amount_paid: amountGross,
          currency: "ZAR",
          starts_at: startsAt,
          expires_at: expiresAt,
          payment_id: paymentId,
        });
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

    if (paymentType === AGENT_DEPOSIT_PAYMENT_TYPE) {
      // custom_str4 is `{"kind":"agent_quote","id":"<quoteId>"}`. The database
      // checks the amount against the quote's deposit, marks it paid once,
      // credits the agent's wallet and notifies both sides.
      const quoteId = parseAgentQuotePayload(slotsJson);
      if (!quoteId) {
        console.error("Agent deposit paid but no quote id in payload", paymentId);
        return new Response("OK", { status: 200 });
      }
      if (!supabase.rpc) {
        console.error("Agent deposit: database client cannot call functions");
        return new Response("Internal error", { status: 500 });
      }
      const { data: result, error: rpcErr } = await supabase.rpc("mark_agent_quote_paid", {
        _quote: quoteId,
        _payment_id: paymentId,
        _amount: amountGross,
      });
      if (rpcErr) {
        console.error("Agent deposit update error:", rpcErr);
        return new Response("Internal error", { status: 500 });
      }
      const reply = itnResponseFor(result);
      if (result === "paid") console.log("Agent deposit paid:", quoteId, "payment_id=", paymentId);
      else console.warn(`Agent deposit ${quoteId} payment_id=${paymentId}: ${result} (R${amountGross})`);
      return new Response(reply.body, { status: reply.status });
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("ITN error:", error);
    return new Response("Internal error", { status: 500 });
  }
}

Deno.serve((req: Request) => handlePayfastItn(req));
