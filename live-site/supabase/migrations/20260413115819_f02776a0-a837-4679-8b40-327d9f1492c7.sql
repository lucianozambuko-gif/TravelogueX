
-- EFT payments table
CREATE TABLE public.eft_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  member_id UUID NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  package_type TEXT NOT NULL DEFAULT 'premium',
  amount NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  reference TEXT NOT NULL,
  proof_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  slots JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.eft_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own EFT payments"
  ON public.eft_payments FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own EFT payments"
  ON public.eft_payments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all EFT payments"
  ON public.eft_payments FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update EFT payments"
  ON public.eft_payments FOR UPDATE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete EFT payments"
  ON public.eft_payments FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_eft_payments_updated_at
  BEFORE UPDATE ON public.eft_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Storage bucket for proof-of-payment files
INSERT INTO storage.buckets (id, name, public) VALUES ('eft-proofs', 'eft-proofs', false);

CREATE POLICY "Users can upload own EFT proofs"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'eft-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can view own EFT proofs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'eft-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Admins can view all EFT proofs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'eft-proofs' AND has_role(auth.uid(), 'admin'::app_role));
