import { Link } from "@tanstack/react-router";
import { Compass, Utensils, CookingPot, Store, PanelRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const foodLinks = [
  { to: "/food-tourism", label: "Food Tourism", icon: Compass },
  { to: "/restaurants", label: "Restaurants & Food Places", icon: Utensils },
  { to: "/food-experiences", label: "Food Experiences", icon: CookingPot },
  { to: "/food-partners", label: "Food & Hospitality Partners", icon: Store },
  { to: "/visibility", label: "Partner Visibility", icon: PanelRight },
] as const;

export function FoodNav() {
  return (
    <nav aria-label="Food tourism" className="border-b border-border bg-card">
      <div className="food-container flex items-center gap-1 overflow-x-auto py-2">
        {foodLinks.map(({ to, label, icon: Icon }) => (
          <Button key={to} variant="ghost" size="sm" asChild className="shrink-0">
            <Link to={to} activeProps={{ className: "bg-primary/10 text-primary" }}>
              <Icon />
              {label}
            </Link>
          </Button>
        ))}
      </div>
    </nav>
  );
}
