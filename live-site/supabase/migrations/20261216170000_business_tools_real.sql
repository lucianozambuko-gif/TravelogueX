-- Business tools that actually work.
--
-- Before this:
--   * Search ranked "priority" trips from a hard-coded demo list in the browser,
--     so a real priority slot never moved anyone up.
--   * Any signed-in member could add or edit their own priority slot directly
--     (free, any dates), and admins had no INSERT policy, so approving an EFT
--     payment for slots failed without a message.
--   * A plan's included slots only existed if they were picked at checkout, so a
--     Business plan given free (or bought without picking) had none.
--
-- After this:
--   * active_priority_slots() gives the public the live slots (no amounts), for search.
--   * Only admins (and the payment webhook, which uses the service role) write
--     priority_subscriptions. Members read their own.
--   * Members on Plan 2 (1 slot) or Plan 3 (3 slots) set up their included slots
--     themselves, free, for as long as their plan runs.

-- 1. Live slots for search. Countries and trip types only.
CREATE OR REPLACE FUNCTION public.active_priority_slots()
RETURNS TABLE(member_id uuid, countries text[], classifications text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.member_id, p.countries, p.classifications
  FROM public.priority_subscriptions p
  JOIN public.members m ON m.id = p.member_id AND COALESCE(m.status, 'active') <> 'suspended'
  WHERE p.payment_status = 'completed'
    AND p.starts_at <= now() AND p.expires_at >= now()
$$;
REVOKE EXECUTE ON FUNCTION public.active_priority_slots() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.active_priority_slots() TO anon, authenticated;

-- 2. Lock the table down.
DROP POLICY IF EXISTS "Subscriptions are viewable by everyone" ON public.priority_subscriptions;
DROP POLICY IF EXISTS "Members can insert their own subscriptions" ON public.priority_subscriptions;
DROP POLICY IF EXISTS "Members can update their own subscriptions" ON public.priority_subscriptions;
DROP POLICY IF EXISTS "Admins manage priority subscriptions" ON public.priority_subscriptions;
CREATE POLICY "Admins manage priority subscriptions" ON public.priority_subscriptions
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
-- "Users can view own priority subscriptions" (own rows, or admin) stays.
-- Signed-out visitors use active_priority_slots(); signed-in members keep table
-- access, and the policies above limit it to their own rows (admins: all).
REVOKE ALL ON public.priority_subscriptions FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.priority_subscriptions FROM authenticated;

-- 3. Included slots.
-- The plan row that carries the most included slots for this user, if any.
CREATE OR REPLACE FUNCTION public.my_included_slot_plan()
RETURNS TABLE(sub_id uuid, payment_id text, included int, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.payment_id,
         CASE s.plan WHEN 'business' THEN 3 WHEN 'bundle' THEN 1 ELSE 0 END,
         s.expires_at
  FROM public.member_subscriptions s
  WHERE s.user_id = auth.uid() AND s.status = 'active' AND s.expires_at >= now()
    AND s.plan IN ('business', 'bundle')
  ORDER BY CASE s.plan WHEN 'business' THEN 3 ELSE 1 END DESC, s.expires_at DESC
  LIMIT 1
$$;
REVOKE EXECUTE ON FUNCTION public.my_included_slot_plan() FROM PUBLIC, anon, authenticated;

-- What the signed-in member's plan includes, and the slots they have now.
CREATE OR REPLACE FUNCTION public.my_priority_slots()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); _plan record; _used int := 0;
BEGIN
  IF _me IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO _plan FROM public.my_included_slot_plan();
  IF FOUND THEN
    SELECT count(*) INTO _used FROM public.priority_subscriptions p
    WHERE p.member_id = _me AND p.expires_at >= now()
      AND (p.payment_id = _plan.payment_id OR p.payment_id = 'included-' || _plan.sub_id::text);
  END IF;
  RETURN jsonb_build_object(
    'included', COALESCE(_plan.included, 0),
    'remaining', GREATEST(COALESCE(_plan.included, 0) - _used, 0),
    'plan_expires', _plan.expires_at,
    'slots', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id, 'countries', p.countries, 'classifications', p.classifications,
        'expires_at', p.expires_at, 'editable', p.payment_id LIKE 'included-%') ORDER BY p.created_at)
      FROM public.priority_subscriptions p
      WHERE p.member_id = _me AND p.expires_at >= now()
    ), '[]'::jsonb)
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.my_priority_slots() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_priority_slots() TO authenticated;

-- Add (no _id) or change (with _id) one of the member's included slots.
CREATE OR REPLACE FUNCTION public.save_included_priority_slot(_id uuid, _countries text[], _classifications text[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _me uuid := public.current_member_id(); _plan record; _used int; _new uuid;
  _c text[] := COALESCE((SELECT array_agg(DISTINCT btrim(x)) FROM unnest(_countries) x WHERE btrim(x) <> ''), '{}');
  _t text[] := COALESCE((SELECT array_agg(DISTINCT btrim(x)) FROM unnest(_classifications) x WHERE btrim(x) <> ''), '{}');
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Please sign in first'; END IF;
  IF cardinality(_c) > 6 OR cardinality(_t) > 6 THEN RAISE EXCEPTION 'Pick up to 6 countries and 6 trip types'; END IF;
  IF cardinality(_c) + cardinality(_t) = 0 THEN RAISE EXCEPTION 'Pick at least one country or trip type'; END IF;

  IF _id IS NOT NULL THEN
    UPDATE public.priority_subscriptions SET countries = _c, classifications = _t
    WHERE id = _id AND member_id = _me AND payment_id LIKE 'included-%' AND expires_at >= now();
    IF NOT FOUND THEN RAISE EXCEPTION 'That slot can''t be changed here'; END IF;
    RETURN _id;
  END IF;

  SELECT * INTO _plan FROM public.my_included_slot_plan();
  IF NOT FOUND OR _plan.included = 0 THEN
    RAISE EXCEPTION 'Priority slots come with Plan 2 (1 slot) or Plan 3: Business (3 slots)';
  END IF;
  SELECT count(*) INTO _used FROM public.priority_subscriptions p
  WHERE p.member_id = _me AND p.expires_at >= now()
    AND (p.payment_id = _plan.payment_id OR p.payment_id = 'included-' || _plan.sub_id::text);
  IF _used >= _plan.included THEN RAISE EXCEPTION 'You''ve set up all the slots your plan includes'; END IF;

  INSERT INTO public.priority_subscriptions
    (member_id, countries, classifications, amount_paid, currency, starts_at, expires_at, payment_status, payment_id)
  VALUES (_me, _c, _t, 0, 'ZAR', now(), _plan.expires_at, 'completed', 'included-' || _plan.sub_id::text)
  RETURNING id INTO _new;
  RETURN _new;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_included_priority_slot(uuid, text[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_included_priority_slot(uuid, text[], text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.remove_included_priority_slot(_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.priority_subscriptions
  WHERE id = _id AND member_id = public.current_member_id() AND payment_id LIKE 'included-%';
  IF NOT FOUND THEN RAISE EXCEPTION 'That slot can''t be removed here'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.remove_included_priority_slot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_included_priority_slot(uuid) TO authenticated;
