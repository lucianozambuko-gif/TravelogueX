-- Food tourism: restaurants, cafes, markets, wineries, food producers, cooking classes, food tours
-- and food festivals are ordinary TravelogueX listings. They use the same form, photos, prices,
-- enquiries, dates and team check as stays and tours, and show on /food-tourism, /restaurants
-- and /food-experiences. Also lets ads run on the food tourism and partnerships pages.
-- Run after 20261226122000_advertising.sql.

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_category_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_category_check CHECK (category IN (
  'homestay', 'guesthouse', 'eco_lodge', 'tour', 'experience', 'cultural', 'other',
  'restaurant', 'cafe_bakery', 'food_market', 'winery', 'food_producer',
  'cooking_class', 'food_tour', 'food_festival', 'community_food'));

ALTER TABLE public.cbt_listings
  ADD COLUMN IF NOT EXISTS cuisine text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS dietary text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_food_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_food_check CHECK (
  char_length(cuisine) <= 80
  AND dietary <@ ARRAY['vegetarian', 'vegan', 'halal', 'kosher', 'gluten_free', 'dairy_free', 'nut_free']);
GRANT SELECT (cuisine, dietary) ON public.cbt_listings TO anon;

-- Same guard as before, with the two food fields counted as content our team checks.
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
    OR NEW.dietary IS DISTINCT FROM OLD.dietary;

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

-- The admin review list, with the two food fields.
DROP FUNCTION IF EXISTS public.admin_list_company_listings();
CREATE FUNCTION public.admin_list_company_listings()
RETURNS TABLE (
  id uuid, name text, category text, country text, city text, description text,
  email text, email2 text, phone text, address text, website text, image text,
  tier text, status text, review_note text, submitted_at timestamptz, reviewed_at timestamptz,
  created_at timestamptz, updated_at timestamptz,
  owner_member_id uuid, owner_name text, owner_category text, owner_email text,
  price_from numeric, price_currency text, price_unit text, max_guests integer, min_nights integer,
  duration_label text, inclusions text[], cancellation_policy text, photos text[],
  offer_text text, offer_ends date, cuisine text, dietary text[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Admins only'; END IF;
  RETURN QUERY
    SELECT l.id, l.name, l.category, l.country, l.city, l.description,
           l.email, l.email2, l.phone, l.address, l.website, l.image,
           l.tier, l.status, l.review_note, l.submitted_at, l.reviewed_at,
           l.created_at, l.updated_at,
           m.id, m.full_name, m.profile_category, m.contact_email,
           l.price_from, l.price_currency, l.price_unit, l.max_guests, l.min_nights,
           l.duration_label, l.inclusions, l.cancellation_policy, l.photos,
           l.offer_text, l.offer_ends, l.cuisine, l.dietary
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

-- Ads can run on the two new sections, for the same prices.
UPDATE public.ad_packages SET sections = sections || ARRAY['food', 'partnerships'] WHERE slug IN ('stamp', 'spotlight') AND NOT sections @> ARRAY['food'];
UPDATE public.ad_packages SET sections = sections || ARRAY['food'] WHERE slug IN ('postcard', 'takeover') AND NOT sections @> ARRAY['food'];
