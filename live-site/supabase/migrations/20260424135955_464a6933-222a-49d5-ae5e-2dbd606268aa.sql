-- 1. Default consultancy_type to 'paid' so new members are paid-only.
ALTER TABLE public.members ALTER COLUMN consultancy_type SET DEFAULT 'paid';

-- 2. Create consultancy_sessions table
CREATE TABLE IF NOT EXISTS public.consultancy_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  client_user_id uuid NOT NULL,
  rate numeric(10,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  platform_fee numeric(10,2) NOT NULL DEFAULT 2.00,
  payout_amount numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  notes text,
  preferred_date timestamptz,
  payment_id text,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT consultancy_sessions_status_chk
    CHECK (status IN ('pending','paid','cancelled','refunded')),
  CONSTRAINT consultancy_sessions_payout_chk
    CHECK (payout_amount >= 0 AND platform_fee >= 0 AND rate > 0)
);

CREATE INDEX IF NOT EXISTS consultancy_sessions_member_id_idx
  ON public.consultancy_sessions(member_id);
CREATE INDEX IF NOT EXISTS consultancy_sessions_client_user_id_idx
  ON public.consultancy_sessions(client_user_id);
CREATE INDEX IF NOT EXISTS consultancy_sessions_status_idx
  ON public.consultancy_sessions(status);

-- 3. updated_at trigger
DROP TRIGGER IF EXISTS set_consultancy_sessions_updated_at ON public.consultancy_sessions;
CREATE TRIGGER set_consultancy_sessions_updated_at
  BEFORE UPDATE ON public.consultancy_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. RLS
ALTER TABLE public.consultancy_sessions ENABLE ROW LEVEL SECURITY;

-- Clients (signed-in users) can create their own session requests.
CREATE POLICY "Clients can create their own consultancy sessions"
  ON public.consultancy_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = client_user_id);

-- Consultant or client can view; admins can view all.
CREATE POLICY "Participants and admins can view consultancy sessions"
  ON public.consultancy_sessions
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = client_user_id
    OR member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  );

-- Client can update their own pending session (notes/date) but cannot escalate status.
CREATE POLICY "Clients can update their pending sessions"
  ON public.consultancy_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = client_user_id AND status = 'pending')
  WITH CHECK (auth.uid() = client_user_id AND status = 'pending');

-- Consultant can cancel sessions assigned to them.
CREATE POLICY "Consultants can update their sessions"
  ON public.consultancy_sessions
  FOR UPDATE
  TO authenticated
  USING (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()))
  WITH CHECK (member_id IN (SELECT id FROM public.members WHERE user_id = auth.uid()));

-- Admins full control.
CREATE POLICY "Admins can manage consultancy sessions"
  ON public.consultancy_sessions
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
