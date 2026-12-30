-- Travel Stories (called Travel Articles before): videos and live streams, as links to YouTube, Facebook, TikTok, Vimeo or Twitch.
-- Nothing is uploaded: the video stays with that service, so it uses none of our storage.
-- The site that is live today keeps working after this runs, so run it before the new version goes live.
-- Needs 20261226121000_travel_articles.sql first. Safe to run twice.

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS live_at timestamptz;
GRANT SELECT (video_url, live_at) ON public.articles TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_video_link(_url text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(_url ~ '^https://(www\.youtube\.com|www\.facebook\.com|www\.tiktok\.com|vimeo\.com|www\.twitch\.tv)/[^[:space:]<>"]{1,250}$', false)
$$;

DROP FUNCTION IF EXISTS public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean);
CREATE OR REPLACE FUNCTION public.save_article(
  _id uuid, _title text, _body text, _destination text, _country text, _category uuid, _tags text[], _cover text,
  _likes boolean, _comments boolean, _sharing boolean, _publish boolean,
  _video text DEFAULT NULL, _live_at timestamptz DEFAULT NULL)
RETURNS TABLE (id uuid, slug text, status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _me uuid := public.current_member_id();
  a public.articles;
  _t text := btrim(coalesce(_title, '')); _b text := btrim(coalesce(_body, ''));
  _d text := btrim(coalesce(_destination, '')); _c text := btrim(coalesce(_country, ''));
  _p text := nullif(btrim(coalesce(_cover, '')), '');
  _v text := nullif(btrim(coalesce(_video, '')), '');
  _words int; _min int; _preview text; _target text; _slug text; _base text; _clean text[];
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Finish your profile before posting a story'; END IF;
  IF NOT public.is_premium_user() THEN RAISE EXCEPTION 'Posting comes with every plan'; END IF;
  IF length(_t) > 140 THEN RAISE EXCEPTION 'The title can have at most 140 characters'; END IF;
  IF length(_b) > 40000 THEN RAISE EXCEPTION 'The story text is too long'; END IF;
  IF length(_d) > 80 OR length(_c) > 80 THEN RAISE EXCEPTION 'Destination and country are too long'; END IF;
  IF _p IS NOT NULL AND _p !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$') THEN
    RAISE EXCEPTION 'Upload the photograph again';
  END IF;

  IF _v IS NOT NULL AND NOT public.is_video_link(_v) THEN
    RAISE EXCEPTION 'Use a video link from YouTube, Facebook, TikTok, Vimeo or Twitch';
  END IF;
  IF _live_at IS NOT NULL AND _v IS NULL THEN RAISE EXCEPTION 'Add the link to your live stream'; END IF;

  IF _id IS NULL THEN
    INSERT INTO public.articles (author_id, slug) VALUES (_me, 'draft-' || replace(gen_random_uuid()::text, '-', '')) RETURNING * INTO a;
    INSERT INTO public.article_contents (article_id) VALUES (a.id);
  ELSE
    SELECT * INTO a FROM public.articles x WHERE x.id = _id AND x.author_id = _me FOR UPDATE;
    IF a.id IS NULL THEN RAISE EXCEPTION 'You can only edit your own stories'; END IF;
  END IF;

  _words := public.article_word_count(_b);
  _min := CASE WHEN _v IS NULL THEN 50 ELSE 10 END;
  _target := CASE WHEN _publish OR a.status = 'published' THEN 'published' ELSE 'draft' END;
  IF _target = 'published' THEN
    IF length(_t) < 5 THEN RAISE EXCEPTION 'Add a title before publishing'; END IF;
    IF _words < _min THEN RAISE EXCEPTION 'Write at least % words before publishing', _min; END IF;
    IF _words > 1500 THEN RAISE EXCEPTION 'Stories can have at most 1,500 words (this one has %)', _words; END IF;
    IF _d = '' OR _c = '' THEN RAISE EXCEPTION 'Add the destination and country before publishing'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.article_categories k WHERE k.id = _category AND (k.active OR k.id = a.category_id)) THEN
      RAISE EXCEPTION 'Choose a category before publishing';
    END IF;
    IF _p IS NULL THEN RAISE EXCEPTION 'Add a photograph before publishing'; END IF;
  END IF;

  SELECT coalesce(array_agg(t), '{}') INTO _clean FROM (
    SELECT DISTINCT left(lower(btrim(x)), 30) AS t FROM unnest(coalesce(_tags, '{}')) x WHERE btrim(x) <> '' LIMIT 10) s;
  -- The address is fixed once an article has been published, so shared links keep working.
  IF a.published_at IS NULL THEN
    _base := btrim(left(btrim(regexp_replace(lower(_t), '[^a-z0-9]+', '-', 'g'), '-'), 70), '-');
    _slug := CASE WHEN _base = '' THEN 'article' ELSE _base END || '-' || left(replace(a.id::text, '-', ''), 6);
  ELSE
    _slug := a.slug;
  END IF;
  -- The few words that go with a video are open to everyone.
  _preview := CASE WHEN _v IS NOT NULL AND _words < 50 THEN _b ELSE public.article_free_preview(_b) END;

  UPDATE public.articles x SET title = _t, destination = _d, country = _c, category_id = _category, tags = _clean, cover_path = _p, video_url = _v, live_at = _live_at,
    slug = _slug, word_count = _words, excerpt = public.article_plain_excerpt(_preview), status = _target,
    allow_likes = coalesce(_likes, false), allow_comments = coalesce(_comments, false), allow_sharing = coalesce(_sharing, false),
    published_at = CASE WHEN _target = 'published' THEN coalesce(a.published_at, now()) ELSE a.published_at END, updated_at = now()
  WHERE x.id = a.id;
  UPDATE public.article_contents SET body = _b, preview = _preview WHERE article_id = a.id;
  RETURN QUERY SELECT a.id, _slug, _target;
