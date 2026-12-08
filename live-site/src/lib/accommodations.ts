// Accommodation catalogue + Booking.com-aligned taxonomies.
// The full property-type list, amenity list, meal plans, deals, star ratings and
// popular destinations here are curated to mirror the filters Booking.com exposes
// so every selection maps cleanly onto their affiliate search URL.

export type PropertyType =
  | "Hotel"
  | "Apartment"
  | "Resort"
  | "Villa"
  | "Cabin"
  | "Cottage"
  | "Glamping"
  | "Serviced apartment"
  | "Vacation home"
  | "Guesthouse"
  | "Hostel"
  | "Bed & Breakfast"
  | "Homestay"
  | "Riad"
  | "Motel"
  | "Farm stay"
  | "Boat"
  | "Ryokan"
  | "Country house"
  | "Lodge"
  | "Aparthotel"
  | "Chalet"
  | "Capsule hotel"
  | "Campsite"
  | "Unique stay";

export type Accommodation = {
  id: string;
  name: string;
  type: PropertyType;
  country: string;
  city: string;
  location: string;
  pricePerNight: number; // USD
  rating: number; // Booking-style 0–10 guest score
  stars: number; // 0–5 official star rating (0 = unrated)
  reviews: number;
  amenities: string[];
  mealPlan: MealPlan;
  freeCancellation: boolean;
  noPrepayment: boolean;
  sustainable: boolean;
  petFriendly: boolean;
  familyFriendly: boolean;
  distanceFromCenterKm: number;
  image: string;
  blurb: string;
};

export type MealPlan =
  | "Room only"
  | "Breakfast included"
  | "Half board"
  | "Full board"
  | "All-inclusive";

const img = (seed: string) =>
  `https://images.unsplash.com/${seed}?auto=format&fit=crop&w=1200&q=70`;

// ─── Full Booking.com property-type list ───────────────────────────────
// Mapped to Booking's `ht_id` filter codes for the affiliate `nflt` param.
export const PROPERTY_TYPES: PropertyType[] = [
  "Hotel",
  "Apartment",
  "Resort",
  "Villa",
  "Cabin",
  "Cottage",
  "Glamping",
  "Serviced apartment",
  "Vacation home",
  "Guesthouse",
  "Hostel",
  "Bed & Breakfast",
  "Homestay",
  "Riad",
  "Motel",
  "Farm stay",
  "Boat",
  "Ryokan",
  "Country house",
  "Lodge",
  "Aparthotel",
  "Chalet",
  "Capsule hotel",
  "Campsite",
  "Unique stay",
];

export const PROPERTY_TYPE_HT_ID: Partial<Record<PropertyType, number>> = {
  Hotel: 204,
  Apartment: 201,
  Resort: 206,
  Villa: 213,
  Cabin: 225,
  Cottage: 214,
  Glamping: 224,
  "Serviced apartment": 218,
  "Vacation home": 220,
  Guesthouse: 216,
  Hostel: 203,
  "Bed & Breakfast": 208,
  Homestay: 222,
  Motel: 205,
  "Farm stay": 210,
  Boat: 215,
  Ryokan: 226,
  "Country house": 212,
  Lodge: 207,
  Aparthotel: 229,
  Chalet: 219,
  "Capsule hotel": 227,
  Campsite: 223,
};

// ─── Amenities (Booking.com "hotelfacility" / "roomfacility" set) ─────
export const ALL_AMENITIES = [
  "Free WiFi",
  "Breakfast",
  "Pool",
  "Air conditioning",
  "Kitchen",
  "Free parking",
  "Beachfront",
  "Spa",
  "Bike rental",
  "Gym / fitness",
  "Restaurant",
  "Bar",
  "Room service",
  "24-hour front desk",
  "Airport shuttle",
  "EV charging",
  "Hot tub / Jacuzzi",
  "Sauna",
  "Family rooms",
  "Non-smoking rooms",
  "Pet friendly",
  "Wheelchair accessible",
  "Washing machine",
  "Terrace / Balcony",
  "Sea view",
  "Mountain view",
  "Ski-in / Ski-out",
  "Business centre",
  "Meeting facilities",
];

// ─── Meal plans (Booking `mealplan` filter) ────────────────────────────
export const MEAL_PLANS: MealPlan[] = [
  "Room only",
  "Breakfast included",
  "Half board",
  "Full board",
  "All-inclusive",
];

export const MEAL_PLAN_CODE: Record<MealPlan, string> = {
  "Room only": "1",
  "Breakfast included": "2",
  "Half board": "3",
  "Full board": "4",
  "All-inclusive": "5",
};

