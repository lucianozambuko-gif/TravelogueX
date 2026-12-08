<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Food/home pages stay prototype-only (live site never mutated); the advertising system is real on Lovable Cloud: tables, storage, sign-in, RLS, and activation/renewal through security-definer SQL functions so clients cannot self-activate ads.
- Keep proposed commercial inventory in a shared browser-safe catalog, labelled illustrative; partner forms and saved selections are session-only demonstrations, with no payment, booking or submission to the live site.
- Share food navigation, listing dialogs and commercial panels across the new routes to keep the extensions consistent with the existing design system.
- Ad expiry is derived from ends_at and click budget at read time (get_live_ads), not a cron, so expired ads never show.
- Ad images are resized in the browser and stored as compressed data URLs on campaigns/advertisers: the workspace blocks public storage buckets and live ads must be visible to signed-out visitors.
- Partnership platform (ported from project "Pixel Perfect Replica (33)") lives under /partnerships: layout src/routes/partnerships.tsx (scoped `.cbt` styles, session context), signed-in pages under the pathless partnerships._member gate, code in src/{lib,components}/partnerships. It keeps its own sign-in at /partnerships/auth.
- user_roles holds several rows per user (admin + one membership type); membership queries must filter role in (individual, cbt, company).
- Pages show only expandable spotlight banners (1-2 per page) and small real-size expandable stamps (max 4); postcard/takeover bookings render through the spotlight banner.
