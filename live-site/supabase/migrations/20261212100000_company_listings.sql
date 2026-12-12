-- Company listings (2026-12-12).
-- Tourism Company members (and anyone on the paid Business plan) add their own
-- community tourism listings from the dashboard. Every new listing, and every
-- edit to a listing, waits for an admin before it shows in the public directory.
-- Members can't choose their own tier (free / featured / premium): only an admin can.

-- ------------------------------------------------------------ 1. columns and statuses

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_status_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_status_check
  CHECK (status IN ('draft', 'pending', 'changes_requested', 'published', 'archived'));
ALTER TABLE public.cbt_listings ALTER COLUMN status SET DEFAULT 'pending';

ALTER TABLE public.cbt_listings
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'experience',
  ADD COLUMN IF NOT EXISTS website text,
  ADD COLUMN IF NOT EXISTS review_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_category_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_category_check
  CHECK (category IN ('homestay', 'guesthouse', 'eco_lodge', 'tour', 'experience', 'cultural', 'other'));

-- Keep fields sane for everyone (admins included). Images must be web addresses,
-- not pasted data, so the public directory stays fast.
ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_fields_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_fields_check CHECK (
  char_length(name) BETWEEN 2 AND 120
  AND char_length(country) BETWEEN 2 AND 80
  AND char_length(city) <= 80
  AND char_length(description) <= 4000
  AND (email IS NULL OR char_length(email) <= 200)
  AND (email2 IS NULL OR char_length(email2) <= 200)
  AND (phone IS NULL OR char_length(phone) <= 40)
  AND (address IS NULL OR char_length(address) <= 300)
  AND (image IS NULL OR (char_length(image) <= 1000 AND image ~* '^https?://'))
  AND (website IS NULL OR (char_length(website) <= 300 AND website ~* '^https?://'))
  AND char_length(review_note) <= 1000
) NOT VALID;
ALTER TABLE public.cbt_listings VALIDATE CONSTRAINT cbt_listings_fields_check;

CREATE INDEX IF NOT EXISTS cbt_listings_owner_idx ON public.cbt_listings (owner_id);
CREATE INDEX IF NOT EXISTS cbt_listings_status_idx ON public.cbt_listings (status);

-- ------------------------------------------------------------ 2. who may list

-- Tourism Company portal, or the paid Business plan (admins count as Business).
CREATE OR REPLACE FUNCTION public.can_add_company_listing(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_user IS NOT NULL AND (
    EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = p_user AND m.profile_category = 'tourism_company')
    OR public.user_paid_rank(p_user) >= 3
  )
$$;
REVOKE EXECUTE ON FUNCTION public.can_add_company_listing(uuid) FROM PUBLIC, anon, authenticated;

-- For the dashboard: can the signed-in member add listings?
CREATE OR REPLACE FUNCTION public.my_company_listing_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.can_add_company_listing(auth.uid())
$$;
REVOKE EXECUTE ON FUNCTION public.my_company_listing_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_company_listing_access() TO authenticated;

-- ------------------------------------------------------------ 3. guard on member writes

CREATE OR REPLACE FUNCTION public.tg_cbt_listings_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _content_changed boolean;
  _open int;
