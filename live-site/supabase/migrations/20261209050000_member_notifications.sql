-- In-site notifications: a bell in the header shows what happened while a member was away.
-- Rows are only ever written by the SECURITY DEFINER triggers below, never by the browser.

CREATE TABLE IF NOT EXISTS public.member_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.members(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN (
    'message', 'connection_request', 'connection_accepted',
    'group_join_request', 'group_invite', 'group_approved'
  )),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '/messages',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS member_notifications_member_idx
  ON public.member_notifications(member_id, created_at DESC);

ALTER TABLE public.member_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read their own notifications" ON public.member_notifications
  FOR SELECT TO authenticated USING (member_id = public.current_member_id());

CREATE POLICY "Members mark their own notifications read" ON public.member_notifications
  FOR UPDATE TO authenticated
  USING (member_id = public.current_member_id())
  WITH CHECK (member_id = public.current_member_id());

-- Only read_at may change from the browser.
REVOKE UPDATE ON public.member_notifications FROM authenticated;
GRANT UPDATE (read_at) ON public.member_notifications TO authenticated;

-- ---------------------------------------------------------------- helper

CREATE OR REPLACE FUNCTION public.notify_member(
  _member uuid, _actor uuid, _kind text, _title text, _body text, _link text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF _member IS NULL OR _member = _actor THEN RETURN; END IF;
  INSERT INTO public.member_notifications (member_id, actor_id, kind, title, body, link)
  VALUES (_member, _actor, _kind, left(_title, 200), left(coalesce(_body, ''), 240), coalesce(_link, '/messages'));
END $$;

REVOKE ALL ON FUNCTION public.notify_member(uuid, uuid, text, text, text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.member_display_name(_member uuid)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT coalesce(nullif(btrim(full_name), ''), 'A member') FROM public.members WHERE id = _member $$;

-- ---------------------------------------------------------------- private messages

CREATE OR REPLACE FUNCTION public.tg_notify_private_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  -- One unread "message" notification per sender is enough; don't stack one per message.
  IF EXISTS (
    SELECT 1 FROM public.member_notifications
    WHERE member_id = NEW.receiver_id AND actor_id = NEW.sender_id
      AND kind = 'message' AND read_at IS NULL
  ) THEN
    UPDATE public.member_notifications
      SET body = left(NEW.content, 240), created_at = now()
      WHERE member_id = NEW.receiver_id AND actor_id = NEW.sender_id
        AND kind = 'message' AND read_at IS NULL;
    RETURN NEW;
  END IF;
  PERFORM public.notify_member(NEW.receiver_id, NEW.sender_id, 'message',
    'New message from ' || public.member_display_name(NEW.sender_id),
    NEW.content, '/messages');
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER notify_private_message AFTER INSERT ON public.private_messages
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_private_message();

-- ---------------------------------------------------------------- connections

CREATE OR REPLACE FUNCTION public.tg_notify_connection() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
    PERFORM public.notify_member(NEW.receiver_id, NEW.requester_id, 'connection_request',
      public.member_display_name(NEW.requester_id) || ' wants to connect with you',
      'Accept or decline the request.', '/messages');
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
    PERFORM public.notify_member(NEW.requester_id, NEW.receiver_id, 'connection_accepted',
      public.member_display_name(NEW.receiver_id) || ' accepted your connection request',
      'You can now message each other.', '/messages');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER notify_connection AFTER INSERT OR UPDATE OF status ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_connection();

-- ---------------------------------------------------------------- travel groups

CREATE OR REPLACE FUNCTION public.tg_notify_group_member() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _group text;
  _admin uuid;
BEGIN
  SELECT name INTO _group FROM public.travel_groups WHERE id = NEW.group_id;

  IF NEW.status = 'requested' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'requested') THEN
    FOR _admin IN
      SELECT member_id FROM public.travel_group_members
      WHERE group_id = NEW.group_id AND role = 'admin' AND status = 'active'
    LOOP
      PERFORM public.notify_member(_admin, NEW.member_id, 'group_join_request',
        public.member_display_name(NEW.member_id) || ' asked to join ' || _group,
        'Approve or decline the request.', '/messages');
    END LOOP;
  ELSIF NEW.status = 'invited' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'invited') THEN
    PERFORM public.notify_member(NEW.member_id, NEW.invited_by, 'group_invite',
      'You were invited to join ' || _group,
      'Open Messages & Groups to accept.', '/messages');
  ELSIF TG_OP = 'UPDATE' AND NEW.status = 'active' AND OLD.status = 'requested' THEN
    PERFORM public.notify_member(NEW.member_id, NULL, 'group_approved',
      'You''re in! Your request to join ' || _group || ' was approved',
      'Say hello to the group.', '/messages');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER notify_group_member AFTER INSERT OR UPDATE OF status ON public.travel_group_members
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_group_member();

-- ---------------------------------------------------------------- realtime

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.member_notifications;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
