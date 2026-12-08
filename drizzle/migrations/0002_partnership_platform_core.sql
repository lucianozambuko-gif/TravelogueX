CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '', country text NOT NULL DEFAULT '', interests text[] NOT NULL DEFAULT '{}',
  location text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '', languages text[] NOT NULL DEFAULT '{}',
  travel_style text NOT NULL DEFAULT '', website text NOT NULL DEFAULT '', directory_published boolean NOT NULL DEFAULT false,
  privacy_version text NOT NULL DEFAULT '', privacy_accepted_at timestamptz, adult_confirmed boolean NOT NULL DEFAULT false,
  marketing_consent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_own ON public.profiles FOR ALL TO authenticated USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE POLICY profiles_admin_read ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;

CREATE TABLE public.newsletter_preferences (user_id uuid PRIMARY KEY, frequency text NOT NULL DEFAULT 'never' CHECK (frequency IN ('never','monthly','weekly')), topics text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.newsletter_preferences TO authenticated; GRANT ALL ON public.newsletter_preferences TO service_role;
ALTER TABLE public.newsletter_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY newsletter_own ON public.newsletter_preferences FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY newsletter_admin ON public.newsletter_preferences FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.create_member_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE consent jsonb := NEW.raw_user_meta_data->'popia_consent';
BEGIN
  INSERT INTO public.profiles(id, display_name, privacy_version, privacy_accepted_at, adult_confirmed, marketing_consent_at)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'display_name', ''),
    CASE WHEN consent->>'privacy' = 'true' THEN left(coalesce(consent->>'version', ''), 40) ELSE '' END,
    CASE WHEN consent->>'privacy' = 'true' AND consent->>'adult' = 'true' THEN now() ELSE NULL END,
    coalesce(consent->>'adult' = 'true', false),
    CASE WHEN consent->>'marketing' = 'true' THEN now() ELSE NULL END)
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles(user_id,role) VALUES (NEW.id,'individual') ON CONFLICT DO NOTHING;
  IF consent->>'marketing' = 'true' THEN
    INSERT INTO public.newsletter_preferences(user_id, frequency) VALUES (NEW.id, 'monthly') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.create_member_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_member_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_member_profile();

CREATE FUNCTION public.choose_membership(member_type text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF; IF member_type NOT IN ('individual','cbt','company') THEN RAISE EXCEPTION 'Invalid membership'; END IF; UPDATE public.user_roles SET role=member_type::public.app_role WHERE user_id=auth.uid() AND role='individual'; END $$;
REVOKE ALL ON FUNCTION public.choose_membership(text) FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.choose_membership(text) TO authenticated, service_role;

CREATE TABLE public.organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL, country text NOT NULL, location text NOT NULL DEFAULT '', category text NOT NULL, description text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '', ownership text NOT NULL DEFAULT '', kind text NOT NULL CHECK(kind IN ('cbt','company')),
  published boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
  legal_name text NOT NULL DEFAULT '', registration_number text NOT NULL DEFAULT '', founded_year text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '', contact_email text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '',
  services text[] NOT NULL DEFAULT '{}', languages text[] NOT NULL DEFAULT '{}', partnership_goals text NOT NULL DEFAULT '',
  certifications text NOT NULL DEFAULT '', community_name text NOT NULL DEFAULT '', community_benefit text NOT NULL DEFAULT '',
  capacity text NOT NULL DEFAULT '', company_size text NOT NULL DEFAULT '', markets text[] NOT NULL DEFAULT '{}',
  verification_status text NOT NULL DEFAULT 'registered' CHECK (verification_status IN ('registered','pending','verified','rejected')),
  verified_at timestamptz, verification_notes text NOT NULL DEFAULT '',
  ownership_model text NOT NULL DEFAULT '', gcbtas_tier text NOT NULL DEFAULT '' CHECK (gcbtas_tier IN ('','A','B','C','D','E')),
  community_ownership_percent integer CHECK (community_ownership_percent BETWEEN 0 AND 100),
  decision_authority text NOT NULL DEFAULT '', benefit_sharing text NOT NULL DEFAULT '', consent_process text NOT NULL DEFAULT '',
  cultural_safeguards text NOT NULL DEFAULT '', environmental_practices text NOT NULL DEFAULT '', evidence_links text[] NOT NULL DEFAULT '{}',
  partner_commitment text NOT NULL DEFAULT '', local_procurement text NOT NULL DEFAULT '', fair_employment text NOT NULL DEFAULT '',
  premium_until date,
  CONSTRAINT cbt_partnership_majority CHECK (gcbtas_tier <> 'B' OR community_ownership_percent >= 51));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.organisations TO authenticated; GRANT ALL ON public.organisations TO service_role;
