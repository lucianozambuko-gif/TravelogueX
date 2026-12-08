DROP POLICY IF EXISTS organisations_published_owner_check ON public.organisations;
REVOKE SELECT ON public.organisations FROM anon;
CREATE OR REPLACE FUNCTION public.owner_has_published_org(_owner uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.organisations WHERE owner_id = _owner AND published)
$$;
DROP POLICY IF EXISTS opportunities_public ON public.opportunities;
CREATE POLICY opportunities_public ON public.opportunities FOR SELECT TO anon, authenticated
  USING (public.owner_has_published_org(owner_id));