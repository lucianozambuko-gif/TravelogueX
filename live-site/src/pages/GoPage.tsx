import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { rpc } from "@/hooks/useCreator";
import { useAuth } from "@/contexts/AuthContext";
import { logPartnerClick } from "@/hooks/useBookings";
import { getPartner, normaliseCode, readReferral, rememberReferral } from "@/lib/creatorProgram";
import { withSubId } from "@/lib/bookings";

/** A same-site page path only (the page the booking button was on). */
const referrerPath = () => {
  try {
    const r = new URL(document.referrer);
    return r.origin === window.location.origin ? r.pathname : "";
  } catch {
    return "";
  }
};

/**
 * /go/<partner>?ref=CODE&trip=ID: logs a booking click, then forwards to the partner.
 * - Blogger referral (ref): the click is logged for the blogger; if the blogger has their own
 *   Travelpayouts sub_id link the database returns it and the visitor goes there unchanged, otherwise
 *   TravelogueX's link gets an anonymous sub_id tied to the blogger (log_creator_partner_click).
 * - Signed-in member: the click is logged for their My bookings, and TravelogueX's partner link
 *   gets an anonymous sub_id so Travelpayouts can report the booking back.
 */
const GoPage = () => {
  const { partner: partnerId = "" } = useParams();
  const [params] = useSearchParams();
  const { user, isReady } = useAuth();
  const partner = getPartner(partnerId);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!partner) { setFailed(true); return; }
    if (!isReady) return; // wait to know whether a member is signed in
    const urlCode = normaliseCode(params.get("ref"));
    if (urlCode) rememberReferral(urlCode);
    const code = urlCode ?? readReferral();
    const page = referrerPath();
    const aiTripId = params.get("trip");

    let done = false;
    const go = (url?: string | null) => {
      if (done) return;
      done = true;
      window.location.replace(url && /^https:\/\//i.test(url) ? url : partner.url);
    };
    if (!code && !user) { go(); return; }

    // The older two-call logging, used if the creator-payouts database update isn't in place yet.
    const legacy = () => {
      const bloggerLink = code
        ? rpc<string | null>("log_affiliate_click", { _code: code, _partner: partner.id, _page: page }).catch(() => null)
        : Promise.resolve(null);
      const subId = user
        ? logPartnerClick(partner.id, { aiTripId, page }).catch(() => null)
        : Promise.resolve(null);
      return Promise.all([bloggerLink, subId]).then(([blogger, sub]) => blogger ?? withSubId(partner.url, sub));
    };
    // With a creator's code, one call logs the creator's click and gives the link an anonymous
    // sub_id tied to the creator (also for signed-out visitors), so their bookings can earn commission.
    const target: Promise<string> = code
      ? rpc<{ url?: string; sub_id?: string } | null>("log_creator_partner_click", {
          _code: code, _partner: partner.id, _page: page, _ai_trip: aiTripId || null,
        })
          .then((r) => r?.url ?? withSubId(partner.url, r?.sub_id ?? null))
          .catch(() => legacy())
      : legacy();

    // Never keep the traveller waiting more than 1.5s for the logging.
    const timer = window.setTimeout(() => go(), 1500);
    target.then((u) => go(u)).catch(() => go()).finally(() => window.clearTimeout(timer));
    return () => { done = true; window.clearTimeout(timer); };
  }, [partner, params, user, isReady]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background p-6 text-center font-body">
      {failed ? (
        <>
          <p className="text-foreground">That booking link isn't valid.</p>
          <Link to="/" className="text-accent underline">Back to TravelogueX</Link>
        </>
      ) : (
        <>
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
          <p className="text-sm text-muted-foreground">Taking you to {partner?.name}…</p>
        </>
      )}
    </div>
  );
};

export default GoPage;
