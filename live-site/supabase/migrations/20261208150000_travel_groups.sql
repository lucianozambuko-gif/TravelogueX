-- Community travel groups: discover, request to join, admin approval, invites and group chat.
-- Tables are prefixed travel_ so they never clash with any group tables made elsewhere.
-- All membership changes go through the security-definer functions below, so a member
-- can never approve their own join request or promote themselves.

-- ---------------------------------------------------------------- helpers

CREATE OR REPLACE FUNCTION public.current_member_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT id FROM public.members WHERE user_id = auth.uid() LIMIT 1 $$;

CREATE OR REPLACE FUNCTION public.is_premium_user()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.member_subscriptions
    WHERE user_id = auth.uid() AND status = 'active' AND expires_at >= now()
  ) OR public.has_role(auth.uid(), 'admin')
$$;

-- ---------------------------------------------------------------- tables

CREATE TABLE public.travel_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 3 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  keywords text[] NOT NULL DEFAULT '{}',
  is_private boolean NOT NULL DEFAULT false,
  created_by uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.travel_group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.travel_groups(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  status text NOT NULL CHECK (status IN ('active', 'requested', 'invited', 'rejected')),
  invited_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, member_id)
);
CREATE INDEX travel_group_members_member_idx ON public.travel_group_members(member_id);

