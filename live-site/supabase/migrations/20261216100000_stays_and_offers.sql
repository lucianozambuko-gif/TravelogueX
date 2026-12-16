-- Stays and offers (2026-12-16).
-- Tourism companies can give each listing a price, guest numbers, what's included,
-- a cancellation policy, extra photos and a time-limited offer. They mark the
-- dates they're full, and travellers send an enquiry with their dates from the
-- listing. The enquiry lands in the company's dashboard and in Messages, and the
-- two of them can then message each other about it.
--
-- Prices, guests, minimum nights, the offer end date and "taking enquiries" change
-- without a new review. Text and photos (description, what's included,
-- cancellation policy, duration, offer wording, photos) go back to review, as other
-- listing edits already do.

-- ------------------------------------------------------------ 1. listing details

ALTER TABLE public.cbt_listings
  ADD COLUMN IF NOT EXISTS price_from numeric(12,2),
  ADD COLUMN IF NOT EXISTS price_currency text NOT NULL DEFAULT 'ZAR',
  ADD COLUMN IF NOT EXISTS price_unit text,
  ADD COLUMN IF NOT EXISTS max_guests integer,
  ADD COLUMN IF NOT EXISTS min_nights integer,
  ADD COLUMN IF NOT EXISTS duration_label text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS inclusions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cancellation_policy text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS photos text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS offer_text text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS offer_ends date,
  ADD COLUMN IF NOT EXISTS accepts_enquiries boolean NOT NULL DEFAULT true;

