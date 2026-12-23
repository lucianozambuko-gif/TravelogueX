-- Quotes by email (23 Dec 2026).
--
-- When a Travel Agent sends or changes a quote, the send-quote-email function
-- emails it to the member it is for. The agent never sees the address: the
-- function gets it from claim_agent_quote_email(), which only the service role
-- can call, and it is the address the member signed up with and confirmed.
--
-- This table records what was emailed. It stops repeats and lets the agent see
-- that a quote went out. It holds no email address.
--
-- Additive: nothing existing is changed. Safe to run twice.

CREATE TABLE IF NOT EXISTS public.agent_quote_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id uuid NOT NULL REFERENCES public.agent_quotes(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  -- Set once the email service has accepted the email.
  sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS agent_quote_emails_quote_idx ON public.agent_quote_emails (quote_id, claimed_at DESC);

ALTER TABLE public.agent_quote_emails ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Agents and admins see quote emails" ON public.agent_quote_emails;
CREATE POLICY "Agents and admins see quote emails" ON public.agent_quote_emails
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.agent_quotes q
               WHERE q.id = quote_id AND q.agent_member_id = public.current_member_id())
  );
REVOKE ALL ON public.agent_quote_emails FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.agent_quote_emails TO authenticated;
GRANT ALL ON public.agent_quote_emails TO service_role;

-- Reserve the next email for a quote and return what it needs, or the reason
-- there is nothing to send:
--   not_found    no such quote, or _user is not the agent who sent it
--   closed       answered, withdrawn, cancelled or expired
--   already_sent this version has been emailed (or is being emailed now)
--   limit        5 emails for one quote, or 10 a day from one agent to one member
--   no_email     the member has no confirmed address
CREATE OR REPLACE FUNCTION public.claim_agent_quote_email(_quote uuid, _user uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  q public.agent_quotes;
  v_last timestamptz;
  v_to text;
  v_id uuid;
BEGIN
  SELECT aq.* INTO q FROM public.agent_quotes aq
    JOIN public.members m ON m.id = aq.agent_member_id
    WHERE aq.id = _quote AND m.user_id = _user
    FOR UPDATE OF aq;
  IF q.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_found'); END IF;
  IF q.status <> 'sent' OR q.valid_until < current_date THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'closed');
  END IF;

  -- A claim that never finished (the function stopped half way) frees up after 2 minutes.
  DELETE FROM public.agent_quote_emails
    WHERE quote_id = q.id AND sent_at IS NULL AND claimed_at < now() - interval '2 minutes';

  SELECT max(claimed_at) INTO v_last FROM public.agent_quote_emails WHERE quote_id = q.id;
  IF v_last IS NOT NULL AND v_last >= q.updated_at THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_sent');
  END IF;

  IF (SELECT count(*) FROM public.agent_quote_emails WHERE quote_id = q.id) >= 5
     OR (SELECT count(*) FROM public.agent_quote_emails e
           JOIN public.agent_quotes x ON x.id = e.quote_id
          WHERE x.agent_member_id = q.agent_member_id AND x.traveler_member_id = q.traveler_member_id
            AND e.claimed_at > now() - interval '1 day') >= 10 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'limit');
  END IF;

  SELECT nullif(btrim(u.email), '') INTO v_to
    FROM public.members m JOIN auth.users u ON u.id = m.user_id
    WHERE m.id = q.traveler_member_id AND u.email_confirmed_at IS NOT NULL;
  IF v_to IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'no_email'); END IF;

  INSERT INTO public.agent_quote_emails (quote_id) VALUES (q.id) RETURNING id INTO v_id;

  RETURN jsonb_build_object(
    'ok', true,
    'email_id', v_id,
    'to', v_to,
    'updated', v_last IS NOT NULL,
    'traveller_name', public.member_display_name(q.traveler_member_id),
    'agent_name', public.member_display_name(q.agent_member_id),
    'title', q.title,
    'details', q.details,
    'travel_start', q.travel_start,
    'travel_end', q.travel_end,
    'travellers', q.travellers,
    'total_price', q.total_price,
    'valid_until', q.valid_until
  );
END $$;
REVOKE EXECUTE ON FUNCTION public.claim_agent_quote_email(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_agent_quote_email(uuid, uuid) TO service_role;