END $$;

DROP FUNCTION IF EXISTS public.search_articles(text,text,uuid,uuid,boolean,text,integer,integer);
CREATE OR REPLACE FUNCTION public.search_articles(_q text DEFAULT '', _country text DEFAULT '', _author uuid DEFAULT NULL,
  _category uuid DEFAULT NULL, _featured boolean DEFAULT NULL, _sort text DEFAULT 'recent', _limit integer DEFAULT 12, _offset integer DEFAULT 0,
  _kind text DEFAULT NULL)
RETURNS TABLE (id uuid, slug text, title text, excerpt text, destination text, country text, category_name text, author_id uuid,
  author_name text, cover_path text, published_at timestamptz, word_count integer, featured boolean,
  allow_likes boolean, allow_comments boolean, allow_sharing boolean, likes_count integer, comments_count integer, shares_count integer, total bigint,
  video_url text, live_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH p AS (SELECT btrim(coalesce(_q, '')) AS q,
    '%' || replace(replace(replace(btrim(coalesce(_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat)
  SELECT a.id, a.slug, a.title, a.excerpt, a.destination, a.country, coalesce(c.name, ''), a.author_id,
    coalesce(nullif(btrim(m.full_name), ''), 'A member'), a.cover_path, a.published_at, a.word_count, a.featured,
    a.allow_likes, a.allow_comments, a.allow_sharing,
    CASE WHEN a.allow_likes THEN a.likes_count ELSE 0 END, CASE WHEN a.allow_comments THEN a.comments_count ELSE 0 END,
    CASE WHEN a.allow_sharing THEN a.shares_count ELSE 0 END, count(*) OVER (),
    a.video_url, a.live_at
  FROM public.articles a CROSS JOIN p JOIN public.members m ON m.id = a.author_id
  LEFT JOIN public.article_categories c ON c.id = a.category_id
  WHERE a.status = 'published' AND NOT a.hidden
    AND (p.q = '' OR a.title ILIKE p.pat OR a.excerpt ILIKE p.pat OR a.destination ILIKE p.pat OR a.country ILIKE p.pat
      OR m.full_name ILIKE p.pat OR c.name ILIKE p.pat OR array_to_string(a.tags, ' ') ILIKE p.pat)
    AND (coalesce(_country, '') = '' OR lower(a.country) = lower(btrim(_country)))
    AND (_author IS NULL OR a.author_id = _author)
    AND (_category IS NULL OR a.category_id = _category)
    AND (_featured IS NULL OR a.featured = _featured)
    AND CASE coalesce(_kind, '') WHEN 'text' THEN a.video_url IS NULL WHEN 'video' THEN a.video_url IS NOT NULL AND a.live_at IS NULL
      WHEN 'live' THEN a.live_at IS NOT NULL ELSE true END
  ORDER BY CASE WHEN _kind = 'live' AND _sort = 'recent' THEN a.live_at END DESC,
    CASE WHEN _sort = 'oldest' THEN a.published_at END ASC,
    CASE WHEN _sort = 'popular' THEN a.views_count + a.likes_count * 5 + a.comments_count * 3 + a.shares_count * 2 END DESC,
    CASE WHEN _sort = 'alpha' THEN lower(a.title) END ASC,
    a.published_at DESC, a.id
  LIMIT least(greatest(coalesce(_limit, 12), 1), 48) OFFSET greatest(coalesce(_offset, 0), 0)
$$;

-- The same functions as before; only their messages now say "story".
CREATE OR REPLACE FUNCTION public.unpublish_article(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.articles SET status = 'draft', featured = false, updated_at = now()
  WHERE id = _id AND author_id = public.current_member_id() AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Published story not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.delete_article(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.articles WHERE id = _id AND (author_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
  IF NOT FOUND THEN RAISE EXCEPTION 'Story not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_article_like(_id uuid, _on boolean) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id); _link text;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to like stories'; END IF;
  IF a.id IS NULL OR NOT a.allow_likes THEN RAISE EXCEPTION 'Likes are off for this story'; END IF;
  IF a.author_id = _me THEN RAISE EXCEPTION 'You can''t like your own story'; END IF;
  IF _on THEN
    INSERT INTO public.article_likes (article_id, member_id) VALUES (_id, _me) ON CONFLICT DO NOTHING;
    _link := '/travel-articles/' || a.slug;
    IF FOUND AND NOT EXISTS (SELECT 1 FROM public.member_notifications
        WHERE member_id = a.author_id AND actor_id = _me AND kind = 'reaction' AND link = _link) THEN
      PERFORM public.notify_member(a.author_id, _me, 'reaction', public.member_display_name(_me) || ' liked your story', a.title, _link);
    END IF;
  ELSE
    DELETE FROM public.article_likes WHERE article_id = _id AND member_id = _me;
  END IF;
  RETURN (SELECT likes_count FROM public.articles WHERE id = _id);
END $$;

CREATE OR REPLACE FUNCTION public.set_article_saved(_id uuid, _on boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to save stories'; END IF;
  IF NOT _on THEN DELETE FROM public.article_saves WHERE article_id = _id AND member_id = _me; RETURN; END IF;
  IF (public.open_article(_id)).id IS NULL THEN RAISE EXCEPTION 'Story not found'; END IF;
  INSERT INTO public.article_saves (article_id, member_id) VALUES (_id, _me) ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.add_article_comment(_id uuid, _content text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id);
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to comment'; END IF;
  IF a.id IS NULL OR NOT a.allow_comments THEN RAISE EXCEPTION 'Comments are off for this story'; END IF;
  INSERT INTO public.article_comments (article_id, member_id, content) VALUES (_id, _me, btrim(_content));
  PERFORM public.notify_member(a.author_id, _me, 'comment', public.member_display_name(_me) || ' commented on your story',
    btrim(_content), '/travel-articles/' || a.slug);
END $$;

CREATE OR REPLACE FUNCTION public.report_article(_id uuid, _reason text, _details text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id);
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to report a story'; END IF;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Story not found'; END IF;
  INSERT INTO public.article_reports (article_id, reporter_id, reason, details)
  VALUES (_id, _me, _reason, left(btrim(coalesce(_details, '')), 1000))
  ON CONFLICT (article_id, reporter_id) DO UPDATE SET reason = EXCLUDED.reason, details = EXCLUDED.details, status = 'open', created_at = now();
  PERFORM public.notify_admins('article_update', 'A story was reported', a.title, '/admin?section=articles');
END $$;

CREATE OR REPLACE FUNCTION public.admin_moderate_article(_id uuid, _featured boolean, _hidden boolean, _note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.articles;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO a FROM public.articles WHERE id = _id FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Story not found'; END IF;
  UPDATE public.articles SET featured = _featured AND NOT _hidden AND status = 'published', hidden = _hidden,
    admin_note = left(btrim(coalesce(_note, '')), 500) WHERE id = _id;
  IF _hidden IS DISTINCT FROM a.hidden THEN
    PERFORM public.notify_member(a.author_id, NULL, 'article_update',
      CASE WHEN _hidden THEN 'Your story was hidden by our team' ELSE 'Your story is visible again' END,
      a.title || CASE WHEN _hidden AND btrim(coalesce(_note, '')) <> '' THEN ': ' || btrim(_note) ELSE '' END, '/dashboard?section=articles');
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean,text,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean,text,timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_articles(text,text,uuid,uuid,boolean,text,integer,integer,text) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
