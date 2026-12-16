-- Messages for every portal.
--
-- Before this, private messages only worked between accepted connections on a
-- paid plan, and the Messages page listed connections only. Leads that came in
-- another way (stay enquiries, messages from the TravelogueX team) never showed
-- there, and agents could not get a trip enquiry from someone they didn't know.
--
-- Rules after this migration (each one is its own INSERT policy, so any one is
-- enough):
--   1. Connections on a paid plan message each other (unchanged).
--   2. Stay enquiry pairs message each other for 180 days (unchanged, PR 36).
--   3. NEW: anyone may answer a member who wrote to them in the last 365 days,
--      on any plan, so agents and companies can always answer their leads.
--   4. NEW: a paid member may ask about a public trip, sent to that trip's
--      author with the trip attached, without connecting first (30 a day).
--   5. CHANGED: admins message any member, but only as themselves.
-- Group admins may now also invite people they have a conversation with.

-- Has _from written to _to in the last 365 days? Only answers about the
-- signed-in member's own conversations, so it can't be used to probe others.
CREATE OR REPLACE FUNCTION public.member_has_written_to(_from uuid, _to uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.current_member_id() IN (_from, _to) AND EXISTS (
    SELECT 1 FROM public.private_messages
    WHERE sender_id = _from AND receiver_id = _to
      AND created_at > now() - interval '365 days'
  )
$$;
REVOKE EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.member_has_written_to(uuid, uuid) TO authenticated;

-- May the signed-in member send a trip enquiry about _trip to _receiver?
CREATE OR REPLACE FUNCTION public.trip_enquiry_allowed(_trip uuid, _receiver uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.current_member_id() IS NOT NULL
    AND public.current_member_id() <> _receiver
    AND public.is_premium_user()
    AND EXISTS (
      SELECT 1 FROM public.trips t
      WHERE t.id = _trip AND t.member_id = _receiver AND t.is_public
    )
    AND (
      SELECT count(*) FROM public.private_messages pm
      WHERE pm.sender_id = public.current_member_id()
        AND pm.trip_id IS NOT NULL
        AND pm.created_at > now() - interval '1 day'
    ) < 30
$$;
REVOKE EXECUTE ON FUNCTION public.trip_enquiry_allowed(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.trip_enquiry_allowed(uuid, uuid) TO authenticated;

-- Can the signed-in member send a plain message to _other right now?
-- Used by the Messages page to show or hide the reply box. The INSERT policies
-- below are what actually decide.
CREATE OR REPLACE FUNCTION public.can_message_member(_other uuid)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  IF _me IS NULL OR _other IS NULL OR _other = _me THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.members WHERE id = _other) THEN RETURN false; END IF;
  RETURN public.has_role(auth.uid(), 'admin')
    OR public.member_has_written_to(_other, _me)
    OR (public.is_premium_user() AND EXISTS (
          SELECT 1 FROM public.connections c
          WHERE c.status = 'accepted'
            AND ((c.requester_id = _me AND c.receiver_id = _other)
              OR (c.receiver_id = _me AND c.requester_id = _other))))
    OR EXISTS (
          SELECT 1 FROM public.listing_enquiries e
          WHERE e.created_at > now() - interval '180 days'
            AND ((e.owner_member_id = _me AND e.traveler_member_id = _other)
              OR (e.traveler_member_id = _me AND e.owner_member_id = _other)));
END $$;
REVOKE EXECUTE ON FUNCTION public.can_message_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_message_member(uuid) TO authenticated;

-- 3. Answer anyone who wrote to you.
DROP POLICY IF EXISTS "Members reply to people who wrote to them" ON public.private_messages;
CREATE POLICY "Members reply to people who wrote to them" ON public.private_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_member_id()
    AND receiver_id <> sender_id
    AND public.member_has_written_to(receiver_id, sender_id)
  );

-- 4. Paid members ask about a trip.
DROP POLICY IF EXISTS "Paid members ask about a trip" ON public.private_messages;
CREATE POLICY "Paid members ask about a trip" ON public.private_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = public.current_member_id()
    AND trip_id IS NOT NULL
    AND public.trip_enquiry_allowed(trip_id, receiver_id)
  );

-- 5. Admins send only as themselves.
DROP POLICY IF EXISTS "Admins can send messages" ON public.private_messages;
CREATE POLICY "Admins can send messages" ON public.private_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    AND sender_id = public.current_member_id()
  );

