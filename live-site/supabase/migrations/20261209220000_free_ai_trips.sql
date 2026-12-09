-- Free trial: every member can build 2 full AI trip plans before paying.
-- The counter lives in its own table so deleting a saved plan does not give a free one back.
-- Only the ai-trip-builder edge function (service role) can spend or refund a free trip.

CREATE TABLE IF NOT EXISTS public.ai_trip_credits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  used integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_trip_credits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their own free trip count"
  ON public.ai_trip_credits FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Premium check for a given user (is_premium_user() only works for the caller).
CREATE OR REPLACE FUNCTION public.is_premium_user_id(p_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.member_subscriptions
    WHERE user_id = p_user_id AND status = 'active' AND expires_at >= now()
  ) OR public.has_role(p_user_id, 'admin')
$$;

-- What the screens show: { limit, used, remaining, premium }.
CREATE OR REPLACE FUNCTION public.free_trip_status()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'limit', 2,
    'used', LEAST(COALESCE((SELECT used FROM public.ai_trip_credits WHERE user_id = auth.uid()), 0), 2),
    'remaining', GREATEST(2 - COALESCE((SELECT used FROM public.ai_trip_credits WHERE user_id = auth.uid()), 0), 0),
    'premium', public.is_premium_user_id(auth.uid())
  )
$$;

-- Spend one plan. Returns 'premium' (no limit), 'free' (a free trip was used) or 'limit'.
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

-- Give a free trip back when the plan could not be generated.
CREATE OR REPLACE FUNCTION public.refund_ai_trip(p_user_id uuid)
RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
  UPDATE public.ai_trip_credits
     SET used = GREATEST(used - 1, 0), updated_at = now()
   WHERE user_id = p_user_id
$$;

REVOKE ALL ON FUNCTION public.is_premium_user_id(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_ai_trip(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.refund_ai_trip(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_premium_user_id(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_ai_trip(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.refund_ai_trip(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.free_trip_status() TO authenticated;
