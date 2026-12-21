-- Listings for every portal (owner's word, 19 Dec 2026: "travel agent and all
-- these portals should be able to put listing if they want").
--
-- Any member (Traveller, Travel Blogger, Travel Agent or Tourism Company) can
-- add up to 10 listings to the community tourism directory, free, and make a
-- public page for them. Nothing else changes: every listing is still checked by
-- the team before it shows, only the team sets Top pick or Featured, and
-- enquiries go to the owner's Messages. Nothing is paid between members: guests
-- agree any booking and payment with the owner directly.
--
-- Run after 20261212100000_company_listings.sql, 20261212160000_company_pages.sql
-- and 20261216100000_stays_and_offers.sql. Only the access rule and two error
-- messages change; the guards below are those files' latest versions otherwise.

CREATE OR REPLACE FUNCTION public.can_add_company_listing(p_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p_user IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = p_user)
$$;
REVOKE EXECUTE ON FUNCTION public.can_add_company_listing(uuid) FROM PUBLIC, anon, authenticated;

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
      RAISE EXCEPTION 'Finish your member profile first, then you can add listings.';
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
    OR NEW.category IS DISTINCT FROM OLD.category
    OR NEW.duration_label IS DISTINCT FROM OLD.duration_label
    OR NEW.inclusions IS DISTINCT FROM OLD.inclusions
    OR NEW.cancellation_policy IS DISTINCT FROM OLD.cancellation_policy
    OR NEW.photos IS DISTINCT FROM OLD.photos
    OR NEW.offer_text IS DISTINCT FROM OLD.offer_text;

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
    -- Price, guests, offer end date and "taking enquiries" change straight away.
    NEW.status := OLD.status;
    NEW.submitted_at := OLD.submitted_at;
  END IF;
  RETURN NEW;
END $$;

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
      RAISE EXCEPTION 'Finish your member profile first, then you can make your page.';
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
