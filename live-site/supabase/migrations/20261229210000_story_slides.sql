-- Travel Stories: authors choose how a story looks (classic, magazine, travel diary) or make it a slide show with sound.
-- Slide pictures and sound are kept in our own storage, so there are limits: 20 slides and 10 minutes of sound a show,
-- 3 minutes a slide, 100 MB a member.
-- The site that is live today keeps working after this runs, so run it before the new version goes live.
-- Needs 20261229190000_article_videos.sql first. Safe to run twice.

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS look text NOT NULL DEFAULT 'classic' CHECK (look IN ('classic', 'magazine', 'diary', 'slides')),
  ADD COLUMN IF NOT EXISTS slide_count integer NOT NULL DEFAULT 0;
GRANT SELECT (look, slide_count) ON public.articles TO anon, authenticated;
-- The slides sit next to the text, which nobody can read directly.
ALTER TABLE public.article_contents ADD COLUMN IF NOT EXISTS slides jsonb NOT NULL DEFAULT '[]';

-- ---------------------------------------------------------------- pictures and sound

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('story-media', 'story-media', true, 1677721, ARRAY['image/jpeg', 'audio/mpeg'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE OR REPLACE FUNCTION public.story_media_has_room() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum((o.metadata->>'size')::bigint), 0) < 100 * 1024 * 1024
  FROM storage.objects o WHERE o.bucket_id = 'story-media' AND (storage.foldername(o.name))[1] = auth.uid()::text
$$;
REVOKE EXECUTE ON FUNCTION public.story_media_has_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.story_media_has_room() TO authenticated;

DROP POLICY IF EXISTS "Members upload story media" ON storage.objects;
CREATE POLICY "Members upload story media" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'story-media' AND name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.(jpg|mp3)$')
    AND public.is_premium_user() AND public.story_media_has_room());
-- Deleting through the storage service also needs the right to see the file.
DROP POLICY IF EXISTS "Members see their story media" ON storage.objects;
CREATE POLICY "Members see their story media" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'story-media' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Members delete their story media" ON storage.objects;
CREATE POLICY "Members delete their story media" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'story-media' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- writing

-- Keeps only the fields we know, and refuses files that aren't the author's own.
CREATE OR REPLACE FUNCTION public.clean_story_slides(_slides jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE
  _file text := '^' || auth.uid()::text || '/[0-9a-f-]{36}\.';
  _x jsonb; _photo text; _sound text; _text text; _secs int; _total int := 0; _out jsonb := '[]';
BEGIN
  IF jsonb_typeof(coalesce(_slides, '[]')) <> 'array' THEN RAISE EXCEPTION 'The slides could not be read'; END IF;
  IF jsonb_array_length(coalesce(_slides, '[]')) > 20 THEN RAISE EXCEPTION 'A slide show can have at most 20 slides'; END IF;
  FOR _x IN SELECT v FROM jsonb_array_elements(coalesce(_slides, '[]')) WITH ORDINALITY e(v, n) ORDER BY n LOOP
    _photo := nullif(_x->>'photo', ''); _sound := nullif(_x->>'sound', ''); _text := btrim(coalesce(_x->>'text', ''));
    IF _photo !~ (_file || 'jpg$') OR _sound !~ (_file || 'mp3$') THEN RAISE EXCEPTION 'Upload the picture or sound again'; END IF;
    IF length(_text) > 200 THEN RAISE EXCEPTION 'The text on a slide can have at most 200 characters'; END IF;
    _secs := CASE WHEN _sound IS NULL THEN 0 ELSE least(greatest(coalesce(floor((_x->>'secs')::numeric), 1), 1), 9999)::int END;
    IF _secs > 180 THEN RAISE EXCEPTION 'The sound on a slide can last at most 3 minutes'; END IF;
    _total := _total + _secs;
    _out := _out || jsonb_build_object('photo', _photo, 'sound', _sound, 'secs', _secs, 'text', _text,
      'look', CASE WHEN _x->>'look' IN ('whole', 'cover', 'center', 'side') THEN _x->>'look' ELSE 'cover' END,
      'color', CASE WHEN _x->>'color' IN ('navy', 'gold', 'forest', 'cream') THEN _x->>'color' ELSE 'navy' END);
  END LOOP;
  IF _total > 600 THEN RAISE EXCEPTION 'A slide show can have at most 10 minutes of sound'; END IF;
  RETURN _out;
END $$;
REVOKE EXECUTE ON FUNCTION public.clean_story_slides(jsonb) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean,text,timestamptz);
CREATE OR REPLACE FUNCTION public.save_article(
  _id uuid, _title text, _body text, _destination text, _country text, _category uuid, _tags text[], _cover text,
  _likes boolean, _comments boolean, _sharing boolean, _publish boolean,
  _video text DEFAULT NULL, _live_at timestamptz DEFAULT NULL,
  _look text DEFAULT 'classic', _slides jsonb DEFAULT NULL)
