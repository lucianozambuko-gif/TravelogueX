-- Travel articles, written by members on a plan (or in their free week).
-- Visitors see the summary, free members the first 40%, members on a plan everything.
-- The author decides, per article, whether readers can like, comment and share.
-- Needs 20261226120000_trip_sharing.sql first.

-- ---------------------------------------------------------------- text helpers

CREATE OR REPLACE FUNCTION public.article_word_count(_body text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT count(*)::int FROM regexp_matches(regexp_replace(coalesce(_body, ''), '\]\([^)]*\)', ' ', 'g'), '\S*[[:alnum:]]\S*', 'g')
$$;

-- The first 40% of the words, cut at a paragraph where possible.
CREATE OR REPLACE FUNCTION public.article_free_preview(_body text, _percent integer DEFAULT 40) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE
  _allow int := floor(public.article_word_count(_body) * _percent / 100.0);
  _blocks text[] := regexp_split_to_array(replace(coalesce(_body, ''), E'\r', ''), E'\n[ \t]*\n+');
  _n int := coalesce(array_length(_blocks, 1), 0);
  _used int := 0; _w int; _out text := ''; _i int := 1; _tokens text[];
BEGIN
  IF _allow <= 0 THEN RETURN ''; END IF;
  WHILE _i <= _n LOOP
    _w := public.article_word_count(_blocks[_i]);
    EXIT WHEN _used + _w > _allow;
    IF _w > 0 THEN
      _out := _out || CASE WHEN _out = '' THEN '' ELSE E'\n\n' END || _blocks[_i];
      _used := _used + _w;
    END IF;
    _i := _i + 1;
  END LOOP;
  IF _i <= _n AND _used < _allow * 0.75 THEN
    _tokens := regexp_split_to_array(btrim(_blocks[_i]), '\s+');
    _out := _out || CASE WHEN _out = '' THEN '' ELSE E'\n\n' END || array_to_string(_tokens[1:_allow - _used], ' ') || ' …';
  END IF;
  RETURN _out;
END $$;

CREATE OR REPLACE FUNCTION public.article_plain_excerpt(_preview text, _words integer DEFAULT 45) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE _plain text; _tokens text[];
BEGIN
  _plain := regexp_replace(coalesce(_preview, ''), '\[([^\]]*)\]\([^)]*\)', '\1', 'g');
  _plain := regexp_replace(_plain, '(^|\n)\s*(#{1,6}|[-*]|\d+\.)\s+', '\1', 'g');
  _plain := btrim(regexp_replace(regexp_replace(_plain, '[*_`#>]', '', 'g'), '\s+', ' ', 'g'));
  _tokens := regexp_split_to_array(_plain, ' ');
  IF array_length(_tokens, 1) <= _words THEN RETURN _plain; END IF;
  RETURN array_to_string(_tokens[1:_words], ' ') || ' …';
END $$;

-- ---------------------------------------------------------------- tables

CREATE TABLE public.article_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE CHECK (length(btrim(name)) BETWEEN 2 AND 60),
  active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0
);
ALTER TABLE public.article_categories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_categories FROM anon, authenticated;
GRANT SELECT ON public.article_categories TO anon, authenticated;
GRANT INSERT, UPDATE ON public.article_categories TO authenticated;
CREATE POLICY "Categories are public" ON public.article_categories FOR SELECT USING (true);
CREATE POLICY "Admins add categories" ON public.article_categories FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins edit categories" ON public.article_categories FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.article_categories (name, sort) VALUES
  ('Destinations and Places', 1), ('Cities', 2), ('Countries', 3), ('Local Culture', 4), ('Food and Gastronomy', 5),
  ('Community-Based Tourism', 6), ('Sustainable Tourism', 7), ('Nature and Wildlife', 8), ('Heritage and History', 9),
  ('Beaches and Islands', 10), ('Adventure and Outdoor Activities', 11), ('Local Experiences', 12), ('Travel Tips', 13),
  ('Transport and Accessibility', 14), ('Accommodation', 15), ('Festivals and Events', 16), ('Responsible Travel', 17);

CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  slug text NOT NULL UNIQUE,
  title text NOT NULL DEFAULT '' CHECK (length(title) <= 140),
  destination text NOT NULL DEFAULT '' CHECK (length(destination) <= 80),
  country text NOT NULL DEFAULT '' CHECK (length(country) <= 80),
  category_id uuid REFERENCES public.article_categories(id),
  tags text[] NOT NULL DEFAULT '{}',
  cover_path text,
  excerpt text NOT NULL DEFAULT '',
  word_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  hidden boolean NOT NULL DEFAULT false,
  featured boolean NOT NULL DEFAULT false,
  allow_likes boolean NOT NULL DEFAULT false,
  allow_comments boolean NOT NULL DEFAULT false,
  allow_sharing boolean NOT NULL DEFAULT false,
  views_count integer NOT NULL DEFAULT 0,
  likes_count integer NOT NULL DEFAULT 0,
  comments_count integer NOT NULL DEFAULT 0,
  shares_count integer NOT NULL DEFAULT 0,
  admin_note text NOT NULL DEFAULT '',
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX articles_author_idx ON public.articles (author_id, updated_at DESC);
CREATE INDEX articles_published_idx ON public.articles (status, published_at DESC);
CREATE INDEX articles_category_idx ON public.articles (category_id);
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.articles FROM anon, authenticated;
-- Everything except admin_note, which only the author and admins get (my_articles, admin_list_articles).
GRANT SELECT (id, author_id, slug, title, destination, country, category_id, tags, cover_path, excerpt, word_count, status,
  hidden, featured, allow_likes, allow_comments, allow_sharing, views_count, likes_count, comments_count, shares_count,
  published_at, created_at, updated_at) ON public.articles TO anon, authenticated;
CREATE POLICY "Published articles are public" ON public.articles FOR SELECT USING (status = 'published' AND NOT hidden);
CREATE POLICY "Authors and admins see their articles" ON public.articles FOR SELECT TO authenticated
  USING (author_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));

-- The text is never readable directly: get_article_text checks who is asking.
CREATE TABLE public.article_contents (
  article_id uuid PRIMARY KEY REFERENCES public.articles(id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '' CHECK (length(body) <= 40000),
  preview text NOT NULL DEFAULT ''
);
ALTER TABLE public.article_contents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_contents FROM anon, authenticated;

CREATE TABLE public.article_likes (
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (article_id, member_id)
);
CREATE INDEX article_likes_member_idx ON public.article_likes (member_id);
CREATE TABLE public.article_saves (LIKE public.article_likes INCLUDING ALL);
ALTER TABLE public.article_saves
  ADD FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE,
  ADD FOREIGN KEY (member_id) REFERENCES public.members(id) ON DELETE CASCADE;
ALTER TABLE public.article_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_saves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_likes, public.article_saves FROM anon, authenticated;
GRANT SELECT ON public.article_likes, public.article_saves TO authenticated;
CREATE POLICY "Own article likes" ON public.article_likes FOR SELECT TO authenticated USING (member_id = public.current_member_id());
CREATE POLICY "Own saved articles" ON public.article_saves FOR SELECT TO authenticated USING (member_id = public.current_member_id());

CREATE TABLE public.article_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX article_comments_article_idx ON public.article_comments (article_id, created_at DESC);
CREATE INDEX article_comments_member_idx ON public.article_comments (member_id);
ALTER TABLE public.article_comments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_comments FROM anon, authenticated;

CREATE TABLE public.article_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('inappropriate', 'abuse', 'copyright', 'misleading', 'spam', 'other')),
  details text NOT NULL DEFAULT '' CHECK (length(details) <= 1000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'actioned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (article_id, reporter_id)
);
CREATE INDEX article_reports_reporter_idx ON public.article_reports (reporter_id);
ALTER TABLE public.article_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.article_reports FROM anon, authenticated;

-- Totals on the article row.
CREATE OR REPLACE FUNCTION public.tg_article_totals() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _id uuid := coalesce(NEW.article_id, OLD.article_id);
BEGIN
  IF TG_TABLE_NAME = 'article_likes' THEN
    UPDATE public.articles SET likes_count = (SELECT count(*) FROM public.article_likes WHERE article_id = _id) WHERE id = _id;
  ELSE
    UPDATE public.articles SET comments_count = (SELECT count(*) FROM public.article_comments WHERE article_id = _id) WHERE id = _id;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.tg_article_totals() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER article_likes_total AFTER INSERT OR DELETE ON public.article_likes FOR EACH ROW EXECUTE FUNCTION public.tg_article_totals();
