import { createFileRoute, Link } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { FoodShell, SectionTitle } from "@/companion/components/food/FoodShell";
import { PartnerPanel, commercialSectors } from "@/companion/components/food/PartnerPanel";
import { photos } from "@/companion/components/food/catalog";
export const Route = createFileRoute("/visibility")({
  head: () => ({
    meta: [
      { title: "Partner Visibility & Commercial Icons — TravelogueX" },
      {
        name: "description",
        content:
          "Two interactive TravelogueX commercial icon-panel alternatives with transparent proposed advertising models.",
      },
      { property: "og:title", content: "Partner Visibility — TravelogueX" },
      {
        property: "og:description",
        content: "Compact destination-matched commercial discovery for tourism businesses.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});
function Page() {
  return (
    <FoodShell panel={false}>
      <section className="food-container food-section">
        <p className="mb-2 text-xs uppercase text-primary">Platform-wide commercial concept</p>
        <h1 className="mb-5 text-3xl font-bold">Partner Visibility</h1>
        <SectionTitle
          title="Small icons. Relevant discoveries."
          description="A compact partner-discovery panel alongside TravelogueX content. Destination-relevant tourism services appear without replacing the existing navigation or interrupting a journey."
        />
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_300px]">
          <div>
            <div className="relative isolate overflow-hidden rounded-lg">
              <img
                src={photos.table}
                alt="Regional food discovery"
                className="aspect-[16/9] w-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-overlay/85 p-5">
                <p className="text-xs text-primary">Example content area</p>
                <h2 className="mt-2 text-2xl">Discover local experiences</h2>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/food-tourism">See it within Food Tourism</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/">See homepage integration</Link>
              </Button>
            </div>
          </div>
          <div>
            <PartnerPanel inline />
            <div className="mt-5 space-y-4 text-sm text-muted-foreground">
              <p>
                <strong className="text-foreground">A · Compact icon rail</strong>
                <br />A narrow right-edge panel with accessible category labels on hover or focus. A
                click opens a partner detail view.
              </p>
              <p>
                <strong className="text-foreground">B · Labelled partner ribbon</strong>
                <br />A wider vertical panel pairs category symbols with short names. The same
                detail view opens on selection.
              </p>
              <p>
                On smaller screens, the rail becomes a compact horizontal strip. It can be hidden
                and reopened. Sponsored icons carry an S marker and disclosure in their detail view.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="border-y border-border bg-card/30">
        <div className="food-container food-section">
          <SectionTitle
            title="More than a social icon panel"
            description="Commercial discovery across travel, hospitality and destinations. These are proposed category opportunities, not existing paid advertisers."
          />
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4 lg:grid-cols-7">
            {commercialSectors.map(([label, Icon]) => (
              <div key={label} className="border-t border-border pt-4">
                <Icon className="mb-3 h-6 w-6 text-food" />
                <p className="text-xs leading-relaxed">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="food-container food-section">
        <SectionTitle title="A practical commercial model" />
        <div className="grid gap-8 md:grid-cols-3">
          {[
            {
              title: "Category & destination slots",
              text: "A fixed monthly fee for one icon in an agreed country, city or travel category. Cap visible icons, rotate fairly and report impressions and clicks. Start with relevant partners, not an unrestricted logo wall.",
            },
            {
              title: "Premium partner bundles",
              text: "An annual business profile can be bundled with a defined period of icon visibility and an optional featured placement. Publish terms, dates and capacity before accepting payment.",
            },
            {
              title: "Sponsored campaigns & referrals",
              text: "Sell time-limited destination campaigns with agreed creative and reporting. Affiliate links need verified contracts and disclosure; do not assume commissions or promise bookings.",
            },
          ].map((x) => (
            <div key={x.title}>
              <h3 className="text-xl">{x.title}</h3>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{x.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 border-t border-border pt-8">
          <h3 className="text-xl">Pilot before scaling</h3>
          <p className="mt-3 max-w-4xl text-sm leading-relaxed text-muted-foreground">
            Start with one food destination and a limited number of vetted businesses. Measure
            visibility, relevant clicks, partner renewals and traveller feedback. An optional
            €29/month slot is a test hypothesis, not a live price. Avoid intrusive tracking, paid
            ranking disguised as organic results, and unsupported performance claims.
          </p>
          <Button className="mt-5" asChild>
            <Link to="/food-partners">Explore proposed partner plans</Link>
          </Button>
        </div>
      </section>
    </FoodShell>
  );
}
