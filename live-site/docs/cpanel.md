# Hosting the site on cPanel

Only the website moves to cPanel. The database, sign-in, photos, payments, AI and timed
jobs stay in Supabase, so the server needs no Node.js or MySQL, only Apache and PHP 7.4+.

1. On a computer with Node.js 22, run `npm ci` in `live-site/`.
2. Create `live-site/.env`:
   ```
   VITE_SUPABASE_URL="https://YOUR-PROJECT-REF.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="..."
   VITE_SITE_URL="https://traveloguex.com"
   ```
   These are public values and are built into the files, so build again after a change.
   Never put the Supabase service role key here.
3. Run `npm run build:cpanel`.
4. Back up `public_html`, then upload everything inside `dist-cpanel/`, including the hidden
   `.htaccess`. Use the top of a domain or subdomain, not a subfolder.
5. Turn on the SSL certificate, then uncomment the two https lines in `.htaccess`
   (in `cpanel/.htaccess`, so the next build keeps them).
6. In Supabase > Authentication > URL Configuration, set the Site URL to the new address and
   add `https://traveloguex.com/**` to the redirect list.
7. In Supabase > Authentication > SMTP, enter an email service. Without one, only the
   project's own team receives sign-up and password emails.

When moving the domain, keep its existing email (MX) records.

Check after uploading: open `/subscription` directly, share a trip on WhatsApp, sign up with a
new email address, and reset a password.

Every update is a new build and upload. Upload the `assets` folder first and `index.html` last.