CREATE TABLE public.travel_group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.travel_groups(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX travel_group_messages_group_idx ON public.travel_group_messages(group_id, created_at);

CREATE TRIGGER update_travel_groups_updated_at BEFORE UPDATE ON public.travel_groups
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_travel_group_members_updated_at BEFORE UPDATE ON public.travel_group_members
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.is_travel_group_member(_group uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.travel_group_members
    WHERE group_id = _group AND member_id = public.current_member_id() AND status = 'active'
  )
$$;

CREATE OR REPLACE FUNCTION public.is_travel_group_admin(_group uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.travel_group_members
    WHERE group_id = _group AND member_id = public.current_member_id()
      AND status = 'active' AND role = 'admin'
  )
$$;

-- ---------------------------------------------------------------- row level security

ALTER TABLE public.travel_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_group_messages ENABLE ROW LEVEL SECURITY;

-- Group names and descriptions are discoverable by everyone (private groups too, but not their chat).
CREATE POLICY "Groups are discoverable" ON public.travel_groups FOR SELECT USING (true);
CREATE POLICY "Admins delete their group" ON public.travel_groups FOR DELETE
  USING (public.is_travel_group_admin(id) OR public.has_role(auth.uid(), 'admin'));

-- Members see their own membership rows; group members see the group's rows.
CREATE POLICY "See own and group memberships" ON public.travel_group_members FOR SELECT
  USING (member_id = public.current_member_id() OR public.is_travel_group_member(group_id));

-- Only active members read the chat; premium members (or admins) post.
CREATE POLICY "Members read group chat" ON public.travel_group_messages FOR SELECT
  USING (public.is_travel_group_member(group_id));
CREATE POLICY "Premium members post in group chat" ON public.travel_group_messages FOR INSERT
  WITH CHECK (
    sender_id = public.current_member_id()
    AND public.is_travel_group_member(group_id)
    AND public.is_premium_user()
  );
CREATE POLICY "Senders and admins delete messages" ON public.travel_group_messages FOR DELETE
  USING (sender_id = public.current_member_id() OR public.is_travel_group_admin(group_id));

-- ---------------------------------------------------------------- actions

-- Lists groups with member counts and the caller's own status. _q matches name, description and keywords.
CREATE OR REPLACE FUNCTION public.list_travel_groups(_q text DEFAULT NULL)
RETURNS TABLE (
  id uuid, name text, description text, keywords text[], is_private boolean,
  created_by uuid, creator_name text, created_at timestamptz,
  member_count bigint, my_status text, my_role text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT g.id, g.name, g.description, g.keywords, g.is_private,
         g.created_by, m.full_name, g.created_at,
         (SELECT count(*) FROM public.travel_group_members x WHERE x.group_id = g.id AND x.status = 'active'),
         me.status, me.role
  FROM public.travel_groups g
  JOIN public.members m ON m.id = g.created_by
  LEFT JOIN public.travel_group_members me
    ON me.group_id = g.id AND me.member_id = public.current_member_id()
  WHERE _q IS NULL OR btrim(_q) = ''
     OR g.name ILIKE '%' || btrim(_q) || '%'
     OR g.description ILIKE '%' || btrim(_q) || '%'
     OR EXISTS (SELECT 1 FROM unnest(g.keywords) k WHERE k ILIKE '%' || btrim(_q) || '%')
  ORDER BY 9 DESC, g.created_at DESC
  LIMIT 200
$$;

-- Members of a group (active, plus pending requests/invites for admins).
CREATE OR REPLACE FUNCTION public.list_travel_group_members(_group uuid)
RETURNS TABLE (membership_id uuid, member_id uuid, full_name text, avatar_url text, role text, status text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT x.id, x.member_id, m.full_name, m.avatar_url, x.role, x.status, x.created_at
  FROM public.travel_group_members x
  JOIN public.members m ON m.id = x.member_id
  WHERE x.group_id = _group
    AND (
      (x.status = 'active' AND public.is_travel_group_member(_group))
      OR (x.status IN ('requested', 'invited') AND public.is_travel_group_admin(_group))
    )
  ORDER BY (x.role = 'admin') DESC, x.status, m.full_name
$$;

CREATE OR REPLACE FUNCTION public.create_travel_group(_name text, _description text, _keywords text[], _is_private boolean)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _me uuid := public.current_member_id(); _id uuid;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Please sign in first'; END IF;
  IF NOT public.is_premium_user() THEN RAISE EXCEPTION 'Creating groups is a premium feature'; END IF;
  INSERT INTO public.travel_groups (name, description, keywords, is_private, created_by)
  VALUES (btrim(_name), coalesce(btrim(_description), ''),
          coalesce((SELECT array_agg(DISTINCT lower(btrim(k))) FROM unnest(_keywords) k WHERE btrim(k) <> ''), '{}'),
          coalesce(_is_private, false), _me)
  RETURNING id INTO _id;
  INSERT INTO public.travel_group_members (group_id, member_id, role, status) VALUES (_id, _me, 'admin', 'active');
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.update_travel_group(_group uuid, _name text, _description text, _keywords text[], _is_private boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.is_travel_group_admin(_group) THEN RAISE EXCEPTION 'Only group admins can edit the group'; END IF;
  UPDATE public.travel_groups SET
    name = btrim(_name),
    description = coalesce(btrim(_description), ''),
    keywords = coalesce((SELECT array_agg(DISTINCT lower(btrim(k))) FROM unnest(_keywords) k WHERE btrim(k) <> ''), '{}'),
    is_private = coalesce(_is_private, false)
  WHERE id = _group;
END $$;

-- Public groups: join straight away. Private groups: a request the admin approves or rejects.
-- Accepting an invite also goes through here.
CREATE OR REPLACE FUNCTION public.join_travel_group(_group uuid)
RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _me uuid := public.current_member_id(); _private boolean; _current text; _new text;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Please sign in first'; END IF;
  SELECT is_private INTO _private FROM public.travel_groups WHERE id = _group;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group not found'; END IF;
  SELECT status INTO _current FROM public.travel_group_members WHERE group_id = _group AND member_id = _me;
  IF _current = 'active' THEN RETURN 'active'; END IF;
  IF _current = 'rejected' THEN RAISE EXCEPTION 'The group admin declined your request'; END IF;
  _new := CASE WHEN _current = 'invited' OR NOT _private THEN 'active' ELSE 'requested' END;
  INSERT INTO public.travel_group_members (group_id, member_id, role, status)
  VALUES (_group, _me, 'member', _new)
  ON CONFLICT (group_id, member_id) DO UPDATE SET status = EXCLUDED.status;
  RETURN _new;
END $$;

CREATE OR REPLACE FUNCTION public.respond_travel_group_request(_membership uuid, _approve boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _group uuid;
BEGIN
  SELECT group_id INTO _group FROM public.travel_group_members WHERE id = _membership AND status = 'requested';
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  IF NOT public.is_travel_group_admin(_group) THEN RAISE EXCEPTION 'Only group admins can answer requests'; END IF;
  UPDATE public.travel_group_members SET status = CASE WHEN _approve THEN 'active' ELSE 'rejected' END
  WHERE id = _membership;
END $$;

-- Admins invite their accepted connections.
CREATE OR REPLACE FUNCTION public.invite_to_travel_group(_group uuid, _member uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  IF NOT public.is_travel_group_admin(_group) THEN RAISE EXCEPTION 'Only group admins can invite'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.connections WHERE status = 'accepted'
      AND ((requester_id = _me AND receiver_id = _member) OR (receiver_id = _me AND requester_id = _member))
  ) THEN RAISE EXCEPTION 'You can only invite your connections'; END IF;
  INSERT INTO public.travel_group_members (group_id, member_id, role, status, invited_by)
  VALUES (_group, _member, 'member', 'invited', _me)
  ON CONFLICT (group_id, member_id) DO UPDATE
    SET status = CASE WHEN travel_group_members.status = 'requested' THEN 'active' ELSE 'invited' END,
        invited_by = _me
    WHERE travel_group_members.status IN ('requested', 'rejected', 'invited');
END $$;

-- Leave a group, decline an invite or withdraw a request. The last admin hands over or deletes the group.
CREATE OR REPLACE FUNCTION public.leave_travel_group(_group uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  IF public.is_travel_group_admin(_group) AND (
    SELECT count(*) FROM public.travel_group_members WHERE group_id = _group AND role = 'admin' AND status = 'active'
  ) = 1 AND (
    SELECT count(*) FROM public.travel_group_members WHERE group_id = _group AND status = 'active'
  ) > 1 THEN
    RAISE EXCEPTION 'Make another member admin before you leave';
  END IF;
  DELETE FROM public.travel_group_members WHERE group_id = _group AND member_id = _me;
  -- An empty group is removed.
  DELETE FROM public.travel_groups g WHERE g.id = _group
    AND NOT EXISTS (SELECT 1 FROM public.travel_group_members WHERE group_id = _group AND status = 'active');
END $$;

-- Admins remove a member or make them admin.
CREATE OR REPLACE FUNCTION public.manage_travel_group_member(_membership uuid, _action text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE _group uuid; _member uuid;
BEGIN
  SELECT group_id, member_id INTO _group, _member FROM public.travel_group_members WHERE id = _membership;
  IF NOT FOUND THEN RAISE EXCEPTION 'Member not found'; END IF;
  IF NOT public.is_travel_group_admin(_group) THEN RAISE EXCEPTION 'Only group admins can manage members'; END IF;
  IF _member = public.current_member_id() THEN RAISE EXCEPTION 'Use Leave group for yourself'; END IF;
  IF _action = 'remove' THEN
    DELETE FROM public.travel_group_members WHERE id = _membership;
  ELSIF _action = 'make_admin' THEN
    UPDATE public.travel_group_members SET role = 'admin' WHERE id = _membership AND status = 'active';
  ELSE
    RAISE EXCEPTION 'Unknown action';
  END IF;
END $$;

-- Group chat with sender names, for active members.
CREATE OR REPLACE FUNCTION public.list_travel_group_messages(_group uuid)
RETURNS TABLE (id uuid, sender_id uuid, sender_name text, content text, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT msg.id, msg.sender_id, m.full_name, msg.content, msg.created_at
  FROM public.travel_group_messages msg
  JOIN public.members m ON m.id = msg.sender_id
  WHERE msg.group_id = _group AND public.is_travel_group_member(_group)
  ORDER BY msg.created_at DESC
  LIMIT 200
$$;

REVOKE ALL ON FUNCTION public.list_travel_groups(text) FROM public;
GRANT EXECUTE ON FUNCTION public.list_travel_groups(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.list_travel_group_members(uuid),
  public.create_travel_group(text, text, text[], boolean),
  public.update_travel_group(uuid, text, text, text[], boolean),
  public.join_travel_group(uuid),
  public.respond_travel_group_request(uuid, boolean),
  public.invite_to_travel_group(uuid, uuid),
  public.leave_travel_group(uuid),
  public.manage_travel_group_member(uuid, text),
  public.list_travel_group_messages(uuid)
TO authenticated;

ALTER PUBLICATION supabase_realtime ADD TABLE public.travel_group_messages;
