import { createFileRoute, Link } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { FoodShell, FoodHero } from "@/companion/components/food/FoodShell";
import { FoodListing } from "@/companion/components/food/FoodListing";
import { photos } from "@/companion/components/food/catalog";
export const Route = createFileRoute("/food-experiences")({
  validateSearch: (search: Record<string, unknown>): { category?: string; country?: string } => ({
    ...(typeof search["category"] === "string" ? { category: search["category"] } : {}),
    ...(typeof search["country"] === "string" ? { country: search["country"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Food Experiences & Culinary Activities — TravelogueX" },
      {
        name: "description",
        content:
          "Explore the proposed TravelogueX culinary activities: cooking, food walks, wine, farms and community-led food.",
      },
      { property: "og:title", content: "Food Experiences — TravelogueX" },
      {
        property: "og:description",
        content: "Cook, taste and explore the stories behind a destination.",
      },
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
        image={photos.cooking}
        title="Food Experiences"
        eyebrow="More than a meal"
        description="Cook something new. Follow a market trail. Discover the stories behind local ingredients. Food can be the reason for the journey."
      >
        <Button asChild>
          <Link to="/food-partners">Promote a culinary experience</Link>
        </Button>
      </FoodHero>
      <FoodListing
        key={`${search.category}-${search.country}`}
        kind="experience"
        initialCategory={search.category ?? "All"}
        initialCountry={search.country ?? "All"}
      />
      <section className="border-t border-border">
        <div className="food-container food-section">
          <h2 className="text-2xl">From discovery to a richer journey</h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            A future integration could let registered travellers collect food places alongside trip
            research. Existing TravelogueX documentation and Premium access remain unchanged;
            itinerary integration, provider enquiries and bookings would require a separate
            implementation.
          </p>
          <Button asChild className="mt-5" variant="outline">
            <Link to="/food-tourism">Back to Food Tourism</Link>
          </Button>
        </div>
      </section>
    </FoodShell>
  );
}
