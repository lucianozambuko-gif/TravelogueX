import { COUNTRY_CODES } from "@/lib/countryCodes";

// Listings may store a country as an ISO code ("ZA") or as a name ("South Africa").
export function countryCode(value: string): string {
  const v = value.trim();
  const hit = COUNTRY_CODES.find(
    (c) => c.code.toLowerCase() === v.toLowerCase() || c.name.toLowerCase() === v.toLowerCase(),
  );
  return hit?.code ?? v.toUpperCase();
}

export function countryName(value: string): string {
  const v = value.trim();
  const code = countryCode(v);
  return COUNTRY_CODES.find((c) => c.code === code)?.name ?? v;
}
