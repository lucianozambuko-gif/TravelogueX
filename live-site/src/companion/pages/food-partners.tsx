import { useState } from "react";
import { createFileRoute, Link } from "@/companion/router";
import {
  Check,
  Store,
  TrendingUp,
  MapPin,
  ChartNoAxesCombined,
  ShieldCheck,
  Users,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FoodShell, FoodHero, SectionTitle } from "@/companion/components/food/FoodShell";
import { PartnerEnquiry } from "@/companion/components/food/PartnerEnquiry";
import { photos, partnerPlans } from "@/companion/components/food/catalog";
export const Route = createFileRoute("/food-partners")({
  head: () => ({
    meta: [
      { title: "Food & Hospitality Partners — TravelogueX" },
      {
        name: "description",
        content:
          "Proposed food-business profiles, featured placements and sponsored campaigns for TravelogueX partners.",
      },
      { property: "og:title", content: "Food & Hospitality Partners — TravelogueX" },
      {
        property: "og:description",
        content: "A commercial home for restaurants, producers and culinary experiences.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  const [plan, setPlan] = useState<string | null>(null);
  return (
    <FoodShell>
      <FoodHero
        image={photos.vineyard}
        title="Food & Hospitality Partners"
        eyebrow="Your food story. A wider world."
        description="Put your restaurant, café, food business or culinary experience in front of people discovering their next destination."
      >
        <Button onClick={() => setPlan("Basic business listing")}>
          <Store />
          Register your food business
        </Button>
        <Button asChild variant="outline">
          <Link to="/visibility">Explore advertising options</Link>
        </Button>
      </FoodHero>
      <section className="food-container food-section">
        <SectionTitle
          title="A place for every kind of food business"
          description="A new commercial vertical alongside TravelogueX’s existing travel documentation platform — not a change to traveller Premium membership."
        />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Reach food-minded travellers",
              icon: Users,
              text: "Destination and category discovery connects a business to relevant traveller interests.",
            },
            {
              title: "Tell a richer story",
              icon: Store,
              text: "Present your menu, local ingredients, culinary activities and seasonal offers in one profile.",
            },
            {
              title: "Choose your visibility",
              icon: TrendingUp,
              text: "Start with a standard listing, then choose time-limited sponsored placements or campaigns.",
            },
            {
              title: "Understand the response",
              icon: ChartNoAxesCombined,
              text: "Proposed reports show impressions, profile visits, clicks and consented enquiries.",
            },
          ].map((x) => (
            <div key={x.title}>
              <x.icon className="mb-4 h-6 w-6 text-food" />
              <h3 className="text-xl">{x.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{x.text}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="border-y border-border bg-card/30">
        <div className="food-container food-section">
          <SectionTitle
            eyebrow="Proposed commercial options"
            title="Start small. Grow your visibility."
            description="Illustrative EUR pricing for evaluation, not current TravelogueX prices. Paid options are separate from traveller subscriptions. Tax, renewal terms and final prices must be agreed before launch."
          />
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {partnerPlans.map((p, i) => (
              <article
                key={p.name}
                className={`flex flex-col rounded-lg border bg-card p-6 ${i === 1 ? "border-primary/60" : "border-border"}`}
              >
                <p className="text-[10px] uppercase text-food">
                  {i === 1
                    ? "Recurring profile subscription"
                    : i === 3
                      ? "Fixed campaign package"
                      : i === 0
                        ? "Standard visibility"
                        : "Optional promotional placement"}
                </p>
                <h3 className="mt-3 text-2xl">{p.name}</h3>
                <p className="mt-4">
                  <strong className="font-serif text-3xl">
                    {p.price === 0 ? "Free" : `€${p.price}`}
                  </strong>
                  <span className="text-xs text-muted-foreground">
                    {p.price === 0 ? "" : p.period}
                  </span>
                </p>
                <p className="mt-4 text-sm text-muted-foreground">{p.description}</p>
                <ul className="my-5 space-y-3">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2 text-xs leading-relaxed">
                      <Check className="h-4 w-4 shrink-0 text-food" />
                      {f}
                    </li>
                  ))}
                </ul>
                <Button
                  onClick={() => setPlan(p.name)}
                  variant={i === 1 ? "default" : "outline"}
                  className="mt-auto"
                >
                  {i === 0 ? "Preview free listing" : "Preview this option"} <ArrowRight />
                </Button>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="food-container food-section">
        <SectionTitle title="From a local business to a destination campaign" />
        <div className="grid gap-8 md:grid-cols-3">
          {[
            {
              n: "01",
              title: "Create your business profile",
              text: "Choose the commercial-partner role, add your location and food categories, and confirm you represent the business.",
            },
            {
              n: "02",
              title: "Choose a visibility option",
              text: "Select a profile subscription, sponsored icon, featured experience or destination campaign. Confirm dates and deliverables.",
            },
            {
              n: "03",
              title: "Review, launch, learn",
              text: "Moderate the profile and claims, label paid placements, publish on agreed dates and review performance without promising bookings.",
            },
          ].map((x) => (
            <div key={x.n} className="border-t border-primary/40 pt-5">
              <p className="font-serif text-3xl text-primary">{x.n}</p>
              <h3 className="mt-3 text-xl">{x.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{x.text}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="border-y border-border bg-secondary/30">
        <div className="food-container food-section grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl">Revenue without compromising trust</h2>
            <ul className="mt-5 space-y-4 text-sm text-muted-foreground">
              {[
                "Annual restaurant and producer profiles provide recurring income.",
                "Monthly featured placements and culinary promotions offer flexible visibility.",
                "Sponsored destination campaigns support seasonal food stories and festivals.",
                "Affiliate referrals are optional, disclosed and subject to a verified partner agreement. No commissions are assumed.",
                "Sponsored placements never imply editorial endorsement or alter member ratings.",
              ].map((t) => (
                <li key={t} className="flex gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-food" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl">Travellers and partners have different needs</h2>
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              Proposed traveller registration would enable saved food discoveries and optional
              destination updates. Commercial partners would manage listings, campaigns and
              reporting. The existing traveller Premium product remains separate, and no premium
              listing guarantees enquiries or revenue.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Community providers should have accessible onboarding, consent over descriptions and
              photographs, and transparent fees. No sensitive cultural knowledge should be published
              without permission.
            </p>
            <Button
              className="mt-6"
              onClick={() => setPlan("Destination-based food promotion")}
              variant="outline"
            >
              <MapPin />
              Preview a destination campaign
            </Button>
          </div>
        </div>
      </section>
      <section className="food-container food-section flex flex-wrap items-center justify-between gap-6">
        <div>
          <h2 className="text-3xl">Bring your business to the table</h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Restaurants, cafés, bakeries, wineries, producers and culinary experience providers.
          </p>
        </div>
        <Button onClick={() => setPlan("Basic business listing")}>
          Become a Food Partner <ArrowRight />
        </Button>
      </section>
      <PartnerEnquiry plan={plan} onClose={() => setPlan(null)} />
    </FoodShell>
  );
}