CREATE TRIGGER article_comments_total AFTER INSERT OR DELETE ON public.article_comments FOR EACH ROW EXECUTE FUNCTION public.tg_article_totals();

-- ---------------------------------------------------------------- photographs

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('article-photos', 'article-photos', true, 3145728, ARRAY['image/jpeg']);
CREATE POLICY "Members upload article photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'article-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Members delete their article photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'article-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- writing

CREATE OR REPLACE FUNCTION public.save_article(
  _id uuid, _title text, _body text, _destination text, _country text, _category uuid, _tags text[], _cover text,
  _likes boolean, _comments boolean, _sharing boolean, _publish boolean)
RETURNS TABLE (id uuid, slug text, status text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _me uuid := public.current_member_id();
  a public.articles;
  _t text := btrim(coalesce(_title, '')); _b text := btrim(coalesce(_body, ''));
  _d text := btrim(coalesce(_destination, '')); _c text := btrim(coalesce(_country, ''));
  _p text := nullif(btrim(coalesce(_cover, '')), '');
  _words int; _preview text; _target text; _slug text; _base text; _clean text[];
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Finish your profile before writing an article'; END IF;
  IF NOT public.is_premium_user() THEN RAISE EXCEPTION 'Writing articles comes with every plan'; END IF;
  IF length(_t) > 140 THEN RAISE EXCEPTION 'The title can have at most 140 characters'; END IF;
  IF length(_b) > 40000 THEN RAISE EXCEPTION 'The article text is too long'; END IF;
  IF length(_d) > 80 OR length(_c) > 80 THEN RAISE EXCEPTION 'Destination and country are too long'; END IF;
  IF _p IS NOT NULL AND _p !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.jpg$') THEN
    RAISE EXCEPTION 'Upload the photograph again';
  END IF;

  IF _id IS NULL THEN
    INSERT INTO public.articles (author_id, slug) VALUES (_me, 'draft-' || replace(gen_random_uuid()::text, '-', '')) RETURNING * INTO a;
    INSERT INTO public.article_contents (article_id) VALUES (a.id);
  ELSE
    SELECT * INTO a FROM public.articles x WHERE x.id = _id AND x.author_id = _me FOR UPDATE;
    IF a.id IS NULL THEN RAISE EXCEPTION 'You can only edit your own articles'; END IF;
  END IF;

  _words := public.article_word_count(_b);
  _target := CASE WHEN _publish OR a.status = 'published' THEN 'published' ELSE 'draft' END;
  IF _target = 'published' THEN
    IF length(_t) < 5 THEN RAISE EXCEPTION 'Add a title before publishing'; END IF;
    IF _words < 50 THEN RAISE EXCEPTION 'Write at least 50 words before publishing'; END IF;
    IF _words > 1500 THEN RAISE EXCEPTION 'Articles can have at most 1,500 words (this one has %)', _words; END IF;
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
  _preview := public.article_free_preview(_b);

  UPDATE public.articles x SET title = _t, destination = _d, country = _c, category_id = _category, tags = _clean, cover_path = _p,
    slug = _slug, word_count = _words, excerpt = public.article_plain_excerpt(_preview), status = _target,
    allow_likes = coalesce(_likes, false), allow_comments = coalesce(_comments, false), allow_sharing = coalesce(_sharing, false),
    published_at = CASE WHEN _target = 'published' THEN coalesce(a.published_at, now()) ELSE a.published_at END, updated_at = now()
  WHERE x.id = a.id;
  UPDATE public.article_contents SET body = _b, preview = _preview WHERE article_id = a.id;
  RETURN QUERY SELECT a.id, _slug, _target;
END $$;

CREATE OR REPLACE FUNCTION public.unpublish_article(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.articles SET status = 'draft', featured = false, updated_at = now()
  WHERE id = _id AND author_id = public.current_member_id() AND status = 'published';
  IF NOT FOUND THEN RAISE EXCEPTION 'Published article not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.delete_article(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.articles WHERE id = _id AND (author_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'));
  IF NOT FOUND THEN RAISE EXCEPTION 'Article not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.my_articles() RETURNS SETOF public.articles
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.articles WHERE author_id = public.current_member_id() ORDER BY updated_at DESC
$$;

