import { Compass, Utensils, CookingPot, Store, PanelRight } from "lucide-react";
import { SectionNav } from "@/companion/components/SectionNav";

export const foodLinks = [
  { to: "/food-tourism", label: "Food Tourism", icon: Compass },
  { to: "/restaurants", label: "Restaurants & Food Places", icon: Utensils },
  { to: "/food-experiences", label: "Food Experiences", icon: CookingPot },
  { to: "/food-partners", label: "Food & Hospitality Partners", icon: Store },
  { to: "/visibility", label: "Partner Visibility", icon: PanelRight },
] as const;

export function FoodNav() {
  return <SectionNav label="Food tourism" links={foodLinks} />;
}