// ─── Deals ─────────────────────────────────────────────────────────────
export const DEAL_FILTERS = [
  "Free cancellation",
  "No prepayment",
  "Book without credit card",
  "Genius deals",
] as const;
export type DealFilter = (typeof DEAL_FILTERS)[number];

// ─── Curated popular destinations (Booking.com top demand cities) ─────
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

// ─── Mock catalogue ────────────────────────────────────────────────────
const A = (o: Partial<Accommodation> & Pick<Accommodation, "id" | "name" | "type" | "country" | "city" | "location" | "pricePerNight" | "rating" | "reviews" | "amenities" | "image" | "blurb">): Accommodation => ({
  stars: 0,
  mealPlan: "Room only",
  freeCancellation: true,
  noPrepayment: false,
  sustainable: false,
  petFriendly: false,
  familyFriendly: true,
  distanceFromCenterKm: 2,
  ...o,
});

export const ACCOMMODATIONS: Accommodation[] = [
  A({
    id: "riad-marrakech",
    name: "Riad Zahra",
    type: "Riad",
    country: "MA",
    city: "Marrakech",
    location: "Medina, Marrakech, Morocco",
    pricePerNight: 92,
    rating: 9.1,
    stars: 4,
    reviews: 842,
    amenities: ["Free WiFi", "Breakfast", "Pool", "Air conditioning", "Terrace / Balcony"],
    mealPlan: "Breakfast included",
    sustainable: true,
    distanceFromCenterKm: 0.4,
    image: img("photo-1548013146-72479768bada"),
    blurb: "A restored 18th-century riad with a citrus courtyard, minutes from Jemaa el-Fna.",
  }),
  A({
    id: "kyoto-machiya",
    name: "Machiya Higashiyama",
    type: "Ryokan",
    country: "JP",
    city: "Kyoto",
    location: "Higashiyama, Kyoto, Japan",
    pricePerNight: 214,
    rating: 9.5,
    stars: 5,
    reviews: 318,
    amenities: ["Free WiFi", "Kitchen", "Non-smoking rooms", "Air conditioning"],
    mealPlan: "Half board",
    distanceFromCenterKm: 1.8,
    image: img("photo-1528360983277-13d401cdc186"),
    blurb: "Traditional wooden townhouse steps from Kiyomizu-dera and the Gion lantern lanes.",
  }),
  A({
    id: "sacred-valley-lodge",
    name: "Sacred Valley Eco Lodge",
    type: "Lodge",
    country: "PE",
    city: "Cusco",
    location: "Urubamba, Sacred Valley, Peru",
    pricePerNight: 168,
    rating: 8.9,
    stars: 4,
    reviews: 512,
    amenities: ["Free WiFi", "Breakfast", "Free parking", "Mountain view", "Restaurant"],
    mealPlan: "Breakfast included",
    sustainable: true,
    distanceFromCenterKm: 22,
    image: img("photo-1526392060635-9d6019884377"),
    blurb: "Adobe casitas among Andean terraces, with guided hikes to Moray and Maras.",
  }),
  A({
    id: "santorini-cave-suite",
    name: "Oia Cave Suites",
    type: "Hotel",
    country: "GR",
    city: "Santorini",
    location: "Oia, Santorini, Greece",
    pricePerNight: 340,
    rating: 9.3,
    stars: 5,
    reviews: 611,
    amenities: ["Free WiFi", "Breakfast", "Pool", "Sea view", "Spa", "Bar"],
    mealPlan: "Breakfast included",
    freeCancellation: true,
    distanceFromCenterKm: 0.2,
    image: img("photo-1613395877344-13d4a8e0d49e"),
    blurb: "Cliffside cave suites carved into Oia's whitewashed lanes, sunset caldera views.",
  }),
  A({
    id: "reykjavik-loft",
    name: "Aurora Loft Reykjavík",
    type: "Apartment",
    country: "IS",
    city: "Reykjavík",
    location: "Downtown, Reykjavík, Iceland",
    pricePerNight: 189,
    rating: 9.0,
    stars: 4,
    reviews: 452,
    amenities: ["Free WiFi", "Kitchen", "Washing machine", "EV charging", "Non-smoking rooms"],
    distanceFromCenterKm: 0.3,
    image: img("photo-1508009603885-50cf7c579365"),
    blurb: "A design-forward downtown loft with skylight views of the Northern Lights in season.",
  }),
  A({
    id: "bali-ubud-villa",
    name: "Ubud Rice Terrace Villa",
    type: "Villa",
    country: "ID",
    city: "Ubud",
    location: "Tegallalang, Ubud, Bali",
    pricePerNight: 148,
    rating: 9.4,
    stars: 5,
    reviews: 782,
    amenities: ["Free WiFi", "Pool", "Breakfast", "Terrace / Balcony", "Air conditioning", "Spa"],
    mealPlan: "Breakfast included",
    familyFriendly: true,
    distanceFromCenterKm: 6,
    image: img("photo-1537996194471-e657df975ab4"),
    blurb: "Private infinity pool overlooking the Tegallalang rice terraces, yoga deck at dawn.",
  }),
  A({
    id: "paris-marais",
    name: "Le Marais Boutique",
    type: "Hotel",
    country: "FR",
    city: "Paris",
    location: "Le Marais, Paris, France",
    pricePerNight: 265,
    rating: 8.8,
    stars: 4,
    reviews: 1290,
    amenities: ["Free WiFi", "Breakfast", "Air conditioning", "Bar", "24-hour front desk"],
    mealPlan: "Breakfast included",
    distanceFromCenterKm: 1.1,
    image: img("photo-1502602898657-3e91760cbb34"),
    blurb: "A boutique hôtel particulier tucked between the Place des Vosges and Rue de Rivoli.",
  }),
  A({
    id: "queenstown-cabin",
    name: "Remarkables Alpine Cabin",
    type: "Cabin",
    country: "NZ",
    city: "Queenstown",
    location: "Frankton, Queenstown, New Zealand",
    pricePerNight: 205,
    rating: 9.2,
    stars: 4,
    reviews: 264,
    amenities: ["Free WiFi", "Kitchen", "Free parking", "Mountain view", "Hot tub / Jacuzzi", "Ski-in / Ski-out"],
    petFriendly: true,
    distanceFromCenterKm: 8,
    image: img("photo-1449158743715-0a90ebb6d2d8"),
    blurb: "Cedar-clad cabin with an alpine hot tub facing the Remarkables ridgeline.",
  }),
  A({
    id: "istanbul-bosphorus",
    name: "Bosphorus Corner Rooms",
    type: "Bed & Breakfast",
    country: "TR",
    city: "Istanbul",
    location: "Beyoğlu, Istanbul, Türkiye",
    pricePerNight: 88,
    rating: 8.6,
    stars: 3,
    reviews: 976,
    amenities: ["Free WiFi", "Breakfast", "Sea view", "Terrace / Balcony", "Air conditioning"],
    mealPlan: "Breakfast included",
    noPrepayment: true,
    distanceFromCenterKm: 1.4,
    image: img("photo-1524231757912-21f4fe3a7200"),
    blurb: "Corner rooms above a Galata rooftop café, ferries drifting across the strait at dusk.",
  }),
  A({
    id: "banff-lodge",
    name: "Bow Valley Lodge",
    type: "Lodge",
    country: "CA",
    city: "Banff",
    location: "Bow Valley, Banff, Canada",
    pricePerNight: 232,
    rating: 9.0,
    stars: 4,
    reviews: 401,
    amenities: ["Free WiFi", "Free parking", "Mountain view", "Hot tub / Jacuzzi", "Restaurant", "EV charging"],
    mealPlan: "Half board",
    sustainable: true,
    distanceFromCenterKm: 4,
    image: img("photo-1464822759023-fed622ff2c3b"),
    blurb: "Timber lodge on the Bow River trail, moose-spotting boardwalk, wood-fired sauna.",
  }),
  A({
    id: "brooklyn-loft",
    name: "Williamsburg Warehouse Loft",
    type: "Apartment",
    country: "US",
    city: "New York",
    location: "Williamsburg, Brooklyn, USA",
    pricePerNight: 198,
    rating: 8.7,
    stars: 4,
    reviews: 543,
    amenities: ["Free WiFi", "Kitchen", "Air conditioning", "Washing machine", "Gym / fitness"],
    distanceFromCenterKm: 5,
    image: img("photo-1493809842364-78817add7ffb"),
    blurb: "Industrial loft with a rooftop skyline view, one L train stop from Manhattan.",
  }),
  A({
    id: "petra-camp",
    name: "Bedouin Stars Camp",
    type: "Glamping",
    country: "JO",
    city: "Wadi Rum",
    location: "Wadi Rum Protected Area, Jordan",
    pricePerNight: 96,
    rating: 9.4,
    stars: 3,
    reviews: 349,
    amenities: ["Breakfast", "Restaurant", "Mountain view"],
    mealPlan: "Half board",
    sustainable: true,
    distanceFromCenterKm: 35,
    image: img("photo-1451337516015-6b6e9a44a8a3"),
    blurb: "Glass-domed desert tents under Wadi Rum's Milky Way, Bedouin hosts and jeep tours.",
  }),
  A({
    id: "lisbon-guesthouse",
    name: "Alfama Tile House",
    type: "Guesthouse",
    country: "PT",
    city: "Lisbon",
    location: "Alfama, Lisbon, Portugal",
    pricePerNight: 118,
    rating: 9.1,
    stars: 3,
    reviews: 688,
    amenities: ["Free WiFi", "Breakfast", "Air conditioning", "Terrace / Balcony"],
    mealPlan: "Breakfast included",
    distanceFromCenterKm: 0.6,
    image: img("photo-1555881400-74d7acaacd8b"),
    blurb: "Azulejo-tiled 18th-century townhouse, walking distance to Fado houses and miradouros.",
  }),
  A({
    id: "cape-town-villa",
    name: "Camps Bay Ocean Villa",
    type: "Villa",
    country: "ZA",
    city: "Cape Town",
    location: "Camps Bay, Cape Town, South Africa",
    pricePerNight: 289,
    rating: 9.2,
    stars: 5,
    reviews: 312,
    amenities: ["Free WiFi", "Pool", "Beachfront", "Sea view", "Kitchen", "Free parking"],
    familyFriendly: true,
    distanceFromCenterKm: 7,
    image: img("photo-1519046904884-53103b34b206"),
    blurb: "White-stone villa facing Table Mountain's Twelve Apostles, private pool over Camps Bay.",
  }),
  A({
    id: "amalfi-cottage",
    name: "Positano Cliff Cottage",
    type: "Cottage",
    country: "IT",
    city: "Positano",
    location: "Amalfi Coast, Positano, Italy",
    pricePerNight: 310,
    rating: 9.3,
    stars: 4,
    reviews: 421,
    amenities: ["Free WiFi", "Sea view", "Terrace / Balcony", "Kitchen", "Air conditioning"],
    mealPlan: "Breakfast included",
    distanceFromCenterKm: 0.5,
    image: img("photo-1533105079780-92b9be482077"),
    blurb: "Whitewashed cottage stepped into the cliff above Marina Grande, private lemon terrace.",
  }),
  A({
    id: "tokyo-capsule",
    name: "Shinjuku Capsule Pods",
    type: "Capsule hotel",
    country: "JP",
    city: "Tokyo",
    location: "Shinjuku, Tokyo, Japan",
    pricePerNight: 58,
    rating: 8.5,
    stars: 3,
    reviews: 1854,
    amenities: ["Free WiFi", "Air conditioning", "24-hour front desk", "Non-smoking rooms"],
    noPrepayment: true,
    distanceFromCenterKm: 0.3,
    image: img("photo-1554357395-dbdc356d3e37"),
    blurb: "Contemporary capsule pods 3 minutes from Shinjuku Station, minimalist and quiet.",
  }),
  A({
    id: "sydney-harbour",
    name: "Circular Quay Aparthotel",
    type: "Aparthotel",
    country: "AU",
    city: "Sydney",
    location: "Circular Quay, Sydney, Australia",
    pricePerNight: 244,
    rating: 8.9,
    stars: 4,
    reviews: 903,
    amenities: ["Free WiFi", "Kitchen", "Sea view", "Gym / fitness", "Air conditioning"],
    distanceFromCenterKm: 0.4,
    image: img("photo-1506973035872-a4ec16b8e8d9"),
    blurb: "Serviced apartment overlooking the Opera House, Botanic Gardens two minutes away.",
  }),
  A({
    id: "chamonix-chalet",
    name: "Mont Blanc Ski Chalet",
    type: "Chalet",
    country: "FR",
    city: "Chamonix",
    location: "Chamonix-Mont-Blanc, France",
    pricePerNight: 276,
    rating: 9.4,
    stars: 4,
    reviews: 218,
    amenities: ["Free WiFi", "Kitchen", "Free parking", "Mountain view", "Ski-in / Ski-out", "Sauna"],
    mealPlan: "Half board",
    familyFriendly: true,
    distanceFromCenterKm: 3,
    image: img("photo-1508009603885-50cf7c579365"),
    blurb: "Handcrafted alpine chalet with a wood-fired sauna and terrace facing the Aiguille du Midi.",
  }),
];
