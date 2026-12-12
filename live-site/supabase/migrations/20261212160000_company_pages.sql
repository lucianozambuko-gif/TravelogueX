-- Company pages (2026-12-12).
-- Each Tourism Company member (or Business plan member) can have one public page at
-- /company/<slug> that shows their details and their approved listings.
--
-- The page only shows to the public when all three hold:
--   1. the company switched it on (is_public),
--   2. an admin hasn't hidden it (admin_hidden), and
--   3. the company has at least one listing the team approved (status = 'published').
-- So nothing a company writes reaches the public before the team has checked at least
-- one of its listings, and the team can take a page down at any time.
-- The owner and admins can always preview the page.
--
-- Only the fields a company fills in are shown. Contact fields are optional and are
-- labelled "shown publicly" in the form, so leaving them empty keeps them private.

-- ------------------------------------------------------------ 1. table

CREATE TABLE IF NOT EXISTS public.company_pages (
  owner_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  about text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  logo_url text,
  cover_url text,
  website text,
  public_email text,
  public_phone text,
  is_public boolean NOT NULL DEFAULT false,
  admin_hidden boolean NOT NULL DEFAULT false,
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT company_pages_slug_key UNIQUE (slug),
  CONSTRAINT company_pages_fields_check CHECK (
    slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$'
    AND slug !~ '--'
    AND char_length(name) BETWEEN 2 AND 120
    AND char_length(tagline) <= 160
    AND char_length(about) <= 4000
    AND char_length(country) <= 80
    AND char_length(city) <= 80
    AND (logo_url IS NULL OR (char_length(logo_url) <= 1000 AND logo_url ~* '^https://'))
    AND (cover_url IS NULL OR (char_length(cover_url) <= 1000 AND cover_url ~* '^https://'))
    AND (website IS NULL OR (char_length(website) <= 300 AND website ~* '^https?://'))
    AND (public_email IS NULL OR (char_length(public_email) <= 200 AND public_email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'))
    AND (public_phone IS NULL OR char_length(public_phone) <= 40)
    AND char_length(admin_note) <= 1000
  )
);

ALTER TABLE public.company_pages ENABLE ROW LEVEL SECURITY;

-- The public never reads the table directly: only through get_company_page() and
-- get_company_page_links(), which apply the three rules above.
REVOKE ALL ON public.company_pages FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_pages TO authenticated;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.company_pages FROM authenticated;
GRANT ALL ON public.company_pages TO service_role;

DROP POLICY IF EXISTS "Owners and admins read company pages" ON public.company_pages;
CREATE POLICY "Owners and admins read company pages"
  ON public.company_pages FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Owners create their company page" ON public.company_pages;
CREATE POLICY "Owners create their company page"
  ON public.company_pages FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Owners and admins update company pages" ON public.company_pages;
CREATE POLICY "Owners and admins update company pages"
  ON public.company_pages FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "Owners and admins delete company pages" ON public.company_pages;
CREATE POLICY "Owners and admins delete company pages"
  ON public.company_pages FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

DROP TRIGGER IF EXISTS update_company_pages_updated_at ON public.company_pages;
CREATE TRIGGER update_company_pages_updated_at
  BEFORE UPDATE ON public.company_pages
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ------------------------------------------------------------ 2. guard on member writes

CREATE OR REPLACE FUNCTION public.tg_company_pages_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
BEGIN
  NEW.slug := lower(trim(NEW.slug));

  -- Admins, and server-side jobs (no signed-in user), write freely.
  IF _uid IS NULL OR public.has_role(_uid, 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT public.can_add_company_listing(_uid) THEN
      RAISE EXCEPTION 'Company pages are for Tourism Company members and the Business plan.';
    END IF;
    NEW.owner_id := _uid;
    NEW.admin_hidden := false;
    NEW.admin_note := '';
    RETURN NEW;
  END IF;

  -- UPDATE by the owner: they can't move the page to someone else or undo an admin hide.
  NEW.owner_id := OLD.owner_id;
  NEW.admin_hidden := OLD.admin_hidden;
  NEW.admin_note := OLD.admin_note;
  NEW.created_at := OLD.created_at;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS company_pages_guard ON public.company_pages;
CREATE TRIGGER company_pages_guard BEFORE INSERT OR UPDATE ON public.company_pages
  FOR EACH ROW EXECUTE FUNCTION public.tg_company_pages_guard();

-- ------------------------------------------------------------ 3. who sees a page

CREATE OR REPLACE FUNCTION public.company_page_is_visible(p_owner uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.company_pages p
    WHERE p.owner_id = p_owner AND p.is_public AND NOT p.admin_hidden
      AND EXISTS (SELECT 1 FROM public.cbt_listings l WHERE l.owner_id = p_owner AND l.status = 'published')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.company_page_is_visible(uuid) FROM PUBLIC, anon, authenticated;

-- One page by its address. Returns nothing when the page isn't public, unless the
-- viewer is the owner or an admin (then is_visible tells them whether others see it).
-- Never returns admin_note to anyone but the owner and admins.
CREATE OR REPLACE FUNCTION public.get_company_page(_slug text)
RETURNS TABLE (
  owner_id uuid, slug text, name text, tagline text, about text, country text, city text,
  logo_url text, cover_url text, website text, public_email text, public_phone text,
  created_at timestamptz, is_visible boolean, is_public boolean, admin_hidden boolean,
  admin_note text, live_listings int, viewer_is_owner boolean
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _p public.company_pages%ROWTYPE;
  _visible boolean;
  _owner boolean;
  _admin boolean;
BEGIN
  SELECT * INTO _p FROM public.company_pages cp WHERE cp.slug = lower(trim(_slug));
  IF NOT FOUND THEN RETURN; END IF;

  _visible := public.company_page_is_visible(_p.owner_id);
  _owner := _uid IS NOT NULL AND _uid = _p.owner_id;
  _admin := _uid IS NOT NULL AND public.has_role(_uid, 'admin');
  IF NOT (_visible OR _owner OR _admin) THEN RETURN; END IF;

  RETURN QUERY SELECT
    _p.owner_id, _p.slug, _p.name, _p.tagline, _p.about, _p.country, _p.city,
    _p.logo_url, _p.cover_url, _p.website, _p.public_email, _p.public_phone,
    _p.created_at, _visible,
    CASE WHEN _owner OR _admin THEN _p.is_public ELSE true END,
    CASE WHEN _owner OR _admin THEN _p.admin_hidden ELSE false END,
    CASE WHEN _owner OR _admin THEN _p.admin_note ELSE '' END,
    (SELECT count(*)::int FROM public.cbt_listings l WHERE l.owner_id = _p.owner_id AND l.status = 'published'),
    _owner;
END $$;
REVOKE EXECUTE ON FUNCTION public.get_company_page(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_company_page(text) TO anon, authenticated;

-- Names and addresses of every public company page, so directory cards can link to them.
CREATE OR REPLACE FUNCTION public.get_company_page_links()
RETURNS TABLE (owner_id uuid, slug text, name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.owner_id, p.slug, p.name FROM public.company_pages p
  WHERE public.company_page_is_visible(p.owner_id)
$$;
REVOKE EXECUTE ON FUNCTION public.get_company_page_links() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_company_page_links() TO anon, authenticated;

-- Is an address free? Lets the form say so before saving.
CREATE OR REPLACE FUNCTION public.company_page_slug_available(_slug text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.company_pages p
    WHERE p.slug = lower(trim(_slug)) AND p.owner_id IS DISTINCT FROM auth.uid()
  )
$$;
REVOKE EXECUTE ON FUNCTION public.company_page_slug_available(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.company_page_slug_available(text) TO authenticated;

-- ------------------------------------------------------------ 4. admin

CREATE OR REPLACE FUNCTION public.admin_list_company_pages()
RETURNS TABLE (
  owner_id uuid, slug text, name text, tagline text, is_public boolean, admin_hidden boolean,
  admin_note text, updated_at timestamptz, live_listings int, is_visible boolean,
  owner_member_id uuid, owner_name text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT p.owner_id, p.slug, p.name, p.tagline, p.is_public, p.admin_hidden, p.admin_note, p.updated_at,
           (SELECT count(*)::int FROM public.cbt_listings l WHERE l.owner_id = p.owner_id AND l.status = 'published'),
           public.company_page_is_visible(p.owner_id),
           m.id, m.full_name
    FROM public.company_pages p
    LEFT JOIN LATERAL (
      SELECT mm.id, mm.full_name FROM public.members mm
      WHERE mm.user_id = p.owner_id ORDER BY mm.created_at LIMIT 1
    ) m ON true
    ORDER BY p.updated_at DESC;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_list_company_pages() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_company_pages() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_set_company_page_hidden(_owner uuid, _hidden boolean, _note text DEFAULT '')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  UPDATE public.company_pages
    SET admin_hidden = _hidden,
        admin_note = CASE WHEN _hidden THEN left(trim(COALESCE(_note, '')), 1000) ELSE '' END
    WHERE owner_id = _owner;
  IF NOT FOUND THEN RAISE EXCEPTION 'Company page not found'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_set_company_page_hidden(uuid, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_company_page_hidden(uuid, boolean, text) TO authenticated;