ALTER TABLE public.organisations ENABLE ROW LEVEL SECURITY;
CREATE POLICY organisations_owner ON public.organisations FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid() AND public.has_role(auth.uid(),kind::public.app_role));
CREATE POLICY organisations_admin ON public.organisations FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.protect_organisation_review_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN
    IF NEW.kind <> 'company' THEN NEW.premium_until := NULL; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'registered'; NEW.verified_at := NULL; NEW.verification_notes := ''; NEW.premium_until := NULL;
  ELSE
    NEW.verification_status := OLD.verification_status; NEW.verified_at := OLD.verified_at; NEW.verification_notes := OLD.verification_notes; NEW.premium_until := OLD.premium_until;
  END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.protect_organisation_review_fields() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_organisation_review_fields BEFORE INSERT OR UPDATE ON public.organisations FOR EACH ROW EXECUTE FUNCTION public.protect_organisation_review_fields();

CREATE TABLE public.saved_organisations (user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE, PRIMARY KEY(user_id,organisation_id));
GRANT SELECT,INSERT,DELETE ON public.saved_organisations TO authenticated; GRANT ALL ON public.saved_organisations TO service_role;
ALTER TABLE public.saved_organisations ENABLE ROW LEVEL SECURITY;
CREATE POLICY saves_own ON public.saved_organisations FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

CREATE TABLE public.opportunities (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, title text NOT NULL, mechanism text NOT NULL, country text NOT NULL, description text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  location text NOT NULL DEFAULT '', custom_mechanisms jsonb NOT NULL DEFAULT '[]'::jsonb, featured_until date,
  CONSTRAINT opportunities_custom_mechanisms_shape CHECK (jsonb_typeof(custom_mechanisms) = 'array' AND jsonb_array_length(custom_mechanisms) <= 10));
GRANT SELECT ON public.opportunities TO anon; GRANT SELECT,INSERT,UPDATE,DELETE ON public.opportunities TO authenticated; GRANT ALL ON public.opportunities TO service_role;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon,authenticated USING(true);
CREATE POLICY opportunities_owner ON public.opportunities FOR ALL TO authenticated USING(owner_id=auth.uid()) WITH CHECK(owner_id=auth.uid() AND (public.has_role(auth.uid(),'cbt') OR public.has_role(auth.uid(),'company')));
CREATE POLICY opportunities_admin ON public.opportunities FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.expressions_of_interest (opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE, user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, note text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')), responded_at timestamptz, PRIMARY KEY(opportunity_id,user_id));
GRANT SELECT,INSERT ON public.expressions_of_interest TO authenticated; GRANT ALL ON public.expressions_of_interest TO service_role;
ALTER TABLE public.expressions_of_interest ENABLE ROW LEVEL SECURITY;
CREATE POLICY interest_read ON public.expressions_of_interest FOR SELECT TO authenticated USING(user_id=auth.uid() OR EXISTS(SELECT 1 FROM public.opportunities o WHERE o.id=opportunity_id AND o.owner_id=auth.uid()));
CREATE POLICY interest_create ON public.expressions_of_interest FOR INSERT TO authenticated WITH CHECK(user_id=auth.uid());
CREATE POLICY interests_admin_read ON public.expressions_of_interest FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.get_public_individual_directory()
RETURNS TABLE (id uuid, display_name text, country text, location text, bio text, interests text[], languages text[], travel_style text, website text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.display_name, p.country, p.location, p.bio, p.interests, p.languages, p.travel_style, p.website
  FROM public.profiles p
  WHERE p.directory_published = true AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id AND ur.role = 'individual')
  ORDER BY p.display_name LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.get_public_individual_directory() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_individual_directory() TO anon, authenticated;

CREATE TABLE public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), author_id uuid NOT NULL, author_name text NOT NULL,
  organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
  kind text NOT NULL CONSTRAINT posts_kind_check CHECK (kind IN ('story','discussion','question','best_practice','lesson_learned','case_study','partnership_update','news','resource','research','policy','opinion')),
  title text NOT NULL, body text NOT NULL, country text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  moderated_by uuid, moderated_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated; GRANT SELECT ON public.posts TO anon; GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY posts_public_read ON public.posts FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY posts_author_read ON public.posts FOR SELECT TO authenticated USING (author_id = auth.uid());
