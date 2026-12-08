import { SITE_URL } from "./siteUrl";

/**
 * Canonical password-reset URL.
 *
 * All `supabase.auth.resetPasswordForEmail` calls MUST use this constant.
 *
 * Recovery emails land directly on the custom-domain dashboard with
 * `?focus=password`, which auto-opens the password change card once the
 * recovery session is established. The dashboard route is statically
 * served by the SPA, so deep navigation works reliably on the custom
 * domain (unlike the standalone `/reset-password` route).
 *
 * NOTE: This URL must be in the Supabase project's Auth → URL Configuration
 * redirect allow-list, otherwise Supabase will reject the request.
 */
export const PASSWORD_RESET_REDIRECT_URL = `${SITE_URL}/dashboard?focus=password`;

/**
 * Where to send the user after a successful password reset completion.
 * Used by PasswordChangeCard once `updateUser({ password })` succeeds in
 * recovery mode.
 */
export const POST_PASSWORD_RESET_REDIRECT_URL = SITE_URL;
