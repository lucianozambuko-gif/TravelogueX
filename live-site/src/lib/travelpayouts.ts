export const TRAVELPAYOUTS_SCRIPT_SRC = "https://emrldtp.com/NjE0MTU4.js?t=614158";

/** Pages where members manage their account: no partner script there. Keep in sync with index.html. */
const ACCOUNT_PREFIXES = [
  "/dashboard", "/admin", "/messages", "/login", "/register", "/reset-password",
  "/complete-profile", "/subscription", "/ai-trip", "/trip/new", "/dev/",
];

export function shouldLoadTravelpayouts(pathname: string): boolean {
  return !ACCOUNT_PREFIXES.some((p) => pathname.startsWith(p));
}
