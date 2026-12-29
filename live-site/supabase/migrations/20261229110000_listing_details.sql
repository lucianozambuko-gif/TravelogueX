-- Extra fields for each kind of listing (room types and check-in for stays, routes and
-- timetables for transport, opening hours for attractions, meeting points for tours),
-- kept as one JSON object per listing. The site decides which fields each kind shows
-- (src/lib/listingDetails.ts); the database keeps it a small object.
-- Changing details sends a live listing back to the team for review, like other text.
-- Safe to run twice. Run after 20261229100000_company_types.sql.

ALTER TABLE public.cbt_listings
  ADD COLUMN IF NOT EXISTS details jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_details_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_details_check CHECK (
  jsonb_typeof(details) = 'object' AND octet_length(details::text) <= 8000
);

-- Visitors who aren't signed in read listings column by column (20261219110000).
GRANT SELECT (details) ON public.cbt_listings TO anon;

-- Same guard as 20261226131000_food_tourism.sql, with details counted as content our team checks.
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
    OR NEW.offer_text IS DISTINCT FROM OLD.offer_text
    OR NEW.cuisine IS DISTINCT FROM OLD.cuisine
    OR NEW.dietary IS DISTINCT FROM OLD.dietary
    OR NEW.details IS DISTINCT FROM OLD.details;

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
