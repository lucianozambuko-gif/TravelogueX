/**
 * Are quotes emailed to the member? Off by the owner's choice (23 Dec 2026): WhatsApp button only.
 *
 * To switch on: run migration 20261223120000_quote_emails.sql, verify a sending domain in Bird,
 * set the function secrets listed in supabase/functions/send-quote-email/index.ts and deploy that
 * function. Then set this to true, and say in the Privacy Policy and the help guide that quotes are emailed.
 */
export const QUOTE_EMAILS_ON: boolean = false;
