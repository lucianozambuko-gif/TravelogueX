# Notes for contributors

- Database changes go in a new numbered SQL file in `drizzle/migrations/`; never edit one that has already run. Regenerate `src/integrations/supabase/types.ts` afterwards.
- Secrets live in `.env` locally and in the hosting provider's settings, never in git. Only `VITE_*` values reach the browser.
- Avoid force-pushing shared branches.

- Food/home pages stay prototype-only (live site never mutated); the advertising system is real on Supabase: tables, storage, sign-in, RLS, and activation/renewal through security-definer SQL functions so clients cannot self-activate ads.
- Keep proposed commercial inventory in a shared browser-safe catalog, labelled illustrative; partner forms and saved selections are session-only demonstrations, with no payment, booking or submission to the live site.
- Share food navigation, listing dialogs and commercial panels across the new routes to keep the extensions consistent with the existing design system.
- Ad expiry is derived from ends_at and click budget at read time (get_live_ads), not a cron, so expired ads never show.
- Ad images are resized in the browser and stored as compressed data URLs on campaigns/advertisers: the workspace blocks public storage buckets and live ads must be visible to signed-out visitors.
- Partnership platform (ported from project "Pixel Perfect Replica (33)") lives under /partnerships: layout src/routes/partnerships.tsx (scoped `.cbt` styles, session context), signed-in pages under the pathless partnerships._member gate, code in src/{lib,components}/partnerships. It keeps its own sign-in at /partnerships/auth.
- user_roles holds several rows per user (admin + one membership type); membership queries must filter role in (individual, cbt, company).
- Pages show only expandable spotlight banners (1-2 per page) and small real-size expandable stamps (max 4); postcard/takeover bookings render through the spotlight banner.