-- Every photo must be a web address, like the main photo.
CREATE OR REPLACE FUNCTION public.listing_photos_ok(p text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(array_length(p, 1), 0) <= 8
     AND NOT EXISTS (SELECT 1 FROM unnest(p) x WHERE x IS NULL OR char_length(x) > 1000 OR x !~* '^https?://')
$$;

CREATE OR REPLACE FUNCTION public.listing_inclusions_ok(p text[])
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(array_length(p, 1), 0) <= 12
     AND NOT EXISTS (SELECT 1 FROM unnest(p) x WHERE x IS NULL OR char_length(btrim(x)) NOT BETWEEN 1 AND 80)
$$;

ALTER TABLE public.cbt_listings DROP CONSTRAINT IF EXISTS cbt_listings_offer_check;
ALTER TABLE public.cbt_listings ADD CONSTRAINT cbt_listings_offer_check CHECK (
  (price_from IS NULL OR (price_from >= 0 AND price_from <= 10000000))
  AND price_currency ~ '^[A-Z]{3}$'
  AND (price_unit IS NULL OR price_unit IN ('night', 'person_night', 'person', 'group', 'day'))
  AND (price_from IS NULL OR price_unit IS NOT NULL)
  AND (max_guests IS NULL OR max_guests BETWEEN 1 AND 500)
  AND (min_nights IS NULL OR min_nights BETWEEN 1 AND 60)
  AND char_length(duration_label) <= 60
  AND char_length(cancellation_policy) <= 1000
  AND char_length(offer_text) <= 140
  AND public.listing_photos_ok(photos)
  AND public.listing_inclusions_ok(inclusions)
);

-- Members of the public only read listings through the API; they never need these.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.cbt_listings FROM anon, authenticated;

-- The review guard from 20261212100000, with the new fields added.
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

-- The admin review list, now with the new fields so the team sees what goes live.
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
  offer_text text, offer_ends date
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
           l.offer_text, l.offer_ends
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

-- Categories that are priced by the night and booked with check-in and check-out.
CREATE OR REPLACE FUNCTION public.listing_is_stay(p_category text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_category IN ('homestay', 'guesthouse', 'eco_lodge')
$$;

-- ------------------------------------------------------------ 2. dates a listing is full

-- For stays, each row covers the nights from starts_on to ends_on (both included).
-- For tours and experiences, it covers those days.
CREATE TABLE IF NOT EXISTS public.listing_blocked_dates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.cbt_listings(id) ON DELETE CASCADE,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listing_blocked_dates_check CHECK (
    ends_on >= starts_on AND ends_on - starts_on <= 366 AND char_length(note) <= 120
  )
);
CREATE INDEX IF NOT EXISTS listing_blocked_dates_listing_idx ON public.listing_blocked_dates (listing_id, ends_on);

ALTER TABLE public.listing_blocked_dates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listing_blocked_dates FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.listing_blocked_dates TO authenticated;

DROP POLICY IF EXISTS "Owners manage their blocked dates" ON public.listing_blocked_dates;
CREATE POLICY "Owners manage their blocked dates" ON public.listing_blocked_dates
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.cbt_listings l WHERE l.id = listing_id AND l.owner_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.cbt_listings l WHERE l.id = listing_id AND l.owner_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

-- Keep each listing's calendar a sensible size, and stop dates far in the past being added.
CREATE OR REPLACE FUNCTION public.tg_listing_blocked_dates_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.ends_on < current_date - 1 THEN
    RAISE EXCEPTION 'Those dates have already passed.';
  END IF;
  IF NEW.starts_on > current_date + 730 THEN
    RAISE EXCEPTION 'You can mark dates up to two years ahead.';
  END IF;
  IF (SELECT count(*) FROM public.listing_blocked_dates
        WHERE listing_id = NEW.listing_id AND ends_on >= current_date) >= 200 THEN
    RAISE EXCEPTION 'This listing already has 200 date ranges marked. Remove some to add more.';
  END IF;
  NEW.note := left(btrim(NEW.note), 120);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS listing_blocked_dates_guard ON public.listing_blocked_dates;
CREATE TRIGGER listing_blocked_dates_guard BEFORE INSERT ON public.listing_blocked_dates
  FOR EACH ROW EXECUTE FUNCTION public.tg_listing_blocked_dates_guard();

-- Public: the dates a live listing is full, from today on. Notes stay private.
CREATE OR REPLACE FUNCTION public.get_listing_busy_dates(_listing uuid)
RETURNS TABLE (starts_on date, ends_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.starts_on, b.ends_on
  FROM public.listing_blocked_dates b
  JOIN public.cbt_listings l ON l.id = b.listing_id
  WHERE b.listing_id = _listing
    AND b.ends_on >= current_date
    AND (l.status = 'published' OR l.owner_id = auth.uid())
  ORDER BY b.starts_on
  LIMIT 200
$$;
REVOKE EXECUTE ON FUNCTION public.get_listing_busy_dates(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_listing_busy_dates(uuid) TO anon, authenticated;

-- Does the stay (check-in to check-out, nights) or the day clash with the calendar?
CREATE OR REPLACE FUNCTION public.listing_dates_free(_listing uuid, _from date, _to date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (
    SELECT 1 FROM public.listing_blocked_dates b
    WHERE b.listing_id = _listing
      AND b.starts_on < _to       -- _to is the day after the last night or day
      AND b.ends_on >= _from
  )
$$;
REVOKE EXECUTE ON FUNCTION public.listing_dates_free(uuid, date, date) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------ 3. enquiries

CREATE TABLE IF NOT EXISTS public.listing_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES public.cbt_listings(id) ON DELETE CASCADE,
  owner_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  traveler_member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  check_in date NOT NULL,
  check_out date,
  guests integer NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'new',
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT listing_enquiries_check CHECK (
    status IN ('new', 'replied', 'closed')
    AND guests BETWEEN 1 AND 500
    AND char_length(message) BETWEEN 10 AND 2000
    AND (check_out IS NULL OR check_out > check_in)
  )
);
CREATE INDEX IF NOT EXISTS listing_enquiries_owner_idx ON public.listing_enquiries (owner_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS listing_enquiries_traveler_idx ON public.listing_enquiries (traveler_member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS listing_enquiries_listing_idx ON public.listing_enquiries (listing_id);

ALTER TABLE public.listing_enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listing_enquiries FROM anon, authenticated;
GRANT SELECT ON public.listing_enquiries TO authenticated;

DROP POLICY IF EXISTS "Both sides and admins can see an enquiry" ON public.listing_enquiries;
CREATE POLICY "Both sides and admins can see an enquiry" ON public.listing_enquiries
  FOR SELECT TO authenticated
  USING (
    owner_member_id IN (SELECT m.id FROM public.members m WHERE m.user_id = auth.uid())
    OR traveler_member_id IN (SELECT m.id FROM public.members m WHERE m.user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

-- Send an enquiry. Any signed-in member may ask, at most 5 a day, and one open
-- enquiry per listing at a time. The enquiry also goes into Messages so the
-- company and the traveller can talk about it there.
CREATE OR REPLACE FUNCTION public.send_listing_enquiry(
  _listing uuid, _check_in date, _check_out date, _guests integer, _message text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _me uuid;
  _l public.cbt_listings%ROWTYPE;
  _owner uuid;
  _stay boolean;
  _until date;
  _nights int;
  _id uuid;
  _msg text := btrim(coalesce(_message, ''));
  _when text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Please sign in to send an enquiry.'; END IF;
  SELECT id INTO _me FROM public.members WHERE user_id = _uid ORDER BY created_at LIMIT 1;
  IF _me IS NULL THEN RAISE EXCEPTION 'Please finish your profile before sending an enquiry.'; END IF;

  SELECT * INTO _l FROM public.cbt_listings WHERE id = _listing;
  IF NOT FOUND OR _l.status <> 'published' THEN RAISE EXCEPTION 'This listing is not available.'; END IF;
  IF NOT _l.accepts_enquiries THEN RAISE EXCEPTION 'This listing is not taking enquiries right now.'; END IF;
  IF _l.owner_id IS NULL THEN RAISE EXCEPTION 'Please contact this project by email or phone.'; END IF;
  IF _l.owner_id = _uid THEN RAISE EXCEPTION 'You can''t send an enquiry to your own listing.'; END IF;
  SELECT id INTO _owner FROM public.members WHERE user_id = _l.owner_id ORDER BY created_at LIMIT 1;
  IF _owner IS NULL THEN RAISE EXCEPTION 'Please contact this project by email or phone.'; END IF;

  _stay := public.listing_is_stay(_l.category);
  IF _check_in IS NULL OR _check_in < current_date THEN RAISE EXCEPTION 'Pick a date from today on.'; END IF;
  IF _check_in > current_date + 730 THEN RAISE EXCEPTION 'Pick a date within the next two years.'; END IF;
  IF _stay THEN
    IF _check_out IS NULL OR _check_out <= _check_in THEN RAISE EXCEPTION 'Pick a check-out date after check-in.'; END IF;
    _nights := _check_out - _check_in;
    IF _nights > 90 THEN RAISE EXCEPTION 'Enquiries can cover up to 90 nights.'; END IF;
    IF _l.min_nights IS NOT NULL AND _nights < _l.min_nights THEN
      RAISE EXCEPTION 'This stay needs at least % nights.', _l.min_nights;
    END IF;
    _until := _check_out;
  ELSE
    _check_out := NULL;
    _until := _check_in + 1;
  END IF;
  IF _guests IS NULL OR _guests < 1 THEN RAISE EXCEPTION 'Add how many people are coming.'; END IF;
  IF _l.max_guests IS NOT NULL AND _guests > _l.max_guests THEN
    RAISE EXCEPTION 'This listing takes up to % guests.', _l.max_guests;
  END IF;
  IF char_length(_msg) < 10 THEN RAISE EXCEPTION 'Add a short message (at least 10 characters).'; END IF;
  IF char_length(_msg) > 2000 THEN RAISE EXCEPTION 'Keep your message under 2000 characters.'; END IF;

  IF NOT public.listing_dates_free(_listing, _check_in, _until) THEN
    RAISE EXCEPTION 'Those dates are already taken. Please pick other dates.';
  END IF;
  IF EXISTS (SELECT 1 FROM public.listing_enquiries
             WHERE listing_id = _listing AND traveler_member_id = _me AND status = 'new') THEN
    RAISE EXCEPTION 'You already have an open enquiry for this listing. You can follow up in Messages.';
  END IF;
  IF (SELECT count(*) FROM public.listing_enquiries
      WHERE traveler_member_id = _me AND created_at > now() - interval '1 day') >= 5 THEN
    RAISE EXCEPTION 'You can send up to 5 enquiries a day. Please try again tomorrow.';
  END IF;

  INSERT INTO public.listing_enquiries (listing_id, owner_member_id, traveler_member_id, check_in, check_out, guests, message)
  VALUES (_listing, _owner, _me, _check_in, _check_out, _guests, _msg)
  RETURNING id INTO _id;

  _when := CASE WHEN _stay
    THEN to_char(_check_in, 'FMDD Mon YYYY') || ' to ' || to_char(_check_out, 'FMDD Mon YYYY')
         || ' (' || _nights || CASE WHEN _nights = 1 THEN ' night)' ELSE ' nights)' END
    ELSE to_char(_check_in, 'FMDD Mon YYYY') END;

  INSERT INTO public.private_messages (sender_id, receiver_id, content)
  VALUES (_me, _owner, left(
    'Enquiry about ' || _l.name || E'\n' || _when || ', ' || _guests
      || CASE WHEN _guests = 1 THEN ' guest' ELSE ' guests' END || E'\n\n' || _msg,
    4000));

  RETURN _id;
END $$;
REVOKE EXECUTE ON FUNCTION public.send_listing_enquiry(uuid, date, date, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_listing_enquiry(uuid, date, date, integer, text) TO authenticated;

-- The company marks an enquiry replied or closed (or opens it again); the traveller can close their own.
CREATE OR REPLACE FUNCTION public.set_listing_enquiry_status(_enquiry uuid, _status text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _e public.listing_enquiries%ROWTYPE;
  _mine uuid[];
BEGIN
  IF _status NOT IN ('new', 'replied', 'closed') THEN RAISE EXCEPTION 'Unknown status %', _status; END IF;
  SELECT * INTO _e FROM public.listing_enquiries WHERE id = _enquiry;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enquiry not found'; END IF;
  SELECT array_agg(id) INTO _mine FROM public.members WHERE user_id = auth.uid();
  IF _e.owner_member_id = ANY (coalesce(_mine, '{}')) OR public.has_role(auth.uid(), 'admin') THEN
    NULL;
  ELSIF _e.traveler_member_id = ANY (coalesce(_mine, '{}')) AND _status = 'closed' THEN
    NULL;
  ELSE
    RAISE EXCEPTION 'You can only change your own enquiries.';
  END IF;
  UPDATE public.listing_enquiries
    SET status = _status,
        responded_at = CASE WHEN _status = 'replied' THEN coalesce(responded_at, now()) ELSE responded_at END,
        updated_at = now()
    WHERE id = _enquiry;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_listing_enquiry_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_listing_enquiry_status(uuid, text) TO authenticated;

-- The company's enquiries, with the listing and the traveller's name, newest first.
CREATE OR REPLACE FUNCTION public.my_listing_enquiries()
RETURNS TABLE (
  id uuid, listing_id uuid, listing_name text, listing_category text,
  traveler_member_id uuid, traveler_name text,
  check_in date, check_out date, guests integer, message text,
  status text, responded_at timestamptz, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT e.id, e.listing_id, l.name, l.category,
         e.traveler_member_id, public.member_display_name(e.traveler_member_id),
         e.check_in, e.check_out, e.guests, e.message,
         e.status, e.responded_at, e.created_at
  FROM public.listing_enquiries e
  JOIN public.cbt_listings l ON l.id = e.listing_id
  WHERE e.owner_member_id IN (SELECT m.id FROM public.members m WHERE m.user_id = auth.uid())
  ORDER BY CASE e.status WHEN 'new' THEN 0 WHEN 'replied' THEN 1 ELSE 2 END, e.created_at DESC
  LIMIT 300
$$;
REVOKE EXECUTE ON FUNCTION public.my_listing_enquiries() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_listing_enquiries() TO authenticated;

-- The company and the traveller can message each other once there is an enquiry
-- between them, without a connection or a paid plan (other messages keep their rules).
DROP POLICY IF EXISTS "Members can message about a stay enquiry" ON public.private_messages;
CREATE POLICY "Members can message about a stay enquiry" ON public.private_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id IN (SELECT m.id FROM public.members m WHERE m.user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.listing_enquiries e
      WHERE e.created_at > now() - interval '180 days'
        AND ((e.owner_member_id = private_messages.sender_id AND e.traveler_member_id = private_messages.receiver_id)
          OR (e.traveler_member_id = private_messages.sender_id AND e.owner_member_id = private_messages.receiver_id))
    )
  );

-- When the company writes back to the traveller, their open enquiries count as replied.
CREATE OR REPLACE FUNCTION public.tg_listing_enquiry_replied()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.listing_enquiries
    SET status = 'replied', responded_at = coalesce(responded_at, now()), updated_at = now()
    WHERE owner_member_id = NEW.sender_id AND traveler_member_id = NEW.receiver_id AND status = 'new';
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS listing_enquiry_replied ON public.private_messages;
CREATE TRIGGER listing_enquiry_replied AFTER INSERT ON public.private_messages
  FOR EACH ROW EXECUTE FUNCTION public.tg_listing_enquiry_replied();

-- Trigger and helper functions are not for calling from the API.
REVOKE EXECUTE ON FUNCTION public.tg_listing_enquiry_replied() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_listing_blocked_dates_guard() FROM PUBLIC, anon, authenticated;
