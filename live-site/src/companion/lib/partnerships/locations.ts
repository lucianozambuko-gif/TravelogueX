import { countries } from "@/companion/lib/partnerships/location-data";

export { countries };

const cityCache = new Map<string, Promise<string[]>>();

export function countryCodeForName(name: string) {
  return (
    countries.find((country) => country.name.toLowerCase() === name.trim().toLowerCase())?.code ??
    ""
  );
}

export function isKnownCountry(name: string) {
  return Boolean(countryCodeForName(name));
}

export function loadCities(countryCode: string): Promise<string[]> {
  if (!countryCode) return Promise.resolve([]);
  const cached = cityCache.get(countryCode);
  if (cached) return cached;
  const request = fetch(`/locations/${countryCode}.json`)
    .then((response) => {
      if (!response.ok) throw new Error("The city and town list could not be loaded.");
      return response.json() as Promise<unknown>;
    })
    .then((value) => {
      if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
        throw new Error("The city and town list is invalid.");
      }
      return value as string[];
    })
    .catch((error) => {
      cityCache.delete(countryCode);
      throw error;
    });
  cityCache.set(countryCode, request);
  return request;
}

export function searchCities(cities: string[], query: string, limit = 200) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return cities.slice(0, limit);
  const startsWith: string[] = [];
  const contains: string[] = [];
  for (const city of cities) {
    const candidate = city.toLocaleLowerCase();
    if (candidate.startsWith(term)) startsWith.push(city);
    else if (candidate.includes(term)) contains.push(city);
    if (startsWith.length >= limit) break;
  }
  return startsWith.length >= limit
    ? startsWith.slice(0, limit)
    : [...startsWith, ...contains].slice(0, limit);
}

export function matchesLocation(
  rowCountry: string,
  rowLocation: string,
  selectedCountry: string,
  selectedLocation: string,
) {
  const cityTerm = selectedLocation.trim().toLocaleLowerCase();
  return (
    (!selectedCountry || rowCountry.toLocaleLowerCase() === selectedCountry.toLocaleLowerCase()) &&
    (!cityTerm || rowLocation.toLocaleLowerCase().includes(cityTerm))
  );
}