CREATE POLICY posts_author_create ON public.posts FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND status = 'pending' AND moderated_by IS NULL AND moderated_at IS NULL);
CREATE POLICY posts_admin ON public.posts FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.post_comments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, author_id uuid NOT NULL, author_name text NOT NULL, body text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.post_comments TO authenticated; GRANT SELECT ON public.post_comments TO anon; GRANT ALL ON public.post_comments TO service_role;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY comments_public_read ON public.post_comments FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY comments_author_read ON public.post_comments FOR SELECT TO authenticated USING (author_id = auth.uid());
CREATE POLICY comments_author_create ON public.post_comments FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND status = 'pending' AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved'));
CREATE POLICY comments_admin ON public.post_comments FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.post_reactions (post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE, user_id uuid NOT NULL, reaction text NOT NULL DEFAULT 'appreciate' CHECK (reaction IN ('appreciate','inspired','useful')), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (post_id, user_id));
GRANT SELECT, INSERT, DELETE ON public.post_reactions TO authenticated; GRANT ALL ON public.post_reactions TO service_role;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY reactions_read ON public.post_reactions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved') OR public.has_role(auth.uid(),'admin'));
CREATE POLICY reactions_create ON public.post_reactions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts p WHERE p.id = post_id AND p.status = 'approved'));
CREATE POLICY reactions_delete ON public.post_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY reactions_admin ON public.post_reactions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), creator_id uuid NOT NULL, creator_name text NOT NULL, organisation_id uuid REFERENCES public.organisations(id) ON DELETE SET NULL,
  title text NOT NULL, description text NOT NULL, event_type text NOT NULL, country text NOT NULL DEFAULT '', location text NOT NULL DEFAULT '', venue text NOT NULL DEFAULT '',
  online boolean NOT NULL DEFAULT false, starts_at timestamptz NOT NULL, ends_at timestamptz, external_url text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), featured_until date, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated; GRANT SELECT ON public.events TO anon; GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_public_read ON public.events FOR SELECT TO anon,authenticated USING (status = 'approved');
CREATE POLICY events_creator_read ON public.events FOR SELECT TO authenticated USING (creator_id = auth.uid());
CREATE POLICY events_creator_create ON public.events FOR INSERT TO authenticated WITH CHECK (creator_id = auth.uid() AND status = 'pending');
CREATE POLICY events_admin ON public.events FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.protect_paid_placement()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN NEW.featured_until := NULL; ELSE NEW.featured_until := OLD.featured_until; END IF;
  RETURN NEW;
END $function$;
REVOKE ALL ON FUNCTION public.protect_paid_placement() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER protect_opportunity_placement BEFORE INSERT OR UPDATE ON public.opportunities FOR EACH ROW EXECUTE FUNCTION public.protect_paid_placement();
CREATE TRIGGER protect_event_placement BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.protect_paid_placement();

CREATE TABLE public.event_interests (event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE, user_id uuid NOT NULL, status text NOT NULL DEFAULT 'interested' CHECK (status IN ('interested','attended')), created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (event_id, user_id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_interests TO authenticated; GRANT ALL ON public.event_interests TO service_role;
ALTER TABLE public.event_interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY event_interests_own ON public.event_interests FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.status = 'approved'));
CREATE POLICY event_interests_admin ON public.event_interests FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.organisation_follows (organisation_id uuid NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE, user_id uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (organisation_id, user_id));
GRANT SELECT, INSERT, DELETE ON public.organisation_follows TO authenticated; GRANT ALL ON public.organisation_follows TO service_role;
ALTER TABLE public.organisation_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY follows_own ON public.organisation_follows FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.organisations o WHERE o.id = organisation_id AND o.published));
CREATE POLICY follows_admin ON public.organisation_follows FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.learning_completions (user_id uuid NOT NULL, module_slug text NOT NULL, completed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, module_slug));
GRANT SELECT, INSERT, DELETE ON public.learning_completions TO authenticated; GRANT ALL ON public.learning_completions TO service_role;
ALTER TABLE public.learning_completions ENABLE ROW LEVEL SECURITY;
CREATE POLICY learning_own ON public.learning_completions FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY learning_admin ON public.learning_completions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partnership_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL, counterpart_id uuid NOT NULL, title text NOT NULL, responsibilities text NOT NULL DEFAULT '', financial_arrangements text NOT NULL DEFAULT '',
  nonexclusive boolean NOT NULL DEFAULT true, voluntary boolean NOT NULL DEFAULT true, community_autonomy boolean NOT NULL DEFAULT true,
  starts_on date, ends_on date, owner_confirmed boolean NOT NULL DEFAULT false, counterpart_confirmed boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','terminated')), activated_at timestamptz, terminated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE (opportunity_id, counterpart_id));