RETURNS TABLE (id uuid, slug text, status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _me uuid := public.current_member_id();
  a public.articles;
  _t text := btrim(coalesce(_title, '')); _b text := btrim(coalesce(_body, ''));
  _d text := btrim(coalesce(_destination, '')); _c text := btrim(coalesce(_country, ''));
  _p text := nullif(btrim(coalesce(_cover, '')), '');
  _v text := nullif(btrim(coalesce(_video, '')), '');
  _l text := coalesce(_look, 'classic'); _s jsonb := '[]';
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

  IF _l NOT IN ('classic', 'magazine', 'diary', 'slides') THEN RAISE EXCEPTION 'Choose one of the looks'; END IF;
  IF _l = 'slides' THEN
    IF _v IS NOT NULL THEN RAISE EXCEPTION 'Post a slide show or a video, not both in one story'; END IF;
    _s := public.clean_story_slides(_slides);
  END IF;

  IF _id IS NULL THEN
    INSERT INTO public.articles (author_id, slug) VALUES (_me, 'draft-' || replace(gen_random_uuid()::text, '-', '')) RETURNING * INTO a;
    INSERT INTO public.article_contents (article_id) VALUES (a.id);
  ELSE
    SELECT * INTO a FROM public.articles x WHERE x.id = _id AND x.author_id = _me FOR UPDATE;
    IF a.id IS NULL THEN RAISE EXCEPTION 'You can only edit your own stories'; END IF;
  END IF;

  _words := public.article_word_count(_b);
  _min := CASE WHEN _v IS NULL AND _l <> 'slides' THEN 50 ELSE 10 END;
  _target := CASE WHEN _publish OR a.status = 'published' THEN 'published' ELSE 'draft' END;
  IF _target = 'published' THEN
    IF length(_t) < 5 THEN RAISE EXCEPTION 'Add a title before publishing'; END IF;
    IF _l = 'slides' AND jsonb_array_length(_s) < 2 THEN RAISE EXCEPTION 'Add at least 2 slides before publishing'; END IF;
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
  -- The few words that go with a video or slide show are open to everyone.
  _preview := CASE WHEN (_v IS NOT NULL OR _l = 'slides') AND _words < 50 THEN _b ELSE public.article_free_preview(_b) END;

  UPDATE public.articles x SET title = _t, destination = _d, country = _c, category_id = _category, tags = _clean, cover_path = _p, video_url = _v, live_at = _live_at, look = _l, slide_count = jsonb_array_length(_s),
    slug = _slug, word_count = _words, excerpt = public.article_plain_excerpt(_preview), status = _target,
    allow_likes = coalesce(_likes, false), allow_comments = coalesce(_comments, false), allow_sharing = coalesce(_sharing, false),
    published_at = CASE WHEN _target = 'published' THEN coalesce(a.published_at, now()) ELSE a.published_at END, updated_at = now()
  WHERE x.id = a.id;
  UPDATE public.article_contents SET body = _b, preview = _preview, slides = _s WHERE article_id = a.id;
  RETURN QUERY SELECT a.id, _slug, _target;
END $$;


-- ---------------------------------------------------------------- reading

-- The same rule as the text: a plan opens every slide, everyone else sees the first 40%.
CREATE OR REPLACE FUNCTION public.get_story_slides(_id uuid) RETURNS TABLE (access text, total integer, slides jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.articles; _own boolean; _all jsonb; _n int;
BEGIN
  SELECT * INTO a FROM public.articles x WHERE x.id = _id;
  IF a.id IS NULL THEN RETURN; END IF;
  _own := auth.uid() IS NOT NULL AND (coalesce(a.author_id = public.current_member_id(), false) OR public.has_role(auth.uid(), 'admin'));
  IF NOT _own AND (a.status <> 'published' OR a.hidden) THEN RETURN; END IF;
  SELECT c.slides INTO _all FROM public.article_contents c WHERE c.article_id = _id;
  _n := jsonb_array_length(_all);
  IF _own OR (auth.uid() IS NOT NULL AND public.is_premium_user()) THEN RETURN QUERY SELECT 'full'::text, _n, _all; RETURN; END IF;
  RETURN QUERY SELECT 'preview'::text, _n, coalesce(jsonb_agg(v ORDER BY o), '[]')
    FROM jsonb_array_elements(_all) WITH ORDINALITY e(v, o) WHERE o <= ceil(_n * 0.4);
END $$;

DROP FUNCTION IF EXISTS public.search_articles(text,text,uuid,uuid,boolean,text,integer,integer,text);
CREATE OR REPLACE FUNCTION public.search_articles(_q text DEFAULT '', _country text DEFAULT '', _author uuid DEFAULT NULL,
  _category uuid DEFAULT NULL, _featured boolean DEFAULT NULL, _sort text DEFAULT 'recent', _limit integer DEFAULT 12, _offset integer DEFAULT 0,
  _kind text DEFAULT NULL)
RETURNS TABLE (id uuid, slug text, title text, excerpt text, destination text, country text, category_name text, author_id uuid,
  author_name text, cover_path text, published_at timestamptz, word_count integer, featured boolean,
  allow_likes boolean, allow_comments boolean, allow_sharing boolean, likes_count integer, comments_count integer, shares_count integer, total bigint,
  video_url text, live_at timestamptz, look text, slide_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH p AS (SELECT btrim(coalesce(_q, '')) AS q,
    '%' || replace(replace(replace(btrim(coalesce(_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat)
  SELECT a.id, a.slug, a.title, a.excerpt, a.destination, a.country, coalesce(c.name, ''), a.author_id,
    coalesce(nullif(btrim(m.full_name), ''), 'A member'), a.cover_path, a.published_at, a.word_count, a.featured,
    a.allow_likes, a.allow_comments, a.allow_sharing,
    CASE WHEN a.allow_likes THEN a.likes_count ELSE 0 END, CASE WHEN a.allow_comments THEN a.comments_count ELSE 0 END,
    CASE WHEN a.allow_sharing THEN a.shares_count ELSE 0 END, count(*) OVER (),
    a.video_url, a.live_at, a.look, a.slide_count
  FROM public.articles a CROSS JOIN p JOIN public.members m ON m.id = a.author_id
  LEFT JOIN public.article_categories c ON c.id = a.category_id
  WHERE a.status = 'published' AND NOT a.hidden
    AND (p.q = '' OR a.title ILIKE p.pat OR a.excerpt ILIKE p.pat OR a.destination ILIKE p.pat OR a.country ILIKE p.pat
      OR m.full_name ILIKE p.pat OR c.name ILIKE p.pat OR array_to_string(a.tags, ' ') ILIKE p.pat)
    AND (coalesce(_country, '') = '' OR lower(a.country) = lower(btrim(_country)))
    AND (_author IS NULL OR a.author_id = _author)
    AND (_category IS NULL OR a.category_id = _category)
    AND (_featured IS NULL OR a.featured = _featured)
    AND CASE coalesce(_kind, '') WHEN 'text' THEN a.video_url IS NULL AND a.look <> 'slides' WHEN 'slides' THEN a.look = 'slides' WHEN 'video' THEN a.video_url IS NOT NULL AND a.live_at IS NULL
      WHEN 'live' THEN a.live_at IS NOT NULL ELSE true END
  ORDER BY CASE WHEN _kind = 'live' AND _sort = 'recent' THEN a.live_at END DESC,
    CASE WHEN _sort = 'oldest' THEN a.published_at END ASC,
    CASE WHEN _sort = 'popular' THEN a.views_count + a.likes_count * 5 + a.comments_count * 3 + a.shares_count * 2 END DESC,
    CASE WHEN _sort = 'alpha' THEN lower(a.title) END ASC,
    a.published_at DESC, a.id
  LIMIT least(greatest(coalesce(_limit, 12), 1), 48) OFFSET greatest(coalesce(_offset, 0), 0)
$$;


REVOKE EXECUTE ON FUNCTION public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean,text,timestamptz,text,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean,text,timestamptz,text,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_articles(text,text,uuid,uuid,boolean,text,integer,integer,text), public.get_story_slides(uuid) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
