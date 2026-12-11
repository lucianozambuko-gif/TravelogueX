-- Partner programme: clear consent to join, co-branding as a separate opt-in, and leaving at any time.
--
-- Before this, joining was one button and co-branding a switch saved straight to the table, with no
-- record of what the member agreed to and no way to leave.
--
-- After this:
--   * Joining (and rejoining) needs the member to agree to the current terms version. The version, the
--     time and the summary they were shown are recorded.
--   * Members who joined before this must confirm the terms before Creator Studio opens again.
--   * Co-branding is turned on only through set_creator_cobranding, with its own agreement; turning it
--     off needs no agreement. The cobranding column is no longer writable from the browser.
--   * leave_creator_program() sets status 'left': links stop crediting new clicks, sign-ups and
--     payments (everything already checks status = 'active'), the public partner block disappears,
--     co-branding switches off. Earnings already recorded are still reviewed and paid to the wallet.
--   * Every agree / turn off / leave is written to partner_consents (append-only). Its details column is
--     there for later consents, such as a payout method, without another table.
--
-- Bump partner_terms_current() and PARTNER_TERMS_VERSION / COBRAND_TERMS_VERSION in
-- src/lib/partnerTerms.ts together whenever the wording members agree to changes: everyone is asked again.

-- ---------------------------------------------------------------- 1. current terms versions

CREATE OR REPLACE FUNCTION public.partner_terms_current(_programme text)
RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public
AS $$
  SELECT CASE _programme
    WHEN 'partner' THEN '2026-12-11'
    WHEN 'cobrand' THEN '2026-12-11'
  END
$$;
GRANT EXECUTE ON FUNCTION public.partner_terms_current(text) TO anon, authenticated;

-- ---------------------------------------------------------------- 2. columns on creator_profiles

ALTER TABLE public.creator_profiles
  ADD COLUMN IF NOT EXISTS terms_version text,
  ADD COLUMN IF NOT EXISTS terms_agreed_at timestamptz,
  ADD COLUMN IF NOT EXISTS cobrand_terms_version text,
  ADD COLUMN IF NOT EXISTS cobrand_agreed_at timestamptz,
  ADD COLUMN IF NOT EXISTS left_at timestamptz,
  ADD COLUMN IF NOT EXISTS left_from_status text;

ALTER TABLE public.creator_profiles DROP CONSTRAINT IF EXISTS creator_profiles_status_check;
ALTER TABLE public.creator_profiles
  ADD CONSTRAINT creator_profiles_status_check CHECK (status IN ('active', 'paused', 'suspended', 'left'));

-- Members may edit their brand name and niche directly; co-branding only through the function below.
REVOKE UPDATE ON public.creator_profiles FROM authenticated;
GRANT UPDATE (brand_name, niche) ON public.creator_profiles TO authenticated;

-- ---------------------------------------------------------------- 3. consent log

CREATE TABLE IF NOT EXISTS public.partner_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  programme text NOT NULL CHECK (programme IN ('partner', 'cobrand')),
  action text NOT NULL CHECK (action IN ('agreed', 'turned_off', 'left')),
  terms_version text,
  -- The plain-language points the member saw when they agreed, as shown on screen.
  summary text[] NOT NULL DEFAULT '{}',
  reason text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 500),
  -- Room for later consents tied to this programme (for example the payout method a member agrees to).
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_agent text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS partner_consents_member_idx ON public.partner_consents (member_id, created_at DESC);

