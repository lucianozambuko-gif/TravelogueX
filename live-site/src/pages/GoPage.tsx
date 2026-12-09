import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { rpc } from "@/hooks/useCreator";
import { getPartner, normaliseCode, readReferral, rememberReferral } from "@/lib/creatorProgram";

/**
 * /go/<partner>?ref=CODE: logs a booking click for the blogger who shared the link, then
 * forwards to the partner. If the blogger has their own Travelpayouts sub_id link the
 * database returns it; otherwise the visitor goes to TravelogueX's partner link.
 */
const GoPage = () => {
  const { partner: partnerId = "" } = useParams();
  const [params] = useSearchParams();
  const partner = getPartner(partnerId);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!partner) { setFailed(true); return; }
    const urlCode = normaliseCode(params.get("ref"));
    if (urlCode) rememberReferral(urlCode);
    const code = urlCode ?? readReferral();
    let done = false;
    const go = (url?: string | null) => {
      if (done) return;
      done = true;
      window.location.replace(url && /^https:\/\//i.test(url) ? url : partner.url);
    };
    if (!code) { go(); return; }
    // Never keep the traveller waiting more than 1.5s for the log.
    const timer = window.setTimeout(() => go(), 1500);
    rpc<string | null>("log_affiliate_click", { _code: code, _partner: partner.id, _page: document.referrer.slice(0, 300) })
      .then((url) => go(url))
      .catch(() => go())
      .finally(() => window.clearTimeout(timer));
  }, [partner, params]);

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
