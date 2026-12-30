# Moving the old site's members to the new TravelogueX

Handover section, written 30 Dec 2026.

## Where things stand

- The old site (www.traveloguex.com, on the old web host) has **17 members, 2 trips and 1 group**
  ("Travels in South Africa"), counted on its public pages on 18 Dec 2026. None of them are in the new
  Supabase project yet.
- **Where the old site keeps its data is still unknown.** It isn't in any of the 5 Supabase projects in
  Luciano's account, and the Lovable companion project's database has no members. Whoever built the old
  site, or its hosting account, has the export.
- Everything else is ready: an import script, CSV templates, and a page where moved members set their
  first password (`/moved`). See the pull request "Move the old site's members".

## Before you start

1. **Emails work.** Supabase Auth has a custom SMTP sender, and under Authentication > URL
   Configuration the Site URL is the live address and the Redirect URLs include
   `https://traveloguex.com/**`. Without this, moved members never get their password link.
2. **The `/moved` page is live** (the pull request above is merged).
3. **An export from the old site**, with at least each member's email, name and account type, plus
   their trips and group members. If the old database is Supabase or Lovable Cloud, export each
   table from the Table Editor as CSV.

## Run the import

1. Copy the three files in `scripts/old-members-import/` that end in `.template.csv` into a folder
   **outside the repository**, for example `~/old-members/`, and rename them `members.csv`,
   `trips.csv` and `groups.csv`. Fill them from the export, one row per member, trip or group. Lists
   such as countries use `;` between items. `account_type` is traveler, travel_agent,
   travel_blogger or tourism_company.
2. Check the files. This writes nothing:

   ```sh
   cd live-site
   node scripts/old-members-import/import.mjs ~/old-members
   ```

   Fix anything it lists, and run it again until it says the files look right. It needs Node 22.18
   or newer.
3. Move them in. Type the two values in your own terminal, never in git or a chat. The service role
   key is in Supabase > Project Settings > API keys.

   ```sh
   export SUPABASE_URL="https://<project-ref>.supabase.co"
   export SUPABASE_SERVICE_ROLE_KEY="<service_role key>"
   node scripts/old-members-import/import.mjs ~/old-members --apply
   ```

4. Read `~/old-members/moved-members-report.csv`. Each member shows whether their account and profile
   were created, how many trips came across, whether their photo was copied, and any notes. It's safe
   to run step 3 again after fixing a problem: it skips what's already there.
5. Check Admin > Members on the site: the moved members should show alongside the existing ones.

## What the import does

- Creates a sign-in account for each email, already confirmed, with a long random password that
  nobody knows, and marks it `moved_from_old_site` in the user's metadata.
- Creates their member profile, keeping their join date if the CSV has one.
- Copies their profile photo into the `avatars` bucket when the old photo address still works.
- Adds their trips (published, unless the CSV says draft) and their groups, with the owner as the
  group's admin.

## What doesn't move

- **Passwords.** Members set a new one at `/moved`, which emails them a link that opens the
  password card in their dashboard.
- **Paid consultancy** stays switched off, because on the new site it needs a membership plan. The
  report lists who had it on.
- **Paid plans from the old site.** If anyone paid there, add their plan by hand in Admin.
- **Messages, favourites and reviews.** These aren't in the templates.
- **Company type** (tour operator and so on) is only saved once PR 61's SQL has run. Otherwise the
  report says so, and it can be set in Admin later.

## After the import

1. Switch traveloguex.com to the new site.
2. Send each moved member the note in `docs/old-members-move-note.md`, one email each.
3. Delete the CSV files and the report from your computer once everyone is in. They hold personal
   details, and South Africa's privacy law (POPIA) asks you not to keep copies you no longer need.
4. The new database is in Supabase's eu-north-1 region (Stockholm). Check that the Privacy Policy
   says personal details may be stored outside South Africa.
