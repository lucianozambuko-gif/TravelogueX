-- In-app help assistant (2026-12-16): daily question limits and the member's
-- portal and plan, read only by the ai-help-assistant edge function (service role).
-- Nothing here is reachable from the browser.

CREATE TABLE IF NOT EXISTS public.help_assistant_usage (
  bucket text NOT NULL,          -- 'm:<user id>', 'v:<hashed ip>' or 'site'
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  questions int NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, day)
);
ALTER TABLE public.help_assistant_usage ENABLE ROW LEVEL SECURITY;
-- No policies: only the service role (which skips RLS) reads or writes it.
REVOKE ALL ON public.help_assistant_usage FROM PUBLIC, anon, authenticated;

-- Counts one question against the asker and the whole site.
-- Returns 'ok', 'limit' (asker used today's questions) or 'busy' (site cap reached).
CREATE OR REPLACE FUNCTION public.claim_help_question(p_bucket text, p_limit int, p_site_limit int)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_day date := (now() AT TIME ZONE 'utc')::date;
  v_used int;
BEGIN
  IF p_bucket IS NULL OR p_bucket = '' OR p_bucket = 'site' THEN RAISE EXCEPTION 'bad bucket'; END IF;

  INSERT INTO public.help_assistant_usage (bucket, day, questions) VALUES ('site', v_day, 0)
    ON CONFLICT (bucket, day) DO NOTHING;
  UPDATE public.help_assistant_usage SET questions = questions + 1
    WHERE bucket = 'site' AND day = v_day AND questions < p_site_limit
    RETURNING questions INTO v_used;
  IF v_used IS NULL THEN RETURN 'busy'; END IF;

  INSERT INTO public.help_assistant_usage (bucket, day, questions) VALUES (p_bucket, v_day, 0)
    ON CONFLICT (bucket, day) DO NOTHING;
  UPDATE public.help_assistant_usage SET questions = questions + 1
    WHERE bucket = p_bucket AND day = v_day AND questions < p_limit
    RETURNING questions INTO v_used;
  IF v_used IS NULL THEN
    UPDATE public.help_assistant_usage SET questions = GREATEST(questions - 1, 0)
      WHERE bucket = 'site' AND day = v_day;
    RETURN 'limit';
  END IF;

  -- Old days aren't needed.
  DELETE FROM public.help_assistant_usage WHERE day < v_day - 7;
  RETURN 'ok';
END $$;

-- Gives a question back when the AI couldn't answer.
CREATE OR REPLACE FUNCTION public.refund_help_question(p_bucket text)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.help_assistant_usage SET questions = GREATEST(questions - 1, 0)
   WHERE day = (now() AT TIME ZONE 'utc')::date AND bucket IN (p_bucket, 'site')
$$;

-- Only what the assistant needs to fit its answer: portal, plan, free week, admin.
CREATE OR REPLACE FUNCTION public.help_member_context(p_user uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'portal', (SELECT m.profile_category FROM public.members m WHERE m.user_id = p_user ORDER BY m.created_at LIMIT 1),
    'plan', CASE public.user_plan_rank(p_user) WHEN 3 THEN 'business' WHEN 2 THEN 'bundle' WHEN 1 THEN 'premium' ELSE NULL END,
    'paid', public.user_paid_rank(p_user) > 0,
    'in_free_week', COALESCE(public.trial_ends_at(p_user) > now(), false) AND public.user_paid_rank(p_user) = 0,
    'admin', public.has_role(p_user, 'admin')
  )
$$;

REVOKE ALL ON FUNCTION public.claim_help_question(text, int, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_help_question(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.help_member_context(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_help_question(text, int, int) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_help_question(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.help_member_context(uuid) TO service_role;
GRANT ALL ON public.help_assistant_usage TO service_role;
