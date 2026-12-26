-- Trip sharing: owner switches for likes, comments and sharing, commenter names,
-- share counts and notifications. Works with the existing trip_likes, trip_comments
-- and trip_bookmarks tables. Nothing already stored is changed or removed.

-- ---------------------------------------------------------------- once-a-day counting
-- Views, ad clicks and shares count once per visitor per day. A visitor is stored
-- only as a salted hash of their address, and rows are cleared after two days.

CREATE TABLE public.viewer_salt (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  salt text NOT NULL DEFAULT gen_random_uuid()::text
);
INSERT INTO public.viewer_salt DEFAULT VALUES;
ALTER TABLE public.viewer_salt ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.viewer_salt FROM anon, authenticated;

CREATE TABLE public.viewer_events (
  kind text NOT NULL,
  item_id uuid NOT NULL,
  viewer text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  PRIMARY KEY (kind, item_id, viewer, day)
);
CREATE INDEX viewer_events_day_idx ON public.viewer_events (day);
ALTER TABLE public.viewer_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.viewer_events FROM anon, authenticated;

-- True the first time this visitor does this today.
CREATE OR REPLACE FUNCTION public.first_event_today(_kind text, _item uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _headers json := nullif(current_setting('request.headers', true), '')::json;
  _who text;
BEGIN
  _who := coalesce(
    _headers ->> 'cf-connecting-ip',
    btrim(split_part(_headers ->> 'x-forwarded-for', ',', 1)),
    auth.uid()::text,
    'unknown');
  INSERT INTO public.viewer_events (kind, item_id, viewer)
  SELECT _kind, _item, md5(s.salt || _who) FROM public.viewer_salt s
  ON CONFLICT DO NOTHING;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.first_event_today(text, uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- notifications

ALTER TABLE public.member_notifications DROP CONSTRAINT IF EXISTS member_notifications_kind_check;
ALTER TABLE public.member_notifications ADD CONSTRAINT member_notifications_kind_check CHECK (kind IN (
  'message', 'connection_request', 'connection_accepted', 'group_join_request', 'group_invite', 'group_approved',
  'creator_commission', 'creator_verified', 'trial_ending', 'plan_ended', 'plan_ending', 'agent_quote',
  'reaction', 'comment', 'article_update', 'ad_update'));

CREATE OR REPLACE FUNCTION public.notify_admins(_kind text, _title text, _body text, _link text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT public.notify_member(m.id, NULL, _kind, _title, _body, _link)
  FROM public.members m JOIN public.user_roles r ON r.user_id = m.user_id AND r.role = 'admin';
$$;
REVOKE ALL ON FUNCTION public.notify_admins(text, text, text, text) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------- owner switches
-- No row means everything is on, which is how every trip works today.

CREATE TABLE public.trip_social_settings (
  trip_id uuid PRIMARY KEY REFERENCES public.trips(id) ON DELETE CASCADE,
  allow_likes boolean NOT NULL DEFAULT true,
  allow_comments boolean NOT NULL DEFAULT true,
  allow_sharing boolean NOT NULL DEFAULT true,
  shares_count integer NOT NULL DEFAULT 0
);
ALTER TABLE public.trip_social_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trip_social_settings FROM anon, authenticated;
GRANT SELECT ON public.trip_social_settings TO anon, authenticated;
CREATE POLICY "Trip switches follow the trip" ON public.trip_social_settings FOR SELECT
  USING (EXISTS (SELECT 1 FROM public.trips t WHERE t.id = trip_id));

CREATE OR REPLACE FUNCTION public.owns_trip_or_admin(_trip uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.trips WHERE id = _trip AND user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin'))
$$;

CREATE OR REPLACE FUNCTION public.trip_social_allows(_trip uuid, _what text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.trips t
    LEFT JOIN public.trip_social_settings s ON s.trip_id = t.id
    WHERE t.id = _trip
      AND ((t.is_public AND t.status = 'published') OR t.user_id = auth.uid())
      AND coalesce(CASE _what WHEN 'likes' THEN s.allow_likes WHEN 'comments' THEN s.allow_comments
                              WHEN 'sharing' THEN s.allow_sharing ELSE false END, true))
$$;

CREATE OR REPLACE FUNCTION public.set_trip_social(_trip uuid, _likes boolean, _comments boolean, _sharing boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.trips WHERE id = _trip AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Only the trip''s author can change this';
  END IF;
  INSERT INTO public.trip_social_settings (trip_id, allow_likes, allow_comments, allow_sharing)
  VALUES (_trip, _likes, _comments, _sharing)
  ON CONFLICT (trip_id) DO UPDATE SET allow_likes = _likes, allow_comments = _comments, allow_sharing = _sharing;
END $$;
REVOKE ALL ON FUNCTION public.set_trip_social(uuid, boolean, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_trip_social(uuid, boolean, boolean, boolean) TO authenticated;

-- ---------------------------------------------------------------- tighter rules
-- Restrictive policies add to the existing ones: private trips can no longer be
-- liked or commented on by id, and a switched-off function is off on the server too.

CREATE POLICY "Likes only where the trip allows them" ON public.trip_likes AS RESTRICTIVE FOR INSERT
  WITH CHECK (public.trip_social_allows(trip_id, 'likes'));
CREATE POLICY "Likes seen only where the trip allows them" ON public.trip_likes AS RESTRICTIVE FOR SELECT
  USING (user_id = auth.uid() OR public.trip_social_allows(trip_id, 'likes') OR public.owns_trip_or_admin(trip_id));
CREATE POLICY "Comments only where the trip allows them" ON public.trip_comments AS RESTRICTIVE FOR INSERT
  WITH CHECK (public.trip_social_allows(trip_id, 'comments'));
CREATE POLICY "Comment edits stay on an allowed trip" ON public.trip_comments AS RESTRICTIVE FOR UPDATE
  USING (true) WITH CHECK (auth.uid() = user_id AND public.trip_social_allows(trip_id, 'comments'));
CREATE POLICY "Comments seen only where the trip allows them" ON public.trip_comments AS RESTRICTIVE FOR SELECT
  USING (user_id = auth.uid() OR public.trip_social_allows(trip_id, 'comments') OR public.owns_trip_or_admin(trip_id));
CREATE POLICY "Trip authors and admins can delete comments" ON public.trip_comments FOR DELETE TO authenticated
  USING (public.owns_trip_or_admin(trip_id));

ALTER TABLE public.trip_comments ADD CONSTRAINT trip_comments_length
  CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000) NOT VALID;

-- A deleted trip takes its likes and comments with it. NOT VALID: rows left behind
-- by trips deleted earlier don't stop this from running.
ALTER TABLE public.trip_likes ADD CONSTRAINT trip_likes_trip_id_fkey
  FOREIGN KEY (trip_id) REFERENCES public.trips(id) ON DELETE CASCADE NOT VALID;
ALTER TABLE public.trip_comments ADD CONSTRAINT trip_comments_trip_id_fkey
  FOREIGN KEY (trip_id) REFERENCES public.trips(id) ON DELETE CASCADE NOT VALID;

-- Comments with the writer's name.
CREATE OR REPLACE FUNCTION public.list_trip_comments(_trip uuid)
RETURNS TABLE (id uuid, member_id uuid, author_name text, avatar_url text, content text, created_at timestamptz, can_delete boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, m.id, coalesce(nullif(btrim(m.full_name), ''), 'A member'), m.avatar_url, c.content, c.created_at,
         (auth.uid() IS NOT NULL AND c.user_id = auth.uid()) OR public.owns_trip_or_admin(_trip)
  FROM public.trip_comments c
  LEFT JOIN public.members m ON m.user_id = c.user_id
  WHERE c.trip_id = _trip AND (public.trip_social_allows(_trip, 'comments') OR public.owns_trip_or_admin(_trip))
  ORDER BY c.created_at DESC LIMIT 100
$$;
GRANT EXECUTE ON FUNCTION public.list_trip_comments(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_trip_share(_trip uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.trip_social_allows(_trip, 'sharing') OR NOT public.first_event_today('trip_share', _trip) THEN RETURN; END IF;
  INSERT INTO public.trip_social_settings (trip_id, shares_count) VALUES (_trip, 1)
  ON CONFLICT (trip_id) DO UPDATE SET shares_count = trip_social_settings.shares_count + 1;
END $$;
GRANT EXECUTE ON FUNCTION public.record_trip_share(uuid) TO anon, authenticated;

-- ---------------------------------------------------------------- tell the author

CREATE OR REPLACE FUNCTION public.tg_notify_trip_social() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t record; _actor uuid; _link text := '/trip/' || NEW.trip_id;
BEGIN
  SELECT member_id, title INTO t FROM public.trips WHERE id = NEW.trip_id;
  SELECT id INTO _actor FROM public.members WHERE user_id = NEW.user_id;
  IF t.member_id IS NULL OR _actor IS NULL THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'trip_likes' THEN
    -- Liking, unliking and liking again sends one notification, not three.
    IF NOT EXISTS (SELECT 1 FROM public.member_notifications
                   WHERE member_id = t.member_id AND actor_id = _actor AND kind = 'reaction' AND link = _link) THEN
      PERFORM public.notify_member(t.member_id, _actor, 'reaction',
        public.member_display_name(_actor) || ' liked your trip', t.title, _link);
    END IF;
  ELSE
    PERFORM public.notify_member(t.member_id, _actor, 'comment',
      public.member_display_name(_actor) || ' commented on your trip', NEW.content, _link);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.tg_notify_trip_social() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER trip_likes_notify AFTER INSERT ON public.trip_likes FOR EACH ROW EXECUTE FUNCTION public.tg_notify_trip_social();
CREATE TRIGGER trip_comments_notify AFTER INSERT ON public.trip_comments FOR EACH ROW EXECUTE FUNCTION public.tg_notify_trip_social();
