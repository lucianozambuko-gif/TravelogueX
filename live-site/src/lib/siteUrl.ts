/**
 * Public address of the site. Set VITE_SITE_URL in the hosting provider
 * (e.g. https://traveloguex.com); otherwise the current origin is used.
 */
const fromEnv = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/+$/, "");

export const SITE_URL: string =
  fromEnv || (typeof window !== "undefined" ? window.location.origin : "https://traveloguex.com");
