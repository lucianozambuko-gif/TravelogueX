import { Link } from "react-router-dom";
import { ArrowRight, ChefHat, Store, UtensilsCrossed } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import FoodNav from "@/components/food/FoodNav";
import { FoodEmpty, FoodGrid, FoodGridLoading } from "@/components/food/FoodGrid";
import { SpotlightSlot, StampSlot, TakeoverSlot } from "@/components/ads/AdSlots";
import { Button } from "@/components/ui/button";
import { useCbtListings } from "@/hooks/useCbtListings";
import { usePageTitle } from "@/hooks/usePageTitle";
import { FOOD_CATEGORIES } from "@/lib/companyListings";
import { foodCountries, foodListings } from "@/lib/foodTourism";

const DOORS = [
  { to: "/restaurants", icon: UtensilsCrossed, title: "Restaurants and places to eat", group: "eat" as const },
  { to: "/food-experiences", icon: ChefHat, title: "Food experiences", group: "do" as const },
];

/** /food-tourism: the way in to everything about eating and drinking on a trip. */
const FoodTourismPage = () => {
  usePageTitle("Food tourism");
  const { listings, loading, error } = useCbtListings();
  const food = foodListings(listings);
  const countries = foodCountries(food).slice(0, 8);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <StampSlot section="food" />
      <PageBanner
        image="/images/streetfood.jpg"
        photoRight
        kicker="Food tourism"
        title="Taste the places you travel to"
        subtitle="Find local kitchens, markets, wineries and cooking classes, and talk to the people who run them."
      >
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark"><Link to="/restaurants">Find a place to eat</Link></Button>
          <Button asChild variant="outline" className="border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white">
            <Link to="/food-experiences">See food experiences</Link>
          </Button>
        </div>
      </PageBanner>
      <FoodNav />

      <main className="container flex-1 py-10 font-body">
        <div className="grid gap-5 md:grid-cols-2">
          {DOORS.map((d) => (
            <article key={d.to} className="rounded-2xl border border-border bg-card p-6">
              <d.icon className="h-7 w-7 text-accent" />
              <h2 className="mt-3 font-display text-xl font-bold text-foreground">
                <Link to={d.to} className="hover:text-accent hover:underline">{d.title}</Link>
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {FOOD_CATEGORIES.filter((c) => c.group === d.group).map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`${d.to}?type=${c.id}`}
                      className="inline-flex rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:border-accent hover:text-accent"
                    >
                      {c.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <SpotlightSlot section="food" />

        <section className="mt-12">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">On TravelogueX now</h2>
            {food.length > 6 && (
              <Link to="/restaurants" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
                See them all <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          {loading ? (
            <FoodGridLoading />
          ) : error ? (
            <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground" role="alert">
              We could not load the listings just now. Please refresh the page.
            </p>
          ) : food.length ? (
            <FoodGrid items={food.slice(0, 6)} />
          ) : (
            <FoodEmpty title="The first food listings are on their way">
              We only show real businesses that our team has checked, so this page fills up as they join.
            </FoodEmpty>
          )}
        </section>

        {countries.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-2xl font-bold">Food by country</h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {countries.map((c) => (
                <li key={c.name}>
                  <Link
                    to={`${foodListings(food, "eat").some((l) => foodCountries([l])[0]?.name === c.name) ? "/restaurants" : "/food-experiences"}?country=${encodeURIComponent(c.name)}`}
                    className="inline-flex rounded-full border border-border bg-card px-4 py-2 text-sm font-medium hover:border-accent hover:text-accent"
                  >
                    {c.name} ({c.count})
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <TakeoverSlot section="food" />

        <section className="mt-12 flex flex-col items-start justify-between gap-5 rounded-2xl bg-muted p-6 md:flex-row md:items-center md:p-10">
          <div className="max-w-2xl">
            <Store className="h-7 w-7 text-accent" />
            <h2 className="mt-2 font-display text-2xl font-bold">Do you run a food business?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Listing is free. Travellers find you here and send their questions straight to your dashboard.
            </p>
          </div>
          <Button asChild size="lg"><Link to="/food-partners">See how it works</Link></Button>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default FoodTourismPage;
