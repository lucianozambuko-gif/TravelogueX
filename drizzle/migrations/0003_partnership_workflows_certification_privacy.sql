CREATE OR REPLACE FUNCTION public.respond_to_partnership_interest(_opportunity_id uuid, _counterpart_id uuid, _status text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _title text; _agreement_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _status NOT IN ('accepted','declined') THEN RAISE EXCEPTION 'Invalid response'; END IF;
  SELECT o.title INTO _title FROM public.opportunities o WHERE o.id = _opportunity_id AND o.owner_id = auth.uid();
  IF _title IS NULL THEN RAISE EXCEPTION 'Only the opportunity owner can respond'; END IF;
  UPDATE public.expressions_of_interest e SET status = _status, responded_at = now() WHERE e.opportunity_id = _opportunity_id AND e.user_id = _counterpart_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Expression of interest not found'; END IF;
  IF _status = 'accepted' THEN
    INSERT INTO public.partnership_agreements (opportunity_id,owner_id,counterpart_id,title) VALUES (_opportunity_id,auth.uid(),_counterpart_id,_title)
    ON CONFLICT (opportunity_id,counterpart_id) DO UPDATE SET updated_at = now() RETURNING id INTO _agreement_id;
  END IF;
  RETURN _agreement_id;
END; $$;

CREATE OR REPLACE FUNCTION public.save_partnership_agreement(_id uuid, _responsibilities text, _financial_arrangements text, _starts_on date, _ends_on date) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF length(trim(_responsibilities)) < 20 OR length(trim(_financial_arrangements)) < 10 THEN RAISE EXCEPTION 'Document responsibilities and financial arrangements before confirmation'; END IF;
  IF _starts_on IS NOT NULL AND _ends_on IS NOT NULL AND _ends_on < _starts_on THEN RAISE EXCEPTION 'End date must not be before the start date'; END IF;
  UPDATE public.partnership_agreements a SET responsibilities = trim(_responsibilities), financial_arrangements = trim(_financial_arrangements),
      starts_on = _starts_on, ends_on = _ends_on, owner_confirmed = false, counterpart_confirmed = false, updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND auth.uid() IN (a.owner_id,a.counterpart_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Agreement is unavailable or no longer editable'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.confirm_partnership_agreement(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements a
  SET owner_confirmed = CASE WHEN auth.uid() = a.owner_id THEN true ELSE a.owner_confirmed END,
      counterpart_confirmed = CASE WHEN auth.uid() = a.counterpart_id THEN true ELSE a.counterpart_confirmed END, updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND auth.uid() IN (a.owner_id,a.counterpart_id) AND length(a.responsibilities) >= 20 AND length(a.financial_arrangements) >= 10;
  IF NOT FOUND THEN RAISE EXCEPTION 'Complete the agreement terms before confirming'; END IF;
  UPDATE public.partnership_agreements a SET status = 'active', activated_at = now(), updated_at = now()
  WHERE a.id = _id AND a.status = 'draft' AND a.owner_confirmed AND a.counterpart_confirmed;
END; $$;

CREATE OR REPLACE FUNCTION public.terminate_partnership_agreement(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements a SET status = 'terminated', terminated_at = now(), updated_at = now()
  WHERE a.id = _id AND a.status = 'active' AND auth.uid() IN (a.owner_id,a.counterpart_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Active agreement not found'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.set_organisation_follow(_organisation_id uuid, _follow boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF _follow THEN
    IF NOT EXISTS (SELECT 1 FROM public.organisations o WHERE o.id = _organisation_id AND o.published) THEN RAISE EXCEPTION 'Published organisation not found'; END IF;
    INSERT INTO public.organisation_follows (organisation_id,user_id) VALUES (_organisation_id,auth.uid()) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.organisation_follows WHERE organisation_id = _organisation_id AND user_id = auth.uid();
  END IF;
END; $$;

CREATE TABLE public.commercial_enquiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CONSTRAINT commercial_enquiries_kind_check CHECK (kind IN ('membership','premium_listing','featured_opportunity','event_promotion','sponsorship','training')),
 contact_name text NOT NULL CHECK (char_length(contact_name) BETWEEN 2 AND 120), contact_email text NOT NULL CHECK (char_length(contact_email) BETWEEN 3 AND 254),
 organisation text NOT NULL DEFAULT '' CHECK (char_length(organisation) <= 200), details text NOT NULL CHECK (char_length(details) BETWEEN 20 AND 3000),
 status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','closed')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.commercial_enquiries TO authenticated; GRANT UPDATE (status) ON public.commercial_enquiries TO authenticated; GRANT ALL ON public.commercial_enquiries TO service_role;
ALTER TABLE public.commercial_enquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY enquiry_private_read ON public.commercial_enquiries FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY enquiry_owner_insert ON public.commercial_enquiries FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'new' AND NOT public.has_role((SELECT auth.uid()), 'cbt'));
CREATE POLICY enquiry_admin_update ON public.commercial_enquiries FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX commercial_enquiries_user_idx ON public.commercial_enquiries(user_id);
CREATE INDEX commercial_enquiries_created_idx ON public.commercial_enquiries(created_at DESC);

CREATE TABLE public.partnership_assessments (agreement_id uuid NOT NULL REFERENCES public.partnership_agreements(id) ON DELETE CASCADE, assessor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scores jsonb NOT NULL, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (agreement_id, assessor_id));
GRANT SELECT ON public.partnership_assessments TO authenticated; GRANT ALL ON public.partnership_assessments TO service_role;
ALTER TABLE public.partnership_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY partnership_assessments_participant_read ON public.partnership_assessments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)) OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.certification_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  applicant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, track text NOT NULL CHECK (track IN ('cbt','partner')),
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted','certified','rejected','expired')),
  classification_scores jsonb NOT NULL DEFAULT '{}', rating_scores jsonb NOT NULL DEFAULT '{}', principle_scores jsonb NOT NULL DEFAULT '{}', partner_scores jsonb NOT NULL DEFAULT '{}',
  partner_mechanisms jsonb NOT NULL DEFAULT '[]'::jsonb, evidence_notes text NOT NULL,
  classification_percent numeric(5,2) NOT NULL DEFAULT 0, rating_percent numeric(5,2) NOT NULL DEFAULT 0, overall_percent numeric(5,2) NOT NULL DEFAULT 0,
  certification_level text NOT NULL DEFAULT '', eligible boolean NOT NULL DEFAULT false, review_notes text NOT NULL DEFAULT '',
  reviewed_by uuid REFERENCES public.profiles(id), validity_years integer CHECK (validity_years BETWEEN 1 AND 3),
  submitted_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz, valid_until date, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.certification_applications TO authenticated; GRANT ALL ON public.certification_applications TO service_role;
ALTER TABLE public.certification_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY certification_applications_owner_read ON public.certification_applications FOR SELECT TO authenticated USING (applicant_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.valid_gcbtas_score_map(_scores jsonb, _keys text[])
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE _key text; _value numeric;
BEGIN
  IF jsonb_typeof(_scores) <> 'object' OR (SELECT count(*) FROM jsonb_object_keys(_scores)) <> cardinality(_keys) THEN RETURN false; END IF;
  FOREACH _key IN ARRAY _keys LOOP
    IF NOT (_scores ? _key) OR jsonb_typeof(_scores -> _key) <> 'number' THEN RETURN false; END IF;
    _value := (_scores ->> _key)::numeric;
    IF _value < 1 OR _value > 5 OR _value <> floor(_value) THEN RETURN false; END IF;
  END LOOP;
  RETURN true;
END; $$;

CREATE OR REPLACE FUNCTION public.calculate_cbt_certification(_classification jsonb, _rating jsonb, _principles jsonb)
RETURNS TABLE (classification_percent numeric, rating_percent numeric, overall_percent numeric, certification_level text, eligible boolean, critical_failures text[])
LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE _critical text[] := ARRAY['P1','P2','P3','P4','P5','P7','P10','P13','P18','P20','P21','P22','P25']; _failures text[];
BEGIN
  SELECT round(avg(value::numeric) * 20,2) INTO classification_percent FROM jsonb_each_text(_classification);
  SELECT round(avg(value::numeric) * 20,2) INTO rating_percent FROM jsonb_each_text(_rating);
  overall_percent := round(classification_percent * 0.7 + rating_percent * 0.3,2);
  SELECT coalesce(array_agg(key ORDER BY key),'{}') INTO _failures FROM jsonb_each_text(_principles) WHERE key = ANY(_critical) AND value::numeric < 3;
  critical_failures := _failures;
  eligible := overall_percent >= 50 AND classification_percent >= 50 AND rating_percent >= 50 AND cardinality(_failures) = 0;
  certification_level := CASE WHEN NOT eligible THEN 'Not eligible' WHEN overall_percent <= 60 THEN 'Basic CBT' WHEN overall_percent <= 75 THEN 'Emerging CBT'
    WHEN overall_percent <= 85 THEN 'Strong CBT' WHEN overall_percent <= 95 THEN 'Advanced CBT' ELSE 'Flagship CBT' END;
  RETURN NEXT;
END; $$;

CREATE OR REPLACE FUNCTION public.assess_partnership(_agreement_id uuid, _scores jsonb, _reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = _agreement_id AND a.status = 'active' AND auth.uid() IN (a.owner_id,a.counterpart_id)) THEN
    RAISE EXCEPTION 'Only participants can assess an active partnership'; END IF;
  IF NOT public.valid_gcbtas_score_map(_scores,ARRAY['authority','transparency','benefits','inclusion','culture','environment']) THEN RAISE EXCEPTION 'Score all six partnership dimensions from 1 to 5'; END IF;
  IF length(trim(_reason)) < 10 OR length(trim(_reason)) > 500 THEN RAISE EXCEPTION 'Provide a short assessment reason'; END IF;
  INSERT INTO public.partnership_assessments (agreement_id,assessor_id,scores,reason) VALUES (_agreement_id,auth.uid(),_scores,trim(_reason))
  ON CONFLICT (agreement_id,assessor_id) DO UPDATE SET scores = EXCLUDED.scores, reason = EXCLUDED.reason, updated_at = now();
END; $$;

CREATE OR REPLACE FUNCTION public.submit_certification_application(_organisation_id uuid,_track text,_classification jsonb,_rating jsonb,_principles jsonb,_partner jsonb,_evidence_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _kind text; _result record; _id uuid; _overall numeric; _level text; _eligible boolean; _authority numeric;
  _cs text[] := ARRAY['CS01','CS02','CS03','CS04','CS05','CS06','CS07','CS08','CS09','CS10','CS11','CS12','CS13','CS14','CS15','CS16','CS17','CS18','CS19','CS20','CS21'];
  _rd text[] := ARRAY['RD01','RD02','RD03','RD04','RD05','RD06','RD07','RD08','RD09','RD10','RD11','RD12','RD13','RD14','RD15','RD16','RD17','RD18','RD19','RD20','RD21','RD22','RD23','RD24','RD25','RD26','RD27','RD28','RD29','RD30','RD31','RD32','RD33','RD34','RD35','RD36','RD37','RD38','RD39','RD40','RD41','RD42','RD43','RD44','RD45','RD46','RD47','RD48','RD49','RD50'];
  _p text[] := ARRAY['P1','P2','P3','P4','P5','P6','P7','P8','P9','P10','P11','P12','P13','P14','P15','P16','P17','P18','P19','P20','P21','P22','P23','P24','P25'];
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT kind INTO _kind FROM public.organisations WHERE id = _organisation_id AND owner_id = auth.uid();
  IF _kind IS NULL OR (_track = 'cbt' AND _kind <> 'cbt') OR (_track = 'partner' AND _kind <> 'company') THEN RAISE EXCEPTION 'Select an eligible organisation you own'; END IF;
  IF length(trim(_evidence_notes)) < 20 OR length(trim(_evidence_notes)) > 6000 THEN RAISE EXCEPTION 'Describe the supporting evidence'; END IF;
  IF _track = 'cbt' THEN
    IF NOT public.valid_gcbtas_score_map(_classification,_cs) OR NOT public.valid_gcbtas_score_map(_rating,_rd) OR NOT public.valid_gcbtas_score_map(_principles,_p) THEN
      RAISE EXCEPTION 'Complete all 21 classification, 50 rating and 25 principle scores'; END IF;
    SELECT * INTO _result FROM public.calculate_cbt_certification(_classification,_rating,_principles);
    INSERT INTO public.certification_applications (organisation_id,applicant_id,track,classification_scores,rating_scores,principle_scores,evidence_notes,classification_percent,rating_percent,overall_percent,certification_level,eligible)
    VALUES (_organisation_id,auth.uid(),'cbt',_classification,_rating,_principles,trim(_evidence_notes),_result.classification_percent,_result.rating_percent,_result.overall_percent,_result.certification_level,_result.eligible) RETURNING id INTO _id;
  ELSIF _track = 'partner' THEN
    IF NOT public.valid_gcbtas_score_map(_partner,ARRAY['authority','transparency','benefits','inclusion','culture','environment']) THEN RAISE EXCEPTION 'Complete all six partner recognition scores'; END IF;
    SELECT round(avg(value::numeric) * 20,2) INTO _overall FROM jsonb_each_text(_partner);
    _authority := (_partner ->> 'authority')::numeric;
    _eligible := _overall >= 50 AND _authority >= 3;
    _level := CASE WHEN NOT _eligible THEN 'Not eligible' WHEN _overall < 75 THEN 'Developing CBT Partner' WHEN _overall < 90 THEN 'Strong CBT Partner' ELSE 'Leading CBT Partner' END;
    INSERT INTO public.certification_applications (organisation_id,applicant_id,track,partner_scores,evidence_notes,overall_percent,certification_level,eligible)
    VALUES (_organisation_id,auth.uid(),'partner',_partner,trim(_evidence_notes),_overall,_level,_eligible) RETURNING id INTO _id;
  ELSE RAISE EXCEPTION 'Invalid certification track'; END IF;
  RETURN _id;
END; $$;

CREATE OR REPLACE FUNCTION public.submit_partner_mechanism_certification(_organisation_id uuid, _mechanisms jsonb, _evidence_notes text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _keys text[] := ARRAY['authority','transparency','benefits','inclusion','culture','environment'];
  _item jsonb; _kind text; _id uuid; _overall numeric; _min_authority numeric; _eligible boolean; _level text;
  _custom int := 0; _names text[] := '{}'; _name text; _dims jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT kind INTO _kind FROM public.organisations WHERE id = _organisation_id AND owner_id = auth.uid();
  IF _kind IS DISTINCT FROM 'company' THEN RAISE EXCEPTION 'Select a tourism company you own'; END IF;
  IF length(trim(coalesce(_evidence_notes, ''))) NOT BETWEEN 20 AND 6000 THEN RAISE EXCEPTION 'Describe the supporting evidence'; END IF;
  IF jsonb_typeof(_mechanisms) IS DISTINCT FROM 'array' OR jsonb_array_length(_mechanisms) NOT BETWEEN 1 AND 25 THEN RAISE EXCEPTION 'Assess at least one partnership mechanism'; END IF;
  FOR _item IN SELECT value FROM jsonb_array_elements(_mechanisms) LOOP
    _name := lower(trim(coalesce(_item ->> 'name', '')));
    IF length(_name) NOT BETWEEN 3 AND 80 OR _name = ANY(_names) THEN RAISE EXCEPTION 'Each mechanism needs a unique name'; END IF;
    _names := _names || _name;
    IF NOT public.valid_gcbtas_score_map(_item -> 'scores', _keys) THEN RAISE EXCEPTION 'Score every mechanism on all six GCBTAS dimensions'; END IF;
    IF coalesce((_item ->> 'custom')::boolean, false) THEN
      _custom := _custom + 1;
      IF length(trim(coalesce(_item ->> 'explanation', ''))) NOT BETWEEN 20 AND 600 OR jsonb_typeof(_item -> 'principles') IS DISTINCT FROM 'array' OR jsonb_array_length(_item -> 'principles') < 1 THEN
        RAISE EXCEPTION 'Explain each other mechanism and link it to at least one GCBTAS principle'; END IF;
    END IF;
  END LOOP;
  IF _custom > 10 THEN RAISE EXCEPTION 'Add at most 10 other mechanisms'; END IF;
  SELECT jsonb_object_agg(k, v) INTO _dims FROM (SELECT k, round(avg((m -> 'scores' ->> k)::numeric), 2) AS v FROM jsonb_array_elements(_mechanisms) m CROSS JOIN unnest(_keys) k GROUP BY k) s;
  SELECT round(avg((m -> 'scores' ->> k)::numeric) * 20, 2) INTO _overall FROM jsonb_array_elements(_mechanisms) m CROSS JOIN unnest(_keys) k;
  SELECT min((m -> 'scores' ->> 'authority')::numeric) INTO _min_authority FROM jsonb_array_elements(_mechanisms) m;
  _eligible := _overall >= 50 AND _min_authority >= 3;
  _level := CASE WHEN NOT _eligible THEN 'Not eligible' WHEN _overall < 75 THEN 'Developing CBT Partner' WHEN _overall < 90 THEN 'Strong CBT Partner' ELSE 'Leading CBT Partner' END;
  INSERT INTO public.certification_applications (organisation_id, applicant_id, track, partner_scores, partner_mechanisms, evidence_notes, overall_percent, certification_level, eligible)
  VALUES (_organisation_id, auth.uid(), 'partner', _dims, _mechanisms, trim(_evidence_notes), _overall, _level, _eligible) RETURNING id INTO _id;
  RETURN _id;
END $function$;

CREATE OR REPLACE FUNCTION public.review_certification_application(_id uuid,_status text,_notes text,_validity_years integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
  IF _status NOT IN ('certified','rejected') OR length(trim(_notes)) < 10 THEN RAISE EXCEPTION 'Provide a valid decision and review notes'; END IF;
  IF _status = 'certified' AND (_validity_years IS NULL OR _validity_years NOT BETWEEN 1 AND 3) THEN RAISE EXCEPTION 'Choose a validity period from 1 to 3 years'; END IF;
  UPDATE public.certification_applications SET status = _status, review_notes = trim(_notes), reviewed_by = auth.uid(), reviewed_at = now(),
    validity_years = CASE WHEN _status = 'certified' THEN _validity_years ELSE NULL END,
    valid_until = CASE WHEN _status = 'certified' THEN current_date + make_interval(years => _validity_years) ELSE NULL END
  WHERE id = _id AND status = 'submitted' AND (_status = 'rejected' OR eligible = true);
  IF NOT FOUND THEN RAISE EXCEPTION 'Application is unavailable or does not meet certification gates'; END IF;
END; $$;

CREATE FUNCTION public.get_public_organisation_directory_v2()
 RETURNS TABLE(id uuid, name text, country text, location text, category text, description text, website text, ownership text, kind text, services text[], languages text[], partnership_goals text, community_name text, capacity text, company_size text, markets text[], verification_status text, verified_at timestamp with time zone, ownership_model text, gcbtas_tier text, community_ownership_percent integer, decision_authority text, benefit_sharing text, consent_process text, cultural_safeguards text, environmental_practices text, partner_commitment text, local_procurement text, fair_employment text, certification_track text, certification_level text, certification_score numeric, certification_valid_until date, premium_listing boolean)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT o.id,o.name,o.country,o.location,o.category,o.description,o.website,o.ownership,o.kind,o.services,o.languages,
    o.partnership_goals,o.community_name,o.capacity,o.company_size,o.markets,o.verification_status,o.verified_at,
    o.ownership_model,o.gcbtas_tier,o.community_ownership_percent,o.decision_authority,o.benefit_sharing,o.consent_process,
    o.cultural_safeguards,o.environmental_practices,o.partner_commitment,o.local_procurement,o.fair_employment,
    c.track,c.certification_level,c.overall_percent,c.valid_until,
    (o.kind = 'company' AND o.premium_until IS NOT NULL AND o.premium_until >= current_date)
  FROM public.organisations o
  LEFT JOIN LATERAL (SELECT a.track,a.certification_level,a.overall_percent,a.valid_until FROM public.certification_applications a
    WHERE a.organisation_id = o.id AND a.status = 'certified' AND a.valid_until >= current_date ORDER BY a.reviewed_at DESC LIMIT 1) c ON true
  WHERE o.published = true ORDER BY o.name LIMIT 500;
$function$;

CREATE TABLE public.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('access','correction','deletion','objection','withdraw_consent','marketing_opt_out','complaint','other')),
  details text NOT NULL CHECK (char_length(details) BETWEEN 10 AND 3000), status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','in_progress','completed','declined')),
  response text NOT NULL DEFAULT '' CHECK (char_length(response) <= 3000), created_at timestamptz NOT NULL DEFAULT now(), responded_at timestamptz);
GRANT SELECT, INSERT, UPDATE ON public.privacy_requests TO authenticated; GRANT ALL ON public.privacy_requests TO service_role;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_requests_own_read ON public.privacy_requests FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin'));
CREATE POLICY privacy_requests_own_insert ON public.privacy_requests FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()) AND status = 'new' AND response = '' AND responded_at IS NULL);
CREATE POLICY privacy_requests_admin_update ON public.privacy_requests FOR UPDATE TO authenticated USING (public.has_role((SELECT auth.uid()), 'admin')) WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.delete_my_account_data()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  UPDATE public.partnership_agreements SET status = 'terminated', terminated_at = coalesce(terminated_at, now()), updated_at = now() WHERE counterpart_id = uid AND status <> 'terminated';
  DELETE FROM public.partnership_disputes WHERE reporter_id = uid;
  DELETE FROM public.post_reactions WHERE user_id = uid;
  DELETE FROM public.post_comments WHERE author_id = uid;
  DELETE FROM public.posts WHERE author_id = uid;
  DELETE FROM public.event_interests WHERE user_id = uid;
  DELETE FROM public.events WHERE creator_id = uid;
  DELETE FROM public.organisation_follows WHERE user_id = uid;
  DELETE FROM public.learning_completions WHERE user_id = uid;
  DELETE FROM public.newsletter_preferences WHERE user_id = uid;
  DELETE FROM public.subscriptions WHERE user_id = uid;
  UPDATE public.certification_applications SET reviewed_by = NULL WHERE reviewed_by = uid;
  DELETE FROM public.profiles WHERE id = uid;
END $function$;

REVOKE ALL ON FUNCTION public.respond_to_partnership_interest(uuid,uuid,text), public.save_partnership_agreement(uuid,text,text,date,date), public.confirm_partnership_agreement(uuid), public.terminate_partnership_agreement(uuid), public.set_organisation_follow(uuid,boolean), public.assess_partnership(uuid,jsonb,text), public.submit_certification_application(uuid,text,jsonb,jsonb,jsonb,jsonb,text), public.review_certification_application(uuid,text,text,integer), public.submit_partner_mechanism_certification(uuid,jsonb,text), public.delete_my_account_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_to_partnership_interest(uuid,uuid,text), public.save_partnership_agreement(uuid,text,text,date,date), public.confirm_partnership_agreement(uuid), public.terminate_partnership_agreement(uuid), public.set_organisation_follow(uuid,boolean), public.assess_partnership(uuid,jsonb,text), public.submit_certification_application(uuid,text,jsonb,jsonb,jsonb,jsonb,text), public.review_certification_application(uuid,text,text,integer), public.submit_partner_mechanism_certification(uuid,jsonb,text), public.delete_my_account_data() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.valid_gcbtas_score_map(jsonb,text[]), public.calculate_cbt_certification(jsonb,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.valid_gcbtas_score_map(jsonb,text[]), public.calculate_cbt_certification(jsonb,jsonb,jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.get_public_organisation_directory_v2() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_organisation_directory_v2() TO anon, authenticated, service_role;