export interface TripClassification {
  label: string;
  value: string;
}

export const TRIP_CLASSIFICATIONS: TripClassification[] = [
  { label: "Community-based Tourism", value: "community" },
  { label: "Ecotourism", value: "eco" },
  { label: "Adventure Tourism", value: "adventure" },
  { label: "Cultural Tourism", value: "cultural" },
  { label: "Sustainable Tourism", value: "sustainable" },
  { label: "Heritage Tourism", value: "heritage" },
  { label: "Gastronomy Tourism", value: "gastronomy" },
  { label: "Wellness Tourism", value: "wellness" },
  { label: "Educational Tourism", value: "educational" },
  { label: "Rural Tourism", value: "rural" },
  { label: "Agritourism", value: "agri" },
  { label: "Archaeological Tourism", value: "archaeological" },
  { label: "Art Tourism", value: "art" },
  { label: "Astronomy Tourism", value: "astronomy" },
  { label: "Bicycle Tourism", value: "bicycle" },
  { label: "Bird Watching Tourism", value: "birdwatching" },
  { label: "Business Tourism", value: "business" },
  { label: "Cave Tourism", value: "cave" },
  { label: "Charity Tourism", value: "charity" },
  { label: "Coastal Tourism", value: "coastal" },
  { label: "Creative Tourism", value: "creative" },
  { label: "Cruise Tourism", value: "cruise" },
  { label: "Dark Tourism", value: "dark" },
  { label: "Desert Tourism", value: "desert" },
  { label: "Diaspora Tourism", value: "diaspora" },
  { label: "Disaster Tourism", value: "disaster" },
  { label: "Diving Tourism", value: "diving" },
  { label: "Extreme Tourism", value: "extreme" },
  { label: "Faith Tourism", value: "faith" },
  { label: "Film Tourism", value: "film" },
  { label: "Fishing Tourism", value: "fishing" },
  { label: "Geo Tourism", value: "geo" },
  { label: "Glamping Tourism", value: "glamping" },
  { label: "Golf Tourism", value: "golf" },
  { label: "Health Tourism", value: "health" },
  { label: "Hiking Tourism", value: "hiking" },
  { label: "Historical Tourism", value: "historical" },
  { label: "Hunting Tourism", value: "hunting" },
  { label: "Indigenous Tourism", value: "indigenous" },
  { label: "Island Tourism", value: "island" },
  { label: "Jungle Tourism", value: "jungle" },
  { label: "Luxury Tourism", value: "luxury" },
  { label: "Maritime Tourism", value: "maritime" },
  { label: "Medical Tourism", value: "medical" },
  { label: "Military Tourism", value: "military" },
  { label: "Mountain Tourism", value: "mountain" },
  { label: "Music Tourism", value: "music" },
  { label: "Nautical Tourism", value: "nautical" },
  { label: "Nomadic Tourism", value: "nomadic" },
  { label: "Overland Tourism", value: "overland" },
  { label: "Photography Tourism", value: "photography" },
  { label: "Pilgrimage Tourism", value: "pilgrimage" },
  { label: "Polar Tourism", value: "polar" },
  { label: "Railway Tourism", value: "railway" },
  { label: "Regenerative Tourism", value: "regenerative" },
  { label: "Religious Tourism", value: "religious" },
  { label: "River Tourism", value: "river" },
  { label: "Safari Tourism", value: "safari" },
  { label: "Slow Tourism", value: "slow" },
  { label: "Space Tourism", value: "space" },
  { label: "Sports Tourism", value: "sports" },
  { label: "Urban Tourism", value: "urban" },
  { label: "Volunteer Tourism", value: "volunteer" },
  { label: "War Tourism", value: "war" },
  { label: "Wildlife Tourism", value: "wildlife" },
  { label: "Wine Tourism", value: "wine" },
  { label: "Winter Tourism", value: "winter" },
];

export function formatCurrency(amount: number, currency: string = "USD"): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function getCostRange(cost: number): string {
  if (cost < 1000) return "Under $1,000";
  if (cost < 2500) return "$1,000 – $2,500";
  if (cost < 5000) return "$2,500 – $5,000";
  return "$5,000+";
}

/**
 * Localized cost band. Trip total_cost is stored in USD; this converts the
 * thresholds and the value into the visitor's active currency so the displayed
 * band matches what they'd actually pay.
 */
export function getLocalizedCostRange(
  costUsd: number,
  convert: (amount: number, from: string) => number,
  format: (amount: number) => string,
): string {
  const v = convert(costUsd, "USD");
  const t1 = convert(1000, "USD");
  const t2 = convert(2500, "USD");
  const t3 = convert(5000, "USD");
  if (v < t1) return `Under ${format(t1)}`;
  if (v < t2) return `${format(t1)} – ${format(t2)}`;
  if (v < t3) return `${format(t2)} – ${format(t3)}`;
  return `${format(t3)}+`;
}

export function getClassificationLabel(value: string): string {
  return TRIP_CLASSIFICATIONS.find(c => c.value === value)?.label ?? value;
}
