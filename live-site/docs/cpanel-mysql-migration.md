## cPanel + MySQL migration prep

This repository is still a React frontend that currently talks to Lovable Cloud services for authentication, database access, storage, and backend functions.

To prepare it for hosted cPanel deployment, I added the frontend hosting piece that cPanel/Apache needs:

- `public/.htaccess` — enables SPA route fallback so direct URL refreshes work on Apache/cPanel.

I also generated a migration handoff pack in `/mnt/documents/cpanel-migration-pack/` with:

- `mysql_schema.sql` — MySQL 8 schema starter for the current app data model plus auth replacement tables.
- `api-spec.md` — PHP/MySQL API contract required to replace the current backend calls.
- `frontend-backend-audit.md` — audit of the current frontend/backend touchpoints.
- `cpanel-deployment-guide.md` — practical deployment notes for cPanel.

## What still has to be replaced

The frontend still directly uses backend SDK calls in many places, including:

- authentication flows
- file uploads
- table CRUD for members, trips, social features, subscriptions, messages, and consultancy bookings
- PayFast checkout creation + ITN webhook handling
- AI trip builder/admin password reset backend functions

That means this repo is now **ready for cPanel static hosting**, but **not yet fully switched to MySQL/PHP at runtime** until those calls are replaced with your PHP API.

## Recommended migration order

1. Build the PHP auth layer and MySQL `users` / `user_sessions` / `password_reset_tokens` tables.
2. Replace member/profile and trip CRUD endpoints.
3. Replace file upload flows for avatars, trip gallery, and EFT proofs.
4. Rebuild payment endpoints for PayFast checkout + ITN callbacks.
5. Rebuild admin actions.
6. Rebuild AI endpoints.
7. Swap frontend data/auth calls from the current backend SDK to your PHP API client.

## cPanel frontend deployment

1. Run a production build.
2. Upload the contents of `dist/` to `public_html/`.
3. Confirm `.htaccess` is present in the uploaded root.
4. Point your domain to the cPanel account.

## Important note

Because the current app still depends on the existing backend SDK, uploading only `dist/` to cPanel will host the frontend shell correctly, but full app functionality will not work against MySQL until the PHP API is implemented and the frontend is rewired to it.