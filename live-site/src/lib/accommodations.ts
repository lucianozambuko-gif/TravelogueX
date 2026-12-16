// Destinations suggested on Accommodation & More (quick picks for the search boxes).

export type PopularDestination = {
  label: string;
  region: "Europe" | "Asia" | "Americas" | "Africa & ME" | "Oceania";
};
export const POPULAR_DESTINATIONS: PopularDestination[] = [
  { label: "Paris, France", region: "Europe" },
  { label: "Rome, Italy", region: "Europe" },
  { label: "Lisbon, Portugal", region: "Europe" },
  { label: "Barcelona, Spain", region: "Europe" },
  { label: "London, United Kingdom", region: "Europe" },
  { label: "Amsterdam, Netherlands", region: "Europe" },
  { label: "Reykjavík, Iceland", region: "Europe" },
  { label: "Santorini, Greece", region: "Europe" },
  { label: "Istanbul, Türkiye", region: "Europe" },
  { label: "Tokyo, Japan", region: "Asia" },
  { label: "Kyoto, Japan", region: "Asia" },
  { label: "Bangkok, Thailand", region: "Asia" },
  { label: "Bali, Indonesia", region: "Asia" },
  { label: "Singapore", region: "Asia" },
  { label: "Seoul, South Korea", region: "Asia" },
  { label: "Dubai, UAE", region: "Africa & ME" },
  { label: "Marrakech, Morocco", region: "Africa & ME" },
  { label: "Cape Town, South Africa", region: "Africa & ME" },
  { label: "New York, USA", region: "Americas" },
  { label: "Mexico City, Mexico", region: "Americas" },
  { label: "Buenos Aires, Argentina", region: "Americas" },
  { label: "Rio de Janeiro, Brazil", region: "Americas" },
  { label: "Cusco, Peru", region: "Americas" },
  { label: "Queenstown, New Zealand", region: "Oceania" },
  { label: "Sydney, Australia", region: "Oceania" },
];