ALTER TABLE public.partner_consents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members read their own consents" ON public.partner_consents;
CREATE POLICY "Members read their own consents" ON public.partner_consents
  FOR SELECT TO authenticated
  USING (member_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
-- No insert, update or delete from the browser: rows are written only by the functions below.
REVOKE ALL ON public.partner_consents FROM anon, authenticated;
GRANT SELECT ON public.partner_consents TO authenticated;
GRANT ALL ON public.partner_consents TO service_role;

CREATE OR REPLACE FUNCTION public.tg_partner_consents_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Consent records cannot be changed or removed';
END $$;
DROP TRIGGER IF EXISTS partner_consents_append_only ON public.partner_consents;
CREATE TRIGGER partner_consents_append_only BEFORE UPDATE ON public.partner_consents
  FOR EACH ROW EXECUTE FUNCTION public.tg_partner_consents_append_only();

-- Internal helper: writes one consent row for the signed-in member.
CREATE OR REPLACE FUNCTION public.record_partner_consent(
  _member uuid, _programme text, _action text, _version text, _summary text[], _reason text DEFAULT ''
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_headers json; v_agent text := '';
BEGIN
  BEGIN
    v_headers := current_setting('request.headers', true)::json;
    v_agent := left(COALESCE(v_headers ->> 'user-agent', ''), 300);
  EXCEPTION WHEN others THEN v_agent := '';
  END;
  INSERT INTO public.partner_consents (member_id, programme, action, terms_version, summary, reason, user_agent)
  VALUES (_member, _programme, _action, _version,
          COALESCE((SELECT array_agg(left(s, 600)) FROM unnest(_summary[1:40]) s), '{}'),
          left(COALESCE(_reason, ''), 500), v_agent);
END $$;
REVOKE ALL ON FUNCTION public.record_partner_consent(uuid, text, text, text, text[], text) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- 4. joining with consent

-- The old one-argument version let members join without agreeing to anything.
DROP FUNCTION IF EXISTS public.join_creator_program(text);

CREATE OR REPLACE FUNCTION public.join_creator_program(_code text, _terms_version text, _summary text[])
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_me uuid := public.current_member_id(); v_name text; v_base text; v_code text; i int := 0;
  v_row public.creator_profiles%ROWTYPE;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Complete your member profile first'; END IF;
  IF _terms_version IS DISTINCT FROM public.partner_terms_current('partner') THEN
    RAISE EXCEPTION 'The partner terms have changed. Reload the page to read the latest version.';
  END IF;
  IF COALESCE(array_length(_summary, 1), 0) = 0 THEN
    RAISE EXCEPTION 'Please read and agree to the partner terms first';
  END IF;

  SELECT * INTO v_row FROM public.creator_profiles WHERE member_id = v_me FOR UPDATE;

  IF FOUND THEN
    IF v_row.status = 'suspended' OR (v_row.status = 'left' AND v_row.left_from_status = 'suspended') THEN
      RAISE EXCEPTION 'Your partner account is suspended. Contact TravelogueX for help.';
    END IF;
    IF v_row.status = 'left' AND public.user_plan_rank(auth.uid()) < 2 THEN
      RAISE EXCEPTION 'Creator Studio comes with Plan 2 (Creator & Agent) or Plan 3 (Business).';
    END IF;
    -- Rejoining after leaving keeps the same code; an existing member confirming the terms stays as they are.
    UPDATE public.creator_profiles
      SET terms_version = _terms_version, terms_agreed_at = now(),
          status = CASE WHEN status = 'left' THEN COALESCE(NULLIF(left_from_status, 'left'), 'active') ELSE status END,
          left_at = NULL, left_from_status = NULL, updated_at = now()
      WHERE member_id = v_me;
    PERFORM public.record_partner_consent(v_me, 'partner', 'agreed', _terms_version, _summary);
    RETURN v_row.referral_code;
  END IF;

  IF public.user_plan_rank(auth.uid()) < 2 THEN
    RAISE EXCEPTION 'Creator Studio comes with Plan 2 (Creator & Agent) or Plan 3 (Business).';
  END IF;
  SELECT full_name INTO v_name FROM public.members WHERE id = v_me;

  v_base := lower(regexp_replace(COALESCE(NULLIF(btrim(_code), ''), v_name, 'creator'), '[^a-zA-Z0-9_]+', '', 'g'));
  IF char_length(v_base) < 3 THEN v_base := v_base || 'trx'; END IF;
  v_base := left(v_base, 20);
  IF _code IS NOT NULL AND btrim(_code) <> '' AND v_base <> lower(btrim(_code)) THEN
    RAISE EXCEPTION 'Codes can only use letters, numbers and _';
  END IF;
  v_code := v_base;
  WHILE EXISTS (SELECT 1 FROM public.creator_profiles WHERE referral_code = v_code) LOOP
    IF _code IS NOT NULL AND btrim(_code) <> '' THEN RAISE EXCEPTION 'That code is taken, try another'; END IF;
    i := i + 1; v_code := v_base || i::text;
  END LOOP;

  INSERT INTO public.creator_profiles (member_id, referral_code, brand_name, terms_version, terms_agreed_at)
  VALUES (v_me, v_code, COALESCE(v_name, ''), _terms_version, now());
  PERFORM public.record_partner_consent(v_me, 'partner', 'agreed', _terms_version, _summary);
  RETURN v_code;
END $$;
REVOKE ALL ON FUNCTION public.join_creator_program(text, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_creator_program(text, text, text[]) TO authenticated;

-- ---------------------------------------------------------------- 5. co-branding on / off

CREATE OR REPLACE FUNCTION public.set_creator_cobranding(_on boolean, _terms_version text DEFAULT NULL, _summary text[] DEFAULT '{}')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_row public.creator_profiles%ROWTYPE;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Complete your member profile first'; END IF;
  SELECT * INTO v_row FROM public.creator_profiles WHERE member_id = v_me FOR UPDATE;
  IF NOT FOUND OR v_row.status = 'left' THEN RAISE EXCEPTION 'Join the partner programme first'; END IF;

  IF _on THEN
    IF v_row.status <> 'active' THEN RAISE EXCEPTION 'Your partner account is %. Contact TravelogueX for help.', v_row.status; END IF;
    IF v_row.terms_version IS DISTINCT FROM public.partner_terms_current('partner') THEN
      RAISE EXCEPTION 'Please confirm the partner terms first';
    END IF;
    IF _terms_version IS DISTINCT FROM public.partner_terms_current('cobrand') THEN
      RAISE EXCEPTION 'The co-branding terms have changed. Reload the page to read the latest version.';
    END IF;
    IF COALESCE(array_length(_summary, 1), 0) = 0 THEN
      RAISE EXCEPTION 'Please read and agree to the co-branding terms first';
    END IF;
    UPDATE public.creator_profiles
      SET cobranding = true, cobrand_terms_version = _terms_version, cobrand_agreed_at = now(), updated_at = now()
      WHERE member_id = v_me;
    PERFORM public.record_partner_consent(v_me, 'cobrand', 'agreed', _terms_version, _summary);
  ELSIF v_row.cobranding THEN
    UPDATE public.creator_profiles SET cobranding = false, updated_at = now() WHERE member_id = v_me;
    PERFORM public.record_partner_consent(v_me, 'cobrand', 'turned_off', v_row.cobrand_terms_version, '{}');
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_creator_cobranding(boolean, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_creator_cobranding(boolean, text, text[]) TO authenticated;

-- ---------------------------------------------------------------- 6. leaving

CREATE OR REPLACE FUNCTION public.leave_creator_program(_reason text DEFAULT '')
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_row public.creator_profiles%ROWTYPE;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Complete your member profile first'; END IF;
  SELECT * INTO v_row FROM public.creator_profiles WHERE member_id = v_me FOR UPDATE;
  IF NOT FOUND OR v_row.status = 'left' THEN RETURN; END IF;

  UPDATE public.creator_profiles
    SET status = 'left', left_from_status = v_row.status, left_at = now(), cobranding = false, updated_at = now()
    WHERE member_id = v_me;
  IF v_row.cobranding THEN
    PERFORM public.record_partner_consent(v_me, 'cobrand', 'turned_off', v_row.cobrand_terms_version, '{}', 'Left the partner programme');
  END IF;
  PERFORM public.record_partner_consent(v_me, 'partner', 'left', v_row.terms_version, '{}', _reason);
END $$;
REVOKE ALL ON FUNCTION public.leave_creator_program(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_creator_program(text) TO authenticated;

-- ---------------------------------------------------------------- 7. admins

-- Admins pause, suspend or reactivate a partner, but cannot put back someone who left:
-- only the member can rejoin, by agreeing to the terms again.
CREATE OR REPLACE FUNCTION public.admin_set_creator_status(_creator uuid, _status text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF _status NOT IN ('active', 'paused', 'suspended') THEN RAISE EXCEPTION 'Unknown status %', _status; END IF;
  IF EXISTS (SELECT 1 FROM public.creator_profiles WHERE member_id = _creator AND status = 'left') THEN
    RAISE EXCEPTION 'This member left the partner programme. Only they can rejoin.';
  END IF;
  UPDATE public.creator_profiles SET status = _status, updated_at = now() WHERE member_id = _creator;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_set_creator_status(uuid, text) TO authenticated;

DROP FUNCTION IF EXISTS public.admin_list_creators();
CREATE FUNCTION public.admin_list_creators()
RETURNS TABLE (
  member_id uuid, full_name text, referral_code text, status text, created_at timestamptz, info jsonb, clicks_30d bigint,
  terms_version text, terms_agreed_at timestamptz, left_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT c.member_id, m.full_name, c.referral_code, c.status, c.created_at, public.creator_tier_info(c.member_id),
           (SELECT count(*) FROM public.affiliate_clicks a WHERE a.creator_id = c.member_id AND a.created_at >= now() - interval '30 days'),
           c.terms_version, c.terms_agreed_at, c.left_at
    FROM public.creator_profiles c JOIN public.members m ON m.id = c.member_id
    ORDER BY c.created_at DESC;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_list_creators() TO authenticated;
