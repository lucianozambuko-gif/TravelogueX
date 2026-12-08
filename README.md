# TravelogueX companion site

Prototype and add-on features for [traveloguex.com](https://traveloguex.com):
design-preview home and subscription pages, Food Tourism pages, the "Stamps"
advertising system (advertiser portal, checkout, admin) and the partnerships
platform under `/partnerships`.

## Stack

- [TanStack Start](https://tanstack.com/start) (React 19, Vite, server functions)
- [Supabase](https://supabase.com) for the database, sign-in and row-level security
- Tailwind CSS 4 and shadcn/ui components
- [Nitro](https://nitro.build) for the server build, so it can be hosted anywhere

## Run locally

Requires [Bun](https://bun.sh) (or Node.js 22 with npm).

```sh
bun install
cp .env.example .env   # then fill in your Supabase project values
bun run dev            # http://localhost:3000
```

Other scripts: `bun run build`, `bun run start` (serve the build with Node),
`bun run test`, `bun run lint`, `bun run typecheck`.

## Database

SQL migrations are in `drizzle/migrations/`. To set up a new Supabase project,
run them in order in the Supabase SQL editor, or set `DATABASE_URL` and use
`bunx drizzle-kit migrate`. Regenerate `src/integrations/supabase/types.ts`
after schema changes with `bunx supabase gen types typescript --project-id <ref>`.

To use Google sign-in, enable Google under Authentication > Providers in
Supabase with your own Google OAuth client, and add your site URL to the
allowed redirect URLs.

## Deploy

`bun run build` auto-detects Vercel, Netlify and Cloudflare. To choose the
target explicitly, set `NITRO_PRESET` (for example `vercel`, `netlify`,
`cloudflare-module` or `node-server`). Set the variables from `.env.example`
in the host's environment settings. The `VITE_*` values are built into the
browser bundle, so they must be set before `bun run build` runs.

Nine photos (food and partnership pages) must be added to `public/images/`;
see `public/images/README.md`.
