CREATE TABLE IF NOT EXISTS public.consultant_payout_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL UNIQUE,
  default_currency text NOT NULL DEFAULT 'EUR',
  default_method text NOT NULL DEFAULT 'eft',
  eft_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  paypal_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  payfast_details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultant_payout_preferences TO authenticated;
GRANT ALL ON public.consultant_payout_preferences TO service_role;

ALTER TABLE public.consultant_payout_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Consultants view own payout prefs"
  ON public.consultant_payout_preferences FOR SELECT TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Consultants insert own payout prefs"
  ON public.consultant_payout_preferences FOR INSERT TO authenticated
  WITH CHECK (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Consultants update own payout prefs"
  ON public.consultant_payout_preferences FOR UPDATE TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()))
  WITH CHECK (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

CREATE POLICY "Admins manage payout prefs"
  ON public.consultant_payout_preferences FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_payout_prefs_updated_at
  BEFORE UPDATE ON public.consultant_payout_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();