-- The signed-in member's conversations: every accepted connection plus everyone
-- they have exchanged a message with. kinds marks how the conversation started:
-- 'connection', 'trip' (trip enquiry), 'stay' (stay enquiry), 'team' (the other
-- person is a TravelogueX admin).
CREATE OR REPLACE FUNCTION public.list_my_conversations()
RETURNS TABLE(
  other_id uuid, full_name text, avatar_url text, profile_category text,
  kinds text[], last_message text, last_at timestamptz, last_from_me boolean,
  unread bigint, can_reply boolean
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH me AS (SELECT public.current_member_id() AS id),
  partners AS (
    SELECT CASE WHEN pm.sender_id = me.id THEN pm.receiver_id ELSE pm.sender_id END AS other_id
    FROM public.private_messages pm, me
    WHERE me.id IS NOT NULL AND (pm.sender_id = me.id OR pm.receiver_id = me.id)
    UNION
    SELECT CASE WHEN c.requester_id = me.id THEN c.receiver_id ELSE c.requester_id END
    FROM public.connections c, me
    WHERE me.id IS NOT NULL AND c.status = 'accepted' AND (c.requester_id = me.id OR c.receiver_id = me.id)
  )
  SELECT
    o.id, o.full_name, o.avatar_url, o.profile_category,
    array_remove(ARRAY[
      CASE WHEN EXISTS (SELECT 1 FROM public.connections c WHERE c.status = 'accepted'
        AND ((c.requester_id = me.id AND c.receiver_id = o.id) OR (c.receiver_id = me.id AND c.requester_id = o.id)))
        THEN 'connection' END,
      CASE WHEN EXISTS (SELECT 1 FROM public.private_messages pm WHERE pm.trip_id IS NOT NULL
        AND ((pm.sender_id = me.id AND pm.receiver_id = o.id) OR (pm.sender_id = o.id AND pm.receiver_id = me.id)))
        THEN 'trip' END,
      CASE WHEN EXISTS (SELECT 1 FROM public.listing_enquiries e
        WHERE (e.owner_member_id = me.id AND e.traveler_member_id = o.id) OR (e.traveler_member_id = me.id AND e.owner_member_id = o.id))
        THEN 'stay' END,
      CASE WHEN public.has_role(o.user_id, 'admin') THEN 'team' END
    ], NULL),
    last.content, last.created_at, last.sender_id = me.id,
    (SELECT count(*) FROM public.private_messages pm
      WHERE pm.sender_id = o.id AND pm.receiver_id = me.id AND NOT pm.read),
    public.can_message_member(o.id)
  FROM partners p
  CROSS JOIN me
  JOIN public.members o ON o.id = p.other_id
  LEFT JOIN LATERAL (
    SELECT pm.content, pm.created_at, pm.sender_id FROM public.private_messages pm
    WHERE (pm.sender_id = me.id AND pm.receiver_id = o.id) OR (pm.sender_id = o.id AND pm.receiver_id = me.id)
    ORDER BY pm.created_at DESC LIMIT 1
  ) last ON true
  WHERE o.id <> me.id
  ORDER BY last.created_at DESC NULLS LAST, o.full_name
$$;
REVOKE EXECUTE ON FUNCTION public.list_my_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_my_conversations() TO authenticated;

-- Group admins may invite connections and people they have a conversation with.
CREATE OR REPLACE FUNCTION public.invite_to_travel_group(_group uuid, _member uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  IF NOT public.is_travel_group_admin(_group) THEN RAISE EXCEPTION 'Only group admins can invite'; END IF;
  IF _member IS NULL OR _member = _me THEN RAISE EXCEPTION 'Pick someone to invite'; END IF;
  IF NOT (
    EXISTS (
      SELECT 1 FROM public.connections WHERE status = 'accepted'
      AND ((requester_id = _me AND receiver_id = _member) OR (receiver_id = _me AND requester_id = _member)))
    OR public.member_has_written_to(_member, _me)
    OR public.member_has_written_to(_me, _member)
  ) THEN RAISE EXCEPTION 'You can invite your connections and people you have a conversation with'; END IF;
  INSERT INTO public.travel_group_members (group_id, member_id, role, status, invited_by)
  VALUES (_group, _member, 'member', 'invited', _me)
  ON CONFLICT (group_id, member_id) DO UPDATE
  SET status = CASE WHEN travel_group_members.status = 'requested' THEN 'active' ELSE 'invited' END, invited_by = _me
  WHERE travel_group_members.status IN ('requested', 'rejected', 'invited');
END $$;