-- ---------------------------------------------------------------- reading

CREATE OR REPLACE FUNCTION public.get_article_text(_id uuid) RETURNS TABLE (access text, content text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.articles; _own boolean;
BEGIN
  SELECT * INTO a FROM public.articles WHERE id = _id;
  IF a.id IS NULL OR auth.uid() IS NULL THEN RETURN; END IF;
  _own := coalesce(a.author_id = public.current_member_id(), false) OR public.has_role(auth.uid(), 'admin');
  IF NOT _own AND (a.status <> 'published' OR a.hidden) THEN RETURN; END IF;
  IF _own OR public.is_premium_user() THEN
    RETURN QUERY SELECT 'full'::text, c.body FROM public.article_contents c WHERE c.article_id = _id;
  ELSE
    RETURN QUERY SELECT 'preview'::text, c.preview FROM public.article_contents c WHERE c.article_id = _id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.search_articles(_q text DEFAULT '', _country text DEFAULT '', _author uuid DEFAULT NULL,
  _category uuid DEFAULT NULL, _featured boolean DEFAULT NULL, _sort text DEFAULT 'recent', _limit integer DEFAULT 12, _offset integer DEFAULT 0)
RETURNS TABLE (id uuid, slug text, title text, excerpt text, destination text, country text, category_name text, author_id uuid,
  author_name text, cover_path text, published_at timestamptz, word_count integer, featured boolean,
  allow_likes boolean, allow_comments boolean, allow_sharing boolean, likes_count integer, comments_count integer, shares_count integer, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH p AS (SELECT btrim(coalesce(_q, '')) AS q,
    '%' || replace(replace(replace(btrim(coalesce(_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat)
  SELECT a.id, a.slug, a.title, a.excerpt, a.destination, a.country, coalesce(c.name, ''), a.author_id,
    coalesce(nullif(btrim(m.full_name), ''), 'A member'), a.cover_path, a.published_at, a.word_count, a.featured,
    a.allow_likes, a.allow_comments, a.allow_sharing,
    CASE WHEN a.allow_likes THEN a.likes_count ELSE 0 END, CASE WHEN a.allow_comments THEN a.comments_count ELSE 0 END,
    CASE WHEN a.allow_sharing THEN a.shares_count ELSE 0 END, count(*) OVER ()
  FROM public.articles a CROSS JOIN p JOIN public.members m ON m.id = a.author_id
  LEFT JOIN public.article_categories c ON c.id = a.category_id
  WHERE a.status = 'published' AND NOT a.hidden
    AND (p.q = '' OR a.title ILIKE p.pat OR a.excerpt ILIKE p.pat OR a.destination ILIKE p.pat OR a.country ILIKE p.pat
      OR m.full_name ILIKE p.pat OR c.name ILIKE p.pat OR array_to_string(a.tags, ' ') ILIKE p.pat)
    AND (coalesce(_country, '') = '' OR lower(a.country) = lower(btrim(_country)))
    AND (_author IS NULL OR a.author_id = _author)
    AND (_category IS NULL OR a.category_id = _category)
    AND (_featured IS NULL OR a.featured = _featured)
  ORDER BY CASE WHEN _sort = 'oldest' THEN a.published_at END ASC,
    CASE WHEN _sort = 'popular' THEN a.views_count + a.likes_count * 5 + a.comments_count * 3 + a.shares_count * 2 END DESC,
    CASE WHEN _sort = 'alpha' THEN lower(a.title) END ASC,
    a.published_at DESC, a.id
  LIMIT least(greatest(coalesce(_limit, 12), 1), 48) OFFSET greatest(coalesce(_offset, 0), 0)
$$;

CREATE OR REPLACE FUNCTION public.article_countries() RETURNS TABLE (country text, articles bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.country, count(*) FROM public.articles a WHERE a.status = 'published' AND NOT a.hidden GROUP BY a.country ORDER BY a.country
$$;

-- ---------------------------------------------------------------- readers

CREATE OR REPLACE FUNCTION public.open_article(_id uuid) RETURNS public.articles
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.articles WHERE id = _id AND status = 'published' AND NOT hidden
$$;

CREATE OR REPLACE FUNCTION public.set_article_like(_id uuid, _on boolean) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id); _link text;
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to like articles'; END IF;
  IF a.id IS NULL OR NOT a.allow_likes THEN RAISE EXCEPTION 'Likes are off for this article'; END IF;
  IF a.author_id = _me THEN RAISE EXCEPTION 'You can''t like your own article'; END IF;
  IF _on THEN
    INSERT INTO public.article_likes (article_id, member_id) VALUES (_id, _me) ON CONFLICT DO NOTHING;
    _link := '/travel-articles/' || a.slug;
    IF FOUND AND NOT EXISTS (SELECT 1 FROM public.member_notifications
        WHERE member_id = a.author_id AND actor_id = _me AND kind = 'reaction' AND link = _link) THEN
      PERFORM public.notify_member(a.author_id, _me, 'reaction', public.member_display_name(_me) || ' liked your article', a.title, _link);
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
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to save articles'; END IF;
  IF NOT _on THEN DELETE FROM public.article_saves WHERE article_id = _id AND member_id = _me; RETURN; END IF;
  IF (public.open_article(_id)).id IS NULL THEN RAISE EXCEPTION 'Article not found'; END IF;
  INSERT INTO public.article_saves (article_id, member_id) VALUES (_id, _me) ON CONFLICT DO NOTHING;
END $$;

CREATE OR REPLACE FUNCTION public.add_article_comment(_id uuid, _content text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id);
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to comment'; END IF;
  IF a.id IS NULL OR NOT a.allow_comments THEN RAISE EXCEPTION 'Comments are off for this article'; END IF;
  INSERT INTO public.article_comments (article_id, member_id, content) VALUES (_id, _me, btrim(_content));
  PERFORM public.notify_member(a.author_id, _me, 'comment', public.member_display_name(_me) || ' commented on your article',
    btrim(_content), '/travel-articles/' || a.slug);
END $$;

CREATE OR REPLACE FUNCTION public.delete_article_comment(_comment uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id();
BEGIN
  DELETE FROM public.article_comments c USING public.articles a
  WHERE c.id = _comment AND a.id = c.article_id
    AND (c.member_id = _me OR a.author_id = _me OR public.has_role(auth.uid(), 'admin'));
  IF NOT FOUND THEN RAISE EXCEPTION 'Comment not found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.list_article_comments(_id uuid)
RETURNS TABLE (id uuid, member_id uuid, author_name text, avatar_url text, content text, created_at timestamptz, can_delete boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, m.id, coalesce(nullif(btrim(m.full_name), ''), 'A member'), m.avatar_url, c.content, c.created_at,
    coalesce(public.current_member_id() IN (c.member_id, a.author_id), false) OR public.has_role(auth.uid(), 'admin')
  FROM public.article_comments c JOIN public.articles a ON a.id = c.article_id JOIN public.members m ON m.id = c.member_id
  WHERE c.article_id = _id
    AND ((a.status = 'published' AND NOT a.hidden AND a.allow_comments)
      OR a.author_id = public.current_member_id() OR public.has_role(auth.uid(), 'admin'))
  ORDER BY c.created_at DESC LIMIT 100
$$;

CREATE OR REPLACE FUNCTION public.record_article_event(_id uuid, _kind text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.articles := public.open_article(_id);
BEGIN
  IF a.id IS NULL OR a.author_id = public.current_member_id() THEN RETURN; END IF;
  IF _kind = 'view' AND public.first_event_today('article_view', _id) THEN
    UPDATE public.articles SET views_count = views_count + 1 WHERE id = _id;
  ELSIF _kind = 'share' AND a.allow_sharing AND public.first_event_today('article_share', _id) THEN
    UPDATE public.articles SET shares_count = shares_count + 1 WHERE id = _id;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.report_article(_id uuid, _reason text, _details text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _me uuid := public.current_member_id(); a public.articles := public.open_article(_id);
BEGIN
  IF _me IS NULL THEN RAISE EXCEPTION 'Sign in to report an article'; END IF;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Article not found'; END IF;
  INSERT INTO public.article_reports (article_id, reporter_id, reason, details)
  VALUES (_id, _me, _reason, left(btrim(coalesce(_details, '')), 1000))
  ON CONFLICT (article_id, reporter_id) DO UPDATE SET reason = EXCLUDED.reason, details = EXCLUDED.details, status = 'open', created_at = now();
  PERFORM public.notify_admins('article_update', 'An article was reported', a.title, '/admin?section=articles');
END $$;

-- ---------------------------------------------------------------- admin

CREATE OR REPLACE FUNCTION public.admin_list_articles()
RETURNS TABLE (id uuid, slug text, title text, author_id uuid, author_name text, country text, status text, hidden boolean, featured boolean,
  views_count integer, likes_count integer, comments_count integer, shares_count integer, admin_note text, published_at timestamptz, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT a.id, a.slug, a.title, a.author_id, m.full_name::text, a.country, a.status, a.hidden, a.featured,
    a.views_count, a.likes_count, a.comments_count, a.shares_count, a.admin_note, a.published_at, a.updated_at
  FROM public.articles a JOIN public.members m ON m.id = a.author_id ORDER BY a.updated_at DESC LIMIT 500;
END $$;

CREATE OR REPLACE FUNCTION public.admin_list_article_reports()
RETURNS TABLE (id uuid, article_id uuid, slug text, title text, reporter_name text, reason text, details text, status text, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY SELECT r.id, r.article_id, a.slug, a.title, m.full_name::text, r.reason, r.details, r.status, r.created_at
  FROM public.article_reports r JOIN public.articles a ON a.id = r.article_id JOIN public.members m ON m.id = r.reporter_id
  ORDER BY (r.status = 'open') DESC, r.created_at DESC LIMIT 200;
END $$;

CREATE OR REPLACE FUNCTION public.admin_moderate_article(_id uuid, _featured boolean, _hidden boolean, _note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE a public.articles;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  SELECT * INTO a FROM public.articles WHERE id = _id FOR UPDATE;
  IF a.id IS NULL THEN RAISE EXCEPTION 'Article not found'; END IF;
  UPDATE public.articles SET featured = _featured AND NOT _hidden AND status = 'published', hidden = _hidden,
    admin_note = left(btrim(coalesce(_note, '')), 500) WHERE id = _id;
  IF _hidden IS DISTINCT FROM a.hidden THEN
    PERFORM public.notify_member(a.author_id, NULL, 'article_update',
      CASE WHEN _hidden THEN 'Your article was hidden by our team' ELSE 'Your article is visible again' END,
      a.title || CASE WHEN _hidden AND btrim(coalesce(_note, '')) <> '' THEN ': ' || btrim(_note) ELSE '' END, '/dashboard?section=articles');
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_resolve_article_report(_id uuid, _status text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.article_reports SET status = _status WHERE id = _id;
END $$;

-- ---------------------------------------------------------------- who may call what

DO $do$
DECLARE f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'save_article(uuid,text,text,text,text,uuid,text[],text,boolean,boolean,boolean,boolean)', 'unpublish_article(uuid)', 'delete_article(uuid)',
    'my_articles()', 'get_article_text(uuid)', 'set_article_like(uuid,boolean)', 'set_article_saved(uuid,boolean)', 'add_article_comment(uuid,text)',
    'delete_article_comment(uuid)', 'report_article(uuid,text,text)', 'admin_list_articles()', 'admin_list_article_reports()',
    'admin_moderate_article(uuid,boolean,boolean,text)', 'admin_resolve_article_report(uuid,text)'] LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
  -- Returns whole article rows, so it stays inside the database.
  REVOKE EXECUTE ON FUNCTION public.open_article(uuid) FROM PUBLIC, anon, authenticated;
END $do$;
GRANT EXECUTE ON FUNCTION public.search_articles(text,text,uuid,uuid,boolean,text,integer,integer), public.article_countries(),
  public.list_article_comments(uuid), public.record_article_event(uuid,text) TO anon, authenticated;
