import { createFileRoute, Link } from "@/companion/router";
import { Utensils, Wine, Leaf, CookingPot, Store, Calendar, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FoodShell, FoodHero, SectionTitle } from "@/companion/components/food/FoodShell";
import { FeaturedGrid } from "@/companion/components/food/FoodListing";
import { photos, items } from "@/companion/components/food/catalog";
export const Route = createFileRoute("/food-tourism")({
  head: () => ({
    meta: [
      { title: "Explore Food Tourism — TravelogueX" },
      {
        name: "description",
        content:
          "Discover the proposed TravelogueX food-tourism section: local cuisines, restaurants, markets and culinary journeys.",
      },
      { property: "og:title", content: "Explore Food Tourism — TravelogueX" },
      {
        property: "og:description",
        content: "Destinations through food, from community kitchens to wine country.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return (
    <FoodShell>
      <FoodHero
        image={photos.table}
        eyebrow="TravelogueX · Food Tourism"
        title="Explore Food Tourism"
        description="Discover a destination through its flavours. From neighbourhood kitchens to vineyard tables, food connects you to the places and people behind every journey."
      >
        <Button asChild>
          <Link to="/restaurants">
            <Utensils />
            Discover food places
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/food-experiences">
            <CookingPot />
            Explore experiences
          </Link>
        </Button>
      </FoodHero>
      <section className="food-container food-section">
        <SectionTitle
          eyebrow="A taste of somewhere new"
          title="Every flavour has a place"
          description="Food tourism goes beyond choosing a restaurant. Explore local traditions, meet producers, discover the landscapes behind ingredients and support the communities who share them."
        />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Local & traditional",
              icon: Utensils,
              to: "/restaurants",
              category: "Local & traditional",
            },
            {
              label: "Community food",
              icon: Leaf,
              to: "/food-experiences",
              category: "Community-based food",
            },
            {
              label: "Street food & markets",
              icon: Store,
              to: "/restaurants",
              category: "Food markets",
            },
            {
              label: "Cooking & workshops",
              icon: CookingPot,
              to: "/food-experiences",
              category: "Cooking classes",
            },
            {
              label: "Wine & regional tastes",
              icon: Wine,
              to: "/food-experiences",
              category: "Wine tasting",
            },
            {
              label: "Festivals & events",
              icon: Calendar,
              to: "/food-experiences",
              category: "Food festivals",
            },
          ].map((x) => (
            <Button
              asChild
              variant="outline"
              key={x.label}
              className="h-auto flex-col gap-3 whitespace-normal py-5 text-center"
            >
              <Link
                to={x.to as "/restaurants" | "/food-experiences"}
                search={{ category: x.category }}
              >
                <x.icon className="text-primary" />
                <span className="text-xs">{x.label}</span>
              </Link>
            </Button>
          ))}
        </div>
      </section>
      <section className="border-y border-border bg-card/30">
        <div className="food-container food-section">
          <SectionTitle
            eyebrow="Food destinations"
            title="Follow your appetite around the world"
            description="Illustrative destination stories — discover a food culture, then explore its places and experiences."
          />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                name: "Sicily, Italy",
                country: "Italy",
                caption: "Seasonal tables & island traditions",
                image: photos.table,
              },
              {
                name: "Penang, Malaysia",
                country: "Malaysia",
                caption: "Street food & market discoveries",
                image: photos.market,
              },
              {
                name: "Douro, Portugal",
                country: "Portugal",
                caption: "Vineyards & regional flavours",
                image: photos.vineyard,
              },
              {
                name: "Oaxaca, Mexico",
                country: "Mexico",
                caption: "Maize, gardens & community kitchens",
                image: photos.community,
              },
            ].map((d) => (
              <Link
                key={d.name}
                to="/food-experiences"
                search={{ country: d.country }}
                className="food-item overflow-hidden rounded-lg border border-border bg-card"
              >
                <img
                  src={d.image}
                  alt={d.name}
                  className="food-photo aspect-[4/3] w-full object-cover"
                />
                <div className="p-4">
                  <h3 className="text-xl">{d.name}</h3>
                  <p className="mt-2 text-xs text-muted-foreground">{d.caption}</p>
                  <span className="mt-4 flex items-center gap-2 text-xs text-primary">
                    Discover experiences <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="food-container food-section">
        <SectionTitle
          title="Food worth travelling for"
          eyebrow="Featured culinary experiences"
          description="Hands-on experiences and regional discoveries. Sponsored examples are clearly identified."
          link="/food-experiences"
        />
        <FeaturedGrid list={items.filter((i) => i.kind === "experience").slice(0, 3)} />
      </section>
      <section className="border-y border-border bg-secondary/30">
        <div className="food-container food-section">
          <SectionTitle
            title="Local knowledge. Shared traditions."
            eyebrow="Indigenous & community-based food"
            description="A proposed space for community-led experiences, with community consent, control over stories and imagery, transparent compensation and respect for food knowledge. Cultural identity is never assumed or used as an advertising label without agreement."
          />
          <div className="grid items-center gap-8 md:grid-cols-2">
            <img
              src={photos.community}
              alt="Seasonal ingredients on a garden table"
              className="aspect-[3/2] w-full rounded-lg object-cover"
            />
            <div>
              <h3 className="text-2xl">Discover food with the people who know it</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                Traditional preparation, farm visits, local products and shared meals can connect a
                journey to its destination. Providers decide what they share, how visitors
                participate and how their community benefits.
              </p>
              <Button className="mt-6" asChild variant="outline">
                <Link to="/food-experiences">
                  Explore community food experiences <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
      <section className="food-container food-section">
        <SectionTitle
          title="Bring your food story to TravelogueX"
          description="A proposed commercial home for restaurants, cafés, local producers, culinary guides and destination organisations."
          link="/food-partners"
        />
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/food-partners">Become a Food Partner</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/visibility">Explore partner visibility</Link>
          </Button>
        </div>
      </section>
    </FoodShell>
  );
}
