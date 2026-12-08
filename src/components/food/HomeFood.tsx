import { Link } from "@tanstack/react-router";
import { ArrowRight, Utensils, CookingPot, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { photos } from "./catalog";
export function HomeFood() {
  return (
    <section className="border-y border-border bg-card/40">
      <div className="food-container food-section">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Proposed new section
            </p>
            <h2 className="mt-3 text-3xl font-bold">Discover destinations through food</h2>
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
              Local kitchens, memorable markets and culinary experiences — a new way to discover
              your next journey.
            </p>
          </div>
          <Button asChild>
            <Link to="/food-tourism">
              Explore Food Tourism <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-7 grid gap-5 md:grid-cols-3">
          {[
            {
              title: "Restaurants & food places",
              to: "/restaurants",
              image: photos.restaurant,
              icon: Utensils,
            },
            {
              title: "Culinary experiences",
              to: "/food-experiences",
              image: photos.cooking,
              icon: CookingPot,
            },
            {
              title: "Food & hospitality partners",
              to: "/food-partners",
              image: photos.vineyard,
              icon: Store,
            },
          ].map((x) => (
            <Link
              key={x.to}
              to={x.to}
              className="food-item relative isolate flex aspect-[3/2] items-end overflow-hidden rounded-lg"
            >
              <img
                src={x.image}
                alt={x.title}
                loading="lazy"
                className="food-photo absolute inset-0 -z-20 h-full w-full object-cover"
              />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-overlay/95 to-transparent" />
              <span className="flex w-full items-center gap-2 p-5 font-serif text-xl">
                <x.icon className="h-5 w-5 text-primary" />
                {x.title}
                <ArrowRight className="ml-auto h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
