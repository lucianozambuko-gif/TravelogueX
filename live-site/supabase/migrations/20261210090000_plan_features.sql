-- Make every membership-plan feature real and enforce it in the database (2026-12-10).
--   Plan 1 Traveler        (member_subscriptions.plan 'premium' or NULL)  rank 1
--   Plan 2 Creator & Agent (plan 'bundle')                                rank 2
--   Plan 3 Business        (plan 'business')                              rank 3
-- Admins count as rank 3.

-- ------------------------------------------------------------ 1. plan helpers

CREATE OR REPLACE FUNCTION public.plan_rank(_plan text)
RETURNS int LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE _plan WHEN 'business' THEN 3 WHEN 'bundle' THEN 2 WHEN 'premium' THEN 1 ELSE 0 END
$$;

-- Plan bought (or admin), without the free trial.
CREATE OR REPLACE FUNCTION public.user_paid_rank(p_user uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(
    CASE WHEN p_user IS NOT NULL AND public.has_role(p_user, 'admin') THEN 3 ELSE 0 END,
    COALESCE((
      SELECT max(public.plan_rank(COALESCE(s.plan, 'premium')))
      FROM public.member_subscriptions s
      WHERE s.user_id = p_user AND s.status = 'active' AND s.expires_at >= now()
    ), 0)
  )
$$;

-- 7-day free trial of every plan feature, counted from when the member profile
-- was created. The app reminds members to pay from day 6.
CREATE OR REPLACE FUNCTION public.trial_ends_at(p_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT min(m.created_at) + interval '7 days' FROM public.members m WHERE m.user_id = p_user
$$;

-- The plan that matches a member's portal (locked at sign-up):
--   Traveler -> 1, Travel Blogger / Travel Agent -> 2, Tourism Company -> 3.
CREATE OR REPLACE FUNCTION public.portal_plan_rank(p_user uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(max(CASE m.profile_category
    WHEN 'tourism_company' THEN 3
    WHEN 'travel_blogger' THEN 2
    WHEN 'travel_agent' THEN 2
    ELSE 1 END), 1)
  FROM public.members m WHERE m.user_id = p_user
$$;

-- Effective plan rank: the plan bought, or the portal's plan during the free week.
CREATE OR REPLACE FUNCTION public.user_plan_rank(p_user uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(
    public.user_paid_rank(p_user),
    CASE WHEN public.trial_ends_at(p_user) > now() THEN public.portal_plan_rank(p_user) ELSE 0 END
  )
$$;
REVOKE EXECUTE ON FUNCTION public.portal_plan_rank(uuid) FROM PUBLIC, anon, authenticated;

-- The portal (account type) is chosen once at sign-up. Only an admin can change it.
CREATE OR REPLACE FUNCTION public.tg_members_lock_portal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF OLD.profile_category IS NOT NULL
     AND NEW.profile_category IS DISTINCT FROM OLD.profile_category
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Your account type is fixed once you sign up. Contact support if it needs changing.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS members_lock_portal ON public.members;
CREATE TRIGGER members_lock_portal BEFORE UPDATE OF profile_category ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.tg_members_lock_portal();
REVOKE EXECUTE ON FUNCTION public.user_paid_rank(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trial_ends_at(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.user_plan_rank(uuid) FROM PUBLIC, anon, authenticated;

-- Premium (Plan 1+) now includes the free trial. Used by groups, messaging and the screens.
-- is_premium_user_id() (AI Trip Builder) stays paid-only: during the trial the AI
-- builder keeps its 2 free full plans, so new accounts can't be used for unlimited AI.
CREATE OR REPLACE FUNCTION public.is_premium_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.user_plan_rank(auth.uid()) >= 1
$$;

-- What the screens show about the trial.
CREATE OR REPLACE FUNCTION public.my_trial_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'trial_ends_at', public.trial_ends_at(auth.uid()),
    'in_trial', COALESCE(public.trial_ends_at(auth.uid()) > now(), false) AND public.user_paid_rank(auth.uid()) = 0,
    'paid', public.user_paid_rank(auth.uid()) > 0,
    'trial_plan', CASE public.portal_plan_rank(auth.uid()) WHEN 3 THEN 'business' WHEN 2 THEN 'bundle' ELSE 'premium' END
  )
$$;
GRANT EXECUTE ON FUNCTION public.my_trial_status() TO authenticated;

-- The signed-in member's plan: 'premium' | 'bundle' | 'business' | NULL.
CREATE OR REPLACE FUNCTION public.my_plan()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE public.user_plan_rank(auth.uid())
    WHEN 3 THEN 'business' WHEN 2 THEN 'bundle' WHEN 1 THEN 'premium' ELSE NULL END
$$;
GRANT EXECUTE ON FUNCTION public.my_plan() TO authenticated;

-- ------------------------------------------------------------ 2. contact details are for paying members
-- Plan 1 promises "full member profiles and contact details". Until now the
-- contact columns were readable by anyone through the API; only the screen hid them.
-- NOTE for future migrations: a NEW column on members must be added to this
-- GRANT list, or the app can't read it.
-- (The REVOKE that hides contact columns is in 20261210091000_plan_lockdown.sql.)

-- Contact details of one member: for the member themselves, admins and paying members.
CREATE OR REPLACE FUNCTION public.get_member_contact(_member uuid)
RETURNS TABLE (contact_email text, contact_phone text, whatsapp_number text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  IF public.user_plan_rank(auth.uid()) < 1
     AND NOT EXISTS (SELECT 1 FROM public.members WHERE id = _member AND user_id = auth.uid()) THEN
    RETURN;
  END IF;
  RETURN QUERY SELECT m.contact_email, m.contact_phone, m.whatsapp_number
    FROM public.members m WHERE m.id = _member;
END $$;
GRANT EXECUTE ON FUNCTION public.get_member_contact(uuid) TO authenticated;

-- All members' contact details, for the admin screens.
CREATE OR REPLACE FUNCTION public.admin_member_contacts()
RETURNS TABLE (member_id uuid, contact_email text, contact_phone text, whatsapp_number text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT m.id, m.contact_email, m.contact_phone, m.whatsapp_number FROM public.members m;
END $$;
GRANT EXECUTE ON FUNCTION public.admin_member_contacts() TO authenticated;

-- ------------------------------------------------------------ 3. paid consultancy needs Plan 1+

CREATE OR REPLACE FUNCTION public.tg_members_plan_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.consultancy_available
     AND (TG_OP = 'INSERT' OR NOT COALESCE(OLD.consultancy_available, false))
     AND public.user_plan_rank(NEW.user_id) < 1
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Offering paid consultancy needs a membership plan (Plan 1 Traveler or above).';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS members_plan_guard ON public.members;
CREATE TRIGGER members_plan_guard BEFORE INSERT OR UPDATE OF consultancy_available ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.tg_members_plan_guard();

-- ------------------------------------------------------------ 4. Creator Studio needs Plan 2+
-- Members who already joined keep their code.

CREATE OR REPLACE FUNCTION public.join_creator_program(_code text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_me uuid := public.current_member_id(); v_name text; v_base text; v_code text; i int := 0;
BEGIN
  IF v_me IS NULL THEN RAISE EXCEPTION 'Complete your member profile first'; END IF;
  SELECT referral_code INTO v_code FROM public.creator_profiles WHERE member_id = v_me;
  IF v_code IS NOT NULL THEN RETURN v_code; END IF;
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

  INSERT INTO public.creator_profiles (member_id, referral_code, brand_name) VALUES (v_me, v_code, COALESCE(v_name, ''));
  RETURN v_code;
END $$;
GRANT EXECUTE ON FUNCTION public.join_creator_program(text) TO authenticated;

-- ------------------------------------------------------------ 5. organised trips (Plan 2+)

ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS is_organised boolean NOT NULL DEFAULT false;
ALTER TABLE public.trips ADD COLUMN IF NOT EXISTS organised_info text;

CREATE OR REPLACE FUNCTION public.tg_trips_plan_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.is_organised
     AND (TG_OP = 'INSERT' OR NOT COALESCE(OLD.is_organised, false))
     AND public.user_plan_rank(NEW.user_id) < 2
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Offering organised trips comes with Plan 2 (Creator & Agent) or Plan 3 (Business).';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trips_plan_guard ON public.trips;
CREATE TRIGGER trips_plan_guard BEFORE INSERT OR UPDATE OF is_organised ON public.trips
  FOR EACH ROW EXECUTE FUNCTION public.tg_trips_plan_guard();

-- ------------------------------------------------------------ 6. Business: verified profile + marketing

CREATE TABLE IF NOT EXISTS public.business_profiles (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  verified_at timestamptz,
  social_featured_at timestamptz,
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.business_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admins manage business profiles" ON public.business_profiles;
CREATE POLICY "Admins manage business profiles" ON public.business_profiles
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Members on an active Business plan (public: drives the homepage feature and badge).
CREATE OR REPLACE FUNCTION public.business_members()
RETURNS TABLE (member_id uuid, verified boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT s.member_id, (bp.verified_at IS NOT NULL)
  FROM public.member_subscriptions s
  LEFT JOIN public.business_profiles bp ON bp.member_id = s.member_id
  WHERE s.plan = 'business' AND s.status = 'active' AND s.expires_at >= now()
$$;
GRANT EXECUTE ON FUNCTION public.business_members() TO anon, authenticated;

-- The signed-in member's own Business status.
CREATE OR REPLACE FUNCTION public.my_business_profile()
RETURNS TABLE (verified_at timestamptz, social_featured_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT bp.verified_at, bp.social_featured_at
  FROM public.business_profiles bp WHERE bp.member_id = public.current_member_id()
$$;
GRANT EXECUTE ON FUNCTION public.my_business_profile() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_list_business_members()
RETURNS TABLE (
  member_id uuid, full_name text, profile_category text, contact_email text,
  expires_at timestamptz, verified_at timestamptz, social_featured_at timestamptz, notes text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT m.id, m.full_name, m.profile_category, m.contact_email, max(s.expires_at),
           bp.verified_at, bp.social_featured_at, COALESCE(bp.notes, '')
    FROM public.member_subscriptions s
    JOIN public.members m ON m.id = s.member_id
    LEFT JOIN public.business_profiles bp ON bp.member_id = m.id
    WHERE s.plan = 'business' AND s.status = 'active' AND s.expires_at >= now()
    GROUP BY m.id, m.full_name, m.profile_category, m.contact_email, bp.verified_at, bp.social_featured_at, bp.notes
    ORDER BY max(s.expires_at);
END $$;
GRANT EXECUTE ON FUNCTION public.admin_list_business_members() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_update_business_profile(
  _member uuid, _verified boolean, _social_featured boolean, _notes text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  INSERT INTO public.business_profiles (member_id, verified_at, social_featured_at, notes, updated_at)
  VALUES (_member,
          CASE WHEN _verified THEN now() END,
          CASE WHEN _social_featured THEN now() END,
          COALESCE(_notes, ''), now())
  ON CONFLICT (member_id) DO UPDATE SET
    verified_at = CASE WHEN _verified THEN COALESCE(business_profiles.verified_at, now()) END,
    social_featured_at = CASE WHEN _social_featured THEN COALESCE(business_profiles.social_featured_at, now()) END,
    notes = COALESCE(_notes, business_profiles.notes),
    updated_at = now();
END $$;
GRANT EXECUTE ON FUNCTION public.admin_update_business_profile(uuid, boolean, boolean, text) TO authenticated;

-- ------------------------------------------------------------ 7. support requests (priority for Business)

CREATE TABLE IF NOT EXISTS public.support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  member_id uuid REFERENCES public.members(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 150),
  message text NOT NULL CHECK (char_length(message) BETWEEN 5 AND 4000),
  priority boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  admin_reply text,
  replied_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_requests_open_idx ON public.support_requests (status, priority DESC, created_at);
ALTER TABLE public.support_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members create own support requests" ON public.support_requests;
CREATE POLICY "Members create own support requests" ON public.support_requests
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Members read own support requests" ON public.support_requests;
CREATE POLICY "Members read own support requests" ON public.support_requests
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins manage support requests" ON public.support_requests;
CREATE POLICY "Admins manage support requests" ON public.support_requests
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- The server decides priority and member, never the browser.
CREATE OR REPLACE FUNCTION public.tg_support_request_defaults()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.member_id := public.current_member_id();
  NEW.priority := public.user_paid_rank(auth.uid()) >= 3;  -- paid Business, not the trial
  NEW.status := 'open';
  NEW.admin_reply := NULL;
  NEW.replied_at := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS support_request_defaults ON public.support_requests;
CREATE TRIGGER support_request_defaults BEFORE INSERT ON public.support_requests
  FOR EACH ROW EXECUTE FUNCTION public.tg_support_request_defaults();

-- ------------------------------------------------------------ 8. private messaging needs Plan 1+ (or the trial)

DROP POLICY IF EXISTS "Users can send messages to connections" ON public.private_messages;
CREATE POLICY "Users can send messages to connections" ON public.private_messages
  FOR INSERT WITH CHECK (
    public.is_premium_user()
    AND sender_id IN (SELECT members.id FROM public.members WHERE members.user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.connections c
      WHERE c.status = 'accepted'
        AND ((c.requester_id = private_messages.sender_id AND c.receiver_id = private_messages.receiver_id)
          OR (c.receiver_id = private_messages.sender_id AND c.requester_id = private_messages.receiver_id))
    )
  );

-- ------------------------------------------------------------ 9. full itineraries need Plan 1+ (or the trial)
-- NOTE for future migrations: a NEW column on trips must be added to this GRANT list.
-- (The REVOKE that hides itineraries is in 20261210091000_plan_lockdown.sql.)

CREATE OR REPLACE FUNCTION public.get_trip_itinerary(_trip uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner uuid; v_public boolean; v_itinerary jsonb;
BEGIN
  SELECT user_id, is_public, to_jsonb(itinerary) INTO v_owner, v_public, v_itinerary
    FROM public.trips WHERE id = _trip;
  IF v_owner IS NULL THEN RETURN NULL; END IF;
  IF auth.uid() = v_owner OR public.has_role(auth.uid(), 'admin') THEN RETURN v_itinerary; END IF;
  IF v_public AND public.user_plan_rank(auth.uid()) >= 1 THEN RETURN v_itinerary; END IF;
  RETURN NULL;
END $$;
GRANT EXECUTE ON FUNCTION public.get_trip_itinerary(uuid) TO anon, authenticated;

-- ------------------------------------------------------------ 10. what a member can offer right now (public)

CREATE OR REPLACE FUNCTION public.member_offers(_member uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'consultancy', public.user_plan_rank(m.user_id) >= 1,
    'organised_trips', public.user_plan_rank(m.user_id) >= 2
  ) FROM public.members m WHERE m.id = _member
$$;
GRANT EXECUTE ON FUNCTION public.member_offers(uuid) TO anon, authenticated;

-- Bookings only go to consultants whose plan (or trial) is active.
CREATE OR REPLACE FUNCTION public.tg_consultancy_session_plan_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.user_plan_rank((SELECT user_id FROM public.members WHERE id = NEW.member_id)) < 1 THEN
    RAISE EXCEPTION 'This member is not taking consultancy bookings right now.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS consultancy_session_plan_guard ON public.consultancy_sessions;
CREATE TRIGGER consultancy_session_plan_guard BEFORE INSERT ON public.consultancy_sessions
  FOR EACH ROW EXECUTE FUNCTION public.tg_consultancy_session_plan_guard();

-- Creator Studio and its group-hosting perk follow the plan (Plan 2+ or the trial).
CREATE OR REPLACE FUNCTION public.is_active_creator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.creator_profiles
    WHERE member_id = public.current_member_id() AND status = 'active'
  ) AND public.user_plan_rank(auth.uid()) >= 2
$$;

-- ------------------------------------------------------------ 11. trial reminders + hourly clean-up

ALTER TABLE public.member_notifications DROP CONSTRAINT IF EXISTS member_notifications_kind_check;
ALTER TABLE public.member_notifications ADD CONSTRAINT member_notifications_kind_check CHECK (kind IN (
  'message', 'connection_request', 'connection_accepted',
  'group_join_request', 'group_invite', 'group_approved',
  'creator_commission', 'creator_verified', 'trial_ending', 'plan_ended'
));

CREATE OR REPLACE FUNCTION public.run_plan_housekeeping()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Day 6: remind members whose trial ends within 48 hours and who haven't paid.
  INSERT INTO public.member_notifications (member_id, kind, title, body, link)
  SELECT m.id, 'trial_ending', 'Your free week ends soon',
         'Choose a plan before ' || to_char(m.created_at + interval '7 days', 'DD Mon') ||
         ' to keep messaging, contact details, full itineraries and your listings.',
         '/subscription'
  FROM public.members m
  WHERE m.created_at + interval '7 days' BETWEEN now() AND now() + interval '48 hours'
    AND public.user_paid_rank(m.user_id) = 0
    AND NOT EXISTS (SELECT 1 FROM public.member_notifications n WHERE n.member_id = m.id AND n.kind = 'trial_ending');

  -- Turn off offers the member's plan (or ended trial) no longer covers.
  UPDATE public.members m SET consultancy_available = false
  WHERE m.consultancy_available AND public.user_plan_rank(m.user_id) < 1;

  UPDATE public.trips t SET is_organised = false
  WHERE t.is_organised AND public.user_plan_rank(t.user_id) < 2;
END $$;
REVOKE EXECUTE ON FUNCTION public.run_plan_housekeeping() FROM PUBLIC, anon, authenticated;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'plan-housekeeping';
SELECT cron.schedule('plan-housekeeping', '15 * * * *', 'SELECT public.run_plan_housekeeping()');
