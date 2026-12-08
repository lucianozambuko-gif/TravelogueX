DROP POLICY IF EXISTS "settings readable" ON public.ad_settings;
REVOKE SELECT ON public.ad_settings FROM anon;
CREATE POLICY "admin reads settings" ON public.ad_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS opportunities_public ON public.opportunities;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.organisations o WHERE o.owner_id = opportunities.owner_id AND o.published));
GRANT SELECT ON public.organisations TO anon;
CREATE POLICY organisations_published_owner_check ON public.organisations FOR SELECT TO anon, authenticated USING (published);

DROP POLICY IF EXISTS "ad media public read" ON storage.objects;
DROP POLICY IF EXISTS "ad media own upload" ON storage.objects;
DROP POLICY IF EXISTS "ad media own update" ON storage.objects;
DROP POLICY IF EXISTS "ad media own delete" ON storage.objects;