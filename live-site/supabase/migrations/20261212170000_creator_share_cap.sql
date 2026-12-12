-- 12 Dec 2026: a creator's share is never more than 60%, co-branding included.
-- Before this, Elite (60%) plus the co-branding bonus (5 points) came to 65%.
-- The wording members agree to changed, so both terms versions move to 2026-12-12
-- (matches PARTNER_TERMS_VERSION / COBRAND_TERMS_VERSION in src/lib/partnerTerms.ts).

CREATE OR REPLACE FUNCTION public.partner_terms_current(_programme text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT CASE _programme
    WHEN 'partner' THEN '2026-12-12'
    WHEN 'cobrand' THEN '2026-12-12'
  END
$$;

CREATE OR REPLACE FUNCTION public.creator_tier_info(_creator uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_verified bigint; v_unverified bigint; v_community bigint; v_reach bigint;
  v_revenue numeric; v_reach_tier int; v_rev_tier int; v_tier int; v_cobrand boolean; v_pct numeric;
  reach_min bigint[] := ARRAY[0, 5000, 50000, 250000];
  rev_min numeric[] := ARRAY[0, 1000, 5000, 20000];
  base_pct numeric[] := ARRAY[30, 40, 50, 60];
  names text[] := ARRAY['Starter', 'Rising', 'Pro', 'Elite'];
BEGIN
  SELECT COALESCE(sum(followers) FILTER (WHERE verified), 0), COALESCE(sum(followers) FILTER (WHERE NOT verified), 0)
    INTO v_verified, v_unverified FROM public.creator_social_accounts WHERE member_id = _creator;
  SELECT count(*) INTO v_community FROM public.creator_referrals WHERE creator_id = _creator;
  SELECT COALESCE(sum(gross_amount), 0) INTO v_revenue FROM public.affiliate_commissions
    WHERE creator_id = _creator AND status NOT IN ('rejected', 'reversed') AND created_at >= now() - interval '90 days';
  SELECT cobranding INTO v_cobrand FROM public.creator_profiles WHERE member_id = _creator;

  v_reach := v_verified + 10 * v_community;
  v_reach_tier := CASE WHEN v_reach >= reach_min[4] THEN 4 WHEN v_reach >= reach_min[3] THEN 3
                       WHEN v_reach >= reach_min[2] THEN 2 ELSE 1 END;
  v_rev_tier := CASE WHEN v_revenue >= rev_min[4] THEN 4 WHEN v_revenue >= rev_min[3] THEN 3
                     WHEN v_revenue >= rev_min[2] THEN 2 ELSE 1 END;
  v_tier := LEAST(v_reach_tier, v_rev_tier);
  v_pct := LEAST(base_pct[v_tier] + CASE WHEN COALESCE(v_cobrand, false) THEN 5 ELSE 0 END, 60);

  RETURN jsonb_build_object(
    'verified_followers', v_verified,
    'unverified_followers', v_unverified,
    'community_members', v_community,
    'reach', v_reach,
    'revenue_90d', v_revenue,
    'reach_tier', v_reach_tier,
    'revenue_tier', v_rev_tier,
    'tier', v_tier,
    'tier_name', names[v_tier],
    'base_pct', base_pct[v_tier],
    'cobranding', COALESCE(v_cobrand, false),
    'share_pct', v_pct,
    'next_tier_name', CASE WHEN v_tier < 4 THEN names[v_tier + 1] END,
    'next_reach_needed', CASE WHEN v_tier < 4 THEN GREATEST(reach_min[v_tier + 1] - v_reach, 0) END,
    'next_revenue_needed', CASE WHEN v_tier < 4 THEN GREATEST(rev_min[v_tier + 1] - v_revenue, 0) END
  );
END $$;
