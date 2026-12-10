-- Everything free for 6 days.
-- Every new member gets every feature of every plan (Plan 3 level) for 6 days
-- from sign-up, whatever their account type. After that they pay for their plan.
-- The AI Trip Builder has no 2-plan cap during these 6 days, only a fair-use
-- limit of 10 plans a day so one account can't burn the AI budget.
-- Safe to run before the matching site update: it only replaces functions and adds columns.

-- 1. 6 days instead of 7.
CREATE OR REPLACE FUNCTION public.trial_ends_at(p_user uuid)
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT min(m.created_at) + interval '6 days' FROM public.members m WHERE m.user_id = p_user
$$;
REVOKE EXECUTE ON FUNCTION public.trial_ends_at(uuid) FROM PUBLIC, anon, authenticated;

-- 2. During the free days every member gets everything (rank 3 = Plan 3: Business).
CREATE OR REPLACE FUNCTION public.user_plan_rank(p_user uuid)
RETURNS int LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT GREATEST(
    public.user_paid_rank(p_user),
    CASE WHEN public.trial_ends_at(p_user) > now() THEN 3 ELSE 0 END
  )
$$;
REVOKE EXECUTE ON FUNCTION public.user_plan_rank(uuid) FROM PUBLIC, anon, authenticated;

-- trial_plan stays the plan that matches the account type: it is the plan we
-- suggest they buy when the free days end.

-- 3. Reminder: from day 5 (last 48 hours), the wording no longer says "week".
CREATE OR REPLACE FUNCTION public.run_plan_housekeeping()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.member_notifications (member_id, kind, title, body, link)
  SELECT m.id, 'trial_ending', 'Your free days end soon',
         'Choose a plan before ' || to_char(m.created_at + interval '6 days', 'DD Mon') ||
         ' to keep messaging, contact details, full itineraries, unlimited AI trip plans and your listings.',
         '/subscription'
  FROM public.members m
  WHERE m.created_at + interval '6 days' BETWEEN now() AND now() + interval '48 hours'
    AND public.user_paid_rank(m.user_id) = 0
    AND NOT EXISTS (SELECT 1 FROM public.member_notifications n WHERE n.member_id = m.id AND n.kind = 'trial_ending');

  UPDATE public.members m SET consultancy_available = false
  WHERE m.consultancy_available AND public.user_plan_rank(m.user_id) < 1;

  UPDATE public.trips t SET is_organised = false
  WHERE t.is_organised AND public.user_plan_rank(t.user_id) < 2;
END $$;
REVOKE EXECUTE ON FUNCTION public.run_plan_housekeeping() FROM PUBLIC, anon, authenticated;

-- 4. AI Trip Builder: unlimited during the free days, with a fair-use limit of 10 a day.
ALTER TABLE public.ai_trip_credits ADD COLUMN IF NOT EXISTS trial_day date;
ALTER TABLE public.ai_trip_credits ADD COLUMN IF NOT EXISTS trial_day_used integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.in_free_trial(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(public.trial_ends_at(p_user) > now(), false) AND NOT public.is_premium_user_id(p_user)
$$;
REVOKE ALL ON FUNCTION public.in_free_trial(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.in_free_trial(uuid) TO service_role;

-- Returns 'premium' (paid, no limit), 'trial' (free days, counted per day),
-- 'trial_limit' (10 today already), 'free' (one of the 2 free plans) or 'limit'.
CREATE OR REPLACE FUNCTION public.claim_ai_trip(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_used integer;
BEGIN
  IF public.is_premium_user_id(p_user_id) THEN
    RETURN 'premium';
  END IF;

  INSERT INTO public.ai_trip_credits (user_id, used) VALUES (p_user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  IF public.in_free_trial(p_user_id) THEN
    UPDATE public.ai_trip_credits
       SET trial_day_used = CASE WHEN trial_day = current_date THEN trial_day_used + 1 ELSE 1 END,
           trial_day = current_date,
           updated_at = now()
     WHERE user_id = p_user_id
       AND (trial_day IS DISTINCT FROM current_date OR trial_day_used < 10)
    RETURNING trial_day_used INTO v_used;
    IF v_used IS NULL THEN
      RETURN 'trial_limit';
    END IF;
    RETURN 'trial';
  END IF;

  UPDATE public.ai_trip_credits
     SET used = used + 1, updated_at = now()
   WHERE user_id = p_user_id AND used < 2
  RETURNING used INTO v_used;

  IF v_used IS NULL THEN
    RETURN 'limit';
  END IF;
  RETURN 'free';
END;
$$;
REVOKE ALL ON FUNCTION public.claim_ai_trip(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_trip(uuid) TO service_role;

-- Give back a free-days plan when generation fails.
CREATE OR REPLACE FUNCTION public.refund_ai_trip_trial(p_user_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.ai_trip_credits
     SET trial_day_used = GREATEST(trial_day_used - 1, 0), updated_at = now()
   WHERE user_id = p_user_id AND trial_day = current_date
$$;
REVOKE ALL ON FUNCTION public.refund_ai_trip_trial(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refund_ai_trip_trial(uuid) TO service_role;

-- What the screens show: { limit, used, remaining, premium, trial }.
CREATE OR REPLACE FUNCTION public.free_trip_status()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'limit', 2,
    'used', LEAST(COALESCE((SELECT used FROM public.ai_trip_credits WHERE user_id = auth.uid()), 0), 2),
    'remaining', GREATEST(2 - COALESCE((SELECT used FROM public.ai_trip_credits WHERE user_id = auth.uid()), 0), 0),
    'premium', public.is_premium_user_id(auth.uid()),
    'trial', public.in_free_trial(auth.uid())
  )
$$;
GRANT EXECUTE ON FUNCTION public.free_trip_status() TO authenticated;
