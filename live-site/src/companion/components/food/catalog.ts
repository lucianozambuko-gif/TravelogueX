import table from "@/companion/assets/food/table.jpg.asset.json";
import restaurant from "@/companion/assets/food/restaurant.jpg.asset.json";
import cooking from "@/companion/assets/food/cooking.jpg.asset.json";
import market from "@/companion/assets/food/market.jpg.asset.json";
import vineyard from "@/companion/assets/food/vineyard.jpg.asset.json";
import community from "@/companion/assets/food/community.jpg.asset.json";
export const photos = {
  table: table.url,
  restaurant: restaurant.url,
  cooking: cooking.url,
  market: market.url,
  vineyard: vineyard.url,
  community: community.url,
};
export type FoodItem = {
  id: string;
  name: string;
  city: string;
  country: string;
  category: string;
  cuisine: string;
  price: string;
  image: string;
  description: string;
  kind: "place" | "experience";
  duration?: string;
  sponsored?: boolean;
  premium?: boolean;
  tags: string[];
};
export const restaurantCategories = [
  "Restaurants",
  "Italian restaurants",
  "Local & traditional",
  "Fine dining",
  "Cafés & coffee",
  "Street food",
  "Bakeries & pastry",
  "Pizzerias",
  "Seafood",
  "Ethnic restaurants",
  "Farm-to-table",
  "Food markets",
  "Wineries & food venues",
  "Local food producers",
];
export const experienceCategories = [
  "Cooking classes",
  "Traditional cooking",
  "Food tours",
  "Street food tours",
  "Wine tasting",
  "Food & culture",
  "Farm visits",
  "Food production",
  "Indigenous food",
  "Community-based food",
  "Food festivals",
  "Gastronomic events",
  "Local markets",
  "Cheese & olive oil",
];
export const items: FoodItem[] = [
  {
    id: "olive",
    name: "The Olive Courtyard",
    city: "Palermo",
    country: "Italy",
    category: "Italian restaurants",
    cuisine: "Italian",
    price: "€€",
    image: photos.table,
    description: "Seasonal Sicilian cooking, handmade pasta and a courtyard made for long lunches.",
    kind: "place",
    sponsored: true,
    tags: ["Terrace", "Vegetarian options", "Local produce"],
  },
  {
    id: "verde",
    name: "Verde Neighbourhood Kitchen",
    city: "Lisbon",
    country: "Portugal",
    category: "Farm-to-table",
    cuisine: "Portuguese",
    price: "€€",
    image: photos.restaurant,
    description: "A relaxed neighbourhood kitchen celebrating the farms and flavours of Portugal.",
    kind: "place",
    premium: true,
    tags: ["Seasonal menu", "Vegetarian options", "Indoor dining"],
  },
  {
    id: "penang",
    name: "Spice Lane Food Market",
    city: "George Town",
    country: "Malaysia",
    category: "Food markets",
    cuisine: "Malaysian",
    price: "€",
    image: photos.market,
    description: "Discover fragrant noodles, colourful stalls and the everyday flavours of Penang.",
    kind: "place",
    tags: ["Street food", "Market", "Local cuisine"],
  },
  {
    id: "douro",
    name: "Riverbend Wine Terrace",
    city: "Pinhão",
    country: "Portugal",
    category: "Wineries & food venues",
    cuisine: "Portuguese",
    price: "€€€",
    image: photos.vineyard,
    description:
      "Regional small plates, artisanal cheese and a vineyard terrace overlooking the valley.",
    kind: "place",
    sponsored: true,
    tags: ["Wine", "Terrace", "Regional produce"],
  },
  {
    id: "maize",
    name: "Maize & Garden Kitchen",
    city: "Oaxaca",
    country: "Mexico",
    category: "Local & traditional",
    cuisine: "Mexican",
    price: "€",
    image: photos.community,
    description:
      "A garden table centred on maize, seasonal vegetables and traditional home cooking.",
    kind: "place",
    tags: ["Community-led concept", "Local produce", "Traditional cuisine"],
  },
  {
    id: "cafe",
    name: "Arched Window Café",
    city: "Lisbon",
    country: "Portugal",
    category: "Cafés & coffee",
    cuisine: "Portuguese",
    price: "€",
    image: photos.restaurant,
    description: "Specialty coffee, fresh pastries and a quiet corner of the neighbourhood.",
    kind: "place",
    tags: ["Coffee", "Pastry", "Breakfast"],
  },
  {
    id: "pasta",
    name: "Pasta from scratch in Tuscany",
    city: "Florence",
    country: "Italy",
    category: "Cooking classes",
    cuisine: "Italian",
    price: "€€",
    image: photos.cooking,
    description:
      "Roll fresh pasta, prepare a seasonal filling and share the meal around the kitchen table.",
    kind: "experience",
    duration: "3 hours",
    sponsored: true,
    tags: ["Small group", "Hands-on", "Vegetarian options"],
  },
  {
    id: "walk",
    name: "Penang street-food walk",
    city: "George Town",
    country: "Malaysia",
    category: "Street food tours",
    cuisine: "Malaysian",
    price: "€",
    image: photos.market,
    description:
      "Explore market stalls and regional specialities through a guided neighbourhood walk.",
    kind: "experience",
    duration: "2.5 hours",
    tags: ["Walking", "Local markets", "Tastings"],
  },
  {
    id: "wine",
    name: "Douro wine & regional flavours",
    city: "Pinhão",
    country: "Portugal",
    category: "Wine tasting",
    cuisine: "Portuguese",
    price: "€€€",
    image: photos.vineyard,
    description:
      "A vineyard visit pairing regional wines with cheese, bread and stories of the landscape.",
    kind: "experience",
    duration: "3 hours",
    premium: true,
    tags: ["Adults only", "Wine", "Regional produce"],
  },
  {
    id: "community",
    name: "Maize, gardens & shared traditions",
    city: "Oaxaca",
    country: "Mexico",
    category: "Community-based food",
    cuisine: "Mexican",
    price: "€€",
    image: photos.community,
    description:
      "An illustrative community-led cooking visit connecting seasonal ingredients with local knowledge.",
    kind: "experience",
    duration: "Half day",
    tags: ["Community-led concept", "Traditional cooking", "Small group"],
  },
  {
    id: "farm",
    name: "From olive grove to table",
    city: "Palermo",
    country: "Italy",
    category: "Cheese & olive oil",
    cuisine: "Italian",
    price: "€€",
    image: photos.table,
    description:
      "Follow the journey from local growers to an olive-oil tasting and a seasonal lunch.",
    kind: "experience",
    duration: "Half day",
    tags: ["Farm visit", "Tastings", "Local produce"],
  },
  {
    id: "festival",
    name: "Harvest flavours weekend",
    city: "Lisbon",
    country: "Portugal",
    category: "Food festivals",
    cuisine: "Portuguese",
    price: "€",
    image: photos.market,
    description:
      "A proposed seasonal celebration of local producers, cooking workshops and neighbourhood food.",
    kind: "experience",
    duration: "Seasonal event",
    tags: ["Festival concept", "Local producers", "Family-friendly"],
  },
];
export type Filters = {
  query: string;
  country: string;
  city: string;
  category: string;
  cuisine: string;
  price: string;
  tag: string;
};
export const emptyFilters: Filters = {
  query: "",
  country: "All",
  city: "All",
  category: "All",
  cuisine: "All",
  price: "All",
  tag: "All",
};
export function filterItems(list: FoodItem[], f: Filters) {
  return list.filter(
    (i) =>
      `${i.name} ${i.city} ${i.country} ${i.description} ${i.tags.join(" ")}`
        .toLowerCase()
        .includes(f.query.toLowerCase()) &&
      (f.country === "All" || i.country === f.country) &&
      (f.city === "All" || i.city === f.city) &&
      (f.category === "All" || i.category === f.category) &&
      (f.cuisine === "All" || i.cuisine === f.cuisine) &&
      (f.price === "All" || i.price === f.price) &&
      (f.tag === "All" || i.tags.includes(f.tag)),
  );
}
export const partnerPlans = [
  {
    name: "Basic business listing",
    price: 0,
    period: "Free",
    description: "An accessible entry point for local businesses.",
    features: [
      "Business name, location and category",
      "Short description and one photograph",
      "Standard directory placement",
    ],
  },
  {
    name: "Premium business profile",
    price: 79,
    period: "/year",
    description: "A richer profile for businesses ready to be discovered.",
    features: [
      "Expanded photo gallery and menu links",
      "Business contact and enquiry options",
      "Seasonal offers and profile performance",
    ],
  },
  {
    name: "Featured placement",
    price: 29,
    period: "/month",
    description: "Time-limited, clearly labelled sponsored visibility.",
    features: [
      "One destination or category placement",
      "Sponsored label on every paid placement",
      "Monthly performance report",
    ],
  },
  {
    name: "Sponsored campaign",
    price: 249,
    period: "/campaign",
    description: "A coordinated promotion for a destination or food story.",
    features: [
      "Editorial-style campaign with disclosure",
      "Category icon and destination feature",
      "Defined dates, deliverables and reporting",
    ],
  },
  {
    name: "Featured food experience",
    price: 19,
    period: "/month",
    description: "Visibility for guides, communities and activity providers.",
    features: [
      "One featured culinary activity",
      "Destination and activity targeting",
      "Enquiry link and performance reporting",
    ],
  },
];