BEGIN
  -- Admins, and server-side jobs (no signed-in user), write freely.
  IF _uid IS NULL OR public.has_role(_uid, 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NOT public.can_add_company_listing(_uid) THEN
      RAISE EXCEPTION 'Listings are for Tourism Company members and the Business plan.';
    END IF;
    SELECT count(*) INTO _open FROM public.cbt_listings
      WHERE owner_id = _uid AND status <> 'archived';
    IF _open >= 10 THEN
      RAISE EXCEPTION 'You can have up to 10 listings. Hide or delete one to add another.';
    END IF;
    IF char_length(trim(NEW.description)) < 60 THEN
      RAISE EXCEPTION 'Please describe your project in at least 60 characters.';
    END IF;
    NEW.owner_id := _uid;
    NEW.status := 'pending';
    NEW.tier := 'free';
    NEW.review_note := '';
    NEW.submitted_at := now();
    NEW.reviewed_at := NULL;
    RETURN NEW;
  END IF;

  -- UPDATE by the owner (the RLS policy already limits updates to the owner).
  NEW.owner_id := OLD.owner_id;
  NEW.tier := OLD.tier;
  NEW.review_note := OLD.review_note;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.created_at := OLD.created_at;

  _content_changed :=
       NEW.name IS DISTINCT FROM OLD.name
    OR NEW.country IS DISTINCT FROM OLD.country
    OR NEW.city IS DISTINCT FROM OLD.city
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.email IS DISTINCT FROM OLD.email
    OR NEW.email2 IS DISTINCT FROM OLD.email2
    OR NEW.phone IS DISTINCT FROM OLD.phone
    OR NEW.address IS DISTINCT FROM OLD.address
    OR NEW.image IS DISTINCT FROM OLD.image
    OR NEW.website IS DISTINCT FROM OLD.website
    OR NEW.category IS DISTINCT FROM OLD.category;

  IF NEW.status = 'archived' THEN
    -- The owner hides the listing. Allowed from any state.
    NEW.submitted_at := OLD.submitted_at;
  ELSIF _content_changed OR OLD.status = 'archived' THEN
    -- Edits, and bringing a hidden listing back, go to the team for review.
    IF _content_changed AND char_length(trim(NEW.description)) < 60 THEN
      RAISE EXCEPTION 'Please describe your project in at least 60 characters.';
    END IF;
    IF OLD.status = 'archived' THEN
      SELECT count(*) INTO _open FROM public.cbt_listings
        WHERE owner_id = OLD.owner_id AND status <> 'archived' AND id <> OLD.id;
      IF _open >= 10 THEN
        RAISE EXCEPTION 'You can have up to 10 listings. Hide or delete one to show this one.';
      END IF;
    END IF;
    NEW.status := 'pending';
    NEW.submitted_at := now();
  ELSE
    -- Nothing else a member can change on their own.
    NEW.status := OLD.status;
    NEW.submitted_at := OLD.submitted_at;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS cbt_listings_guard ON public.cbt_listings;
CREATE TRIGGER cbt_listings_guard BEFORE INSERT OR UPDATE ON public.cbt_listings
  FOR EACH ROW EXECUTE FUNCTION public.tg_cbt_listings_guard();

-- ------------------------------------------------------------ 4. admin review

CREATE OR REPLACE FUNCTION public.admin_list_company_listings()
RETURNS TABLE (
  id uuid, name text, category text, country text, city text, description text,
  email text, email2 text, phone text, address text, website text, image text,
  tier text, status text, review_note text, submitted_at timestamptz, reviewed_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  owner_member_id uuid, owner_name text, owner_category text, owner_email text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT l.id, l.name, l.category, l.country, l.city, l.description,
           l.email, l.email2, l.phone, l.address, l.website, l.image,
           l.tier, l.status, l.review_note, l.submitted_at, l.reviewed_at,
           l.created_at, l.updated_at,
           m.id, m.full_name, m.profile_category, m.contact_email
    FROM public.cbt_listings l
    LEFT JOIN LATERAL (
      SELECT mm.id, mm.full_name, mm.profile_category, mm.contact_email
      FROM public.members mm WHERE mm.user_id = l.owner_id
      ORDER BY mm.created_at LIMIT 1
    ) m ON true
    ORDER BY CASE l.status WHEN 'pending' THEN 0 WHEN 'changes_requested' THEN 1 WHEN 'published' THEN 2 ELSE 3 END,
             COALESCE(l.submitted_at, l.created_at) ASC;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_list_company_listings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_company_listings() TO authenticated;

-- _decision: 'publish' (show it, at _tier), 'changes' (send back with _note), 'hide'.
CREATE OR REPLACE FUNCTION public.admin_review_listing(
  _listing uuid, _decision text, _tier text DEFAULT NULL, _note text DEFAULT ''
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.cbt_listings WHERE id = _listing) THEN
    RAISE EXCEPTION 'Listing not found';
  END IF;

  IF _decision = 'publish' THEN
    IF COALESCE(_tier, 'free') NOT IN ('free', 'featured', 'premium') THEN
      RAISE EXCEPTION 'Unknown tier %', _tier;
    END IF;
    UPDATE public.cbt_listings
      SET status = 'published', tier = COALESCE(_tier, tier), review_note = '', reviewed_at = now()
      WHERE id = _listing;
  ELSIF _decision = 'changes' THEN
    IF char_length(trim(COALESCE(_note, ''))) < 5 THEN
      RAISE EXCEPTION 'Tell the company what to change.';
    END IF;
    UPDATE public.cbt_listings
      SET status = 'changes_requested', review_note = left(trim(_note), 1000), reviewed_at = now()
      WHERE id = _listing;
  ELSIF _decision = 'hide' THEN
    UPDATE public.cbt_listings
      SET status = 'archived', review_note = left(trim(COALESCE(_note, '')), 1000), reviewed_at = now()
      WHERE id = _listing;
  ELSE
    RAISE EXCEPTION 'Unknown decision %', _decision;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_review_listing(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_review_listing(uuid, text, text, text) TO authenticated;

-- Count for the admin menu badge.
CREATE OR REPLACE FUNCTION public.admin_pending_listing_count()
RETURNS int LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RETURN 0; END IF;
  RETURN (SELECT count(*)::int FROM public.cbt_listings WHERE status = 'pending');
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_pending_listing_count() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pending_listing_count() TO authenticated;