GRANT SELECT ON public.partnership_agreements TO authenticated; GRANT ALL ON public.partnership_agreements TO service_role;
ALTER TABLE public.partnership_agreements ENABLE ROW LEVEL SECURITY;
CREATE POLICY agreements_participant_read ON public.partnership_agreements FOR SELECT TO authenticated USING (auth.uid() IN (owner_id,counterpart_id));
CREATE POLICY agreements_admin ON public.partnership_agreements FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.partnership_disputes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), agreement_id uuid NOT NULL REFERENCES public.partnership_agreements(id) ON DELETE CASCADE, reporter_id uuid NOT NULL,
  subject text NOT NULL, description text NOT NULL, status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','reviewing','resolved','closed')), admin_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(), resolved_at timestamptz);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partnership_disputes TO authenticated; GRANT ALL ON public.partnership_disputes TO service_role;
ALTER TABLE public.partnership_disputes ENABLE ROW LEVEL SECURITY;
CREATE POLICY disputes_participant_read ON public.partnership_disputes FOR SELECT TO authenticated USING (reporter_id = auth.uid() OR EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)));
CREATE POLICY disputes_participant_create ON public.partnership_disputes FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid() AND status = 'open' AND EXISTS (SELECT 1 FROM public.partnership_agreements a WHERE a.id = agreement_id AND auth.uid() IN (a.owner_id,a.counterpart_id)));
CREATE POLICY disputes_admin ON public.partnership_disputes FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.membership_plans (code text PRIMARY KEY, name text NOT NULL, audience text NOT NULL CHECK (audience IN ('individual','cbt','company')), price_cents integer NOT NULL CHECK (price_cents >= 0),
  currency text NOT NULL DEFAULT 'EUR' CHECK (currency = 'EUR'), interval text NOT NULL DEFAULT 'year' CHECK (interval = 'year'), features text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT membership_plans_cbt_always_free CHECK (audience <> 'cbt' OR price_cents = 0));
GRANT SELECT ON public.membership_plans TO anon, authenticated; GRANT INSERT, UPDATE, DELETE ON public.membership_plans TO authenticated; GRANT ALL ON public.membership_plans TO service_role;
ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_public_read ON public.membership_plans FOR SELECT TO anon,authenticated USING (active = true);
CREATE POLICY plans_admin ON public.membership_plans FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, plan_code text NOT NULL REFERENCES public.membership_plans(code),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','cancelled','expired','complimentary')), provider text NOT NULL DEFAULT '', current_period_end timestamptz, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions TO authenticated; GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscriptions_own_read ON public.subscriptions FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY subscriptions_admin ON public.subscriptions FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE INDEX posts_public_created ON public.posts(status,created_at DESC);
CREATE INDEX comments_post_created ON public.post_comments(post_id,created_at);
CREATE INDEX events_public_starts ON public.events(status,starts_at);
CREATE INDEX agreements_participants ON public.partnership_agreements(owner_id,counterpart_id);
CREATE INDEX disputes_status ON public.partnership_disputes(status,created_at DESC);

CREATE OR REPLACE FUNCTION public.get_public_post_reaction_counts()
RETURNS TABLE (post_id uuid, reaction_count bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.post_id, count(*)::bigint FROM public.post_reactions r JOIN public.posts p ON p.id = r.post_id WHERE p.status = 'approved' GROUP BY r.post_id;
$$;
REVOKE ALL ON FUNCTION public.get_public_post_reaction_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_post_reaction_counts() TO anon, authenticated;

INSERT INTO public.profiles(id) SELECT id FROM auth.users ON CONFLICT DO NOTHING;
INSERT INTO public.user_roles(user_id, role) SELECT id, 'individual' FROM auth.users ON CONFLICT DO NOTHING;