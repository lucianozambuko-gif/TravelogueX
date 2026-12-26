import { createFileRoute, Link } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { FoodShell, FoodHero } from "@/companion/components/food/FoodShell";
import { FoodListing } from "@/companion/components/food/FoodListing";
import { photos } from "@/companion/components/food/catalog";
export const Route = createFileRoute("/restaurants")({
  validateSearch: (search: Record<string, unknown>): { category?: string; country?: string } => ({
    ...(typeof search["category"] === "string" ? { category: search["category"] } : {}),
    ...(typeof search["country"] === "string" ? { country: search["country"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Discover Restaurants & Food Places — TravelogueX" },
      {
        name: "description",
        content:
          "Explore the TravelogueX restaurant discovery prototype by destination, cuisine, category and price.",
      },
      { property: "og:title", content: "Restaurants & Food Places — TravelogueX" },
      { property: "og:description", content: "Local kitchens, cafés, markets and wine terraces." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return (
    <FoodShell>
      <FoodHero
        image={photos.restaurant}
        title="Discover Restaurants & Food Places"
        eyebrow="Local tables · Global discovery"
        description="Find the places that give a destination its flavour — from a morning coffee to a memorable evening meal."
      >
        <Button asChild variant="outline">
          <Link to="/food-partners">List your food business</Link>
        </Button>
      </FoodHero>
      <FoodListing
        key={`${search.category}-${search.country}`}
        kind="place"
        initialCategory={search.category ?? "All"}
        initialCountry={search.country ?? "All"}
      />
      <section className="border-t border-border bg-secondary/30">
        <div className="food-container food-section flex flex-wrap items-center justify-between gap-5">
          <div>
            <h2 className="text-2xl">Your next discovery could start at a local table</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Proposed free browsing for travellers; paid visibility for business partners is
              optional.
            </p>
          </div>
          <Button asChild>
            <Link to="/food-experiences">Explore culinary activities</Link>
          </Button>
        </div>
      </section>
    </FoodShell>
  );
}
