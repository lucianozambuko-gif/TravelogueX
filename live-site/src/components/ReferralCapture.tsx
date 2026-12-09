import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { rpc } from "@/hooks/useCreator";
import { useAuth } from "@/contexts/AuthContext";
import { markReferralClaimed, readReferral, referralClaimedBy, rememberReferral } from "@/lib/creatorProgram";

/**
 * Remembers a blogger's ?ref=CODE from any page, and once the visitor is a signed-in member,
 * links them to that blogger (claim_creator_referral only accepts members who joined in the
 * last 30 days, and never the blogger themselves). Renders nothing.
 */
const ReferralCapture = () => {
  const { search } = useLocation();
  const { user } = useAuth();
  const tried = useRef<string | null>(null);

  useEffect(() => {
    const ref = new URLSearchParams(search).get("ref");
    if (ref) rememberReferral(ref);
  }, [search]);

  useEffect(() => {
    if (!user) return;
    const code = readReferral();
    if (!code || referralClaimedBy(user.id)) return;
    const attempt = `${user.id}:${code}:${search}`;
    if (tried.current === attempt) return;
    tried.current = attempt;
    rpc<boolean>("claim_creator_referral", { _code: code })
      .then((ok) => { if (ok === true) markReferralClaimed(user.id); })
      .catch(() => { /* not a member yet: try again on the next page */ });
  }, [user, search]);

  return null;
};

export default ReferralCapture;
