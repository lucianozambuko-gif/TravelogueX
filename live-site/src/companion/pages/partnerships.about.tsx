import { createFileRoute, Link } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { MechanismGuide } from "@/companion/components/partnerships/mechanisms";
export const Route = createFileRoute("/partnerships/about")({
  head: () =>
    pageHead(
      "About the network",
      "TravelogueX Partnerships facilitates CBT development, a stronger tourism sector and equitable partnerships between community enterprises and private tourism companies.",
    ),
  component: About,
});
function About() {
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">A DIFFERENT WAY TO CONNECT TOURISM</div>
        <h1 className="page-title">Common ground. Shared opportunity.</h1>
        <p>
          An independent international network contributing to community-based tourism development,
          helping improve the tourism sector and favouring equitable, just partnerships between CBT
          enterprises and private tourism companies.
        </p>
      </div>
      <div className="prose-content">
        <h2>Three communities. One ecosystem.</h2>
        <p>
          Community tourism enterprises bring experiences, products and local knowledge. Tourism
          companies bring commercial networks, expertise and opportunities. Individuals bring
          curiosity, engagement and a global audience.
        </p>
        <h2>Community ownership comes first</h2>
        <p>
          Partnerships must be voluntary, transparent and fair. There is no automatic exclusivity.
          Registration is not verification or certification. Direct GCBTAS certification for CBT
          enterprises and certification for private tourism companies (adjusted GCBTAS) require
          evidence review, and paid membership cannot purchase either outcome.
        </p>
        <h2>Discovery, not booking</h2>
        <p>
          TravelogueX Partnerships connects people and organisations. It does not offer
          accommodation, transport, flight or tour reservations. CBT enterprises never pay: the
          platform is funded by private tourism companies through subscriptions, premium listings,
          featured placements and sponsorships, plus optional individual memberships, and the owner
          does not collect or pass on donations for CBT projects. Support for CBT comes through free
          website features.
        </p>
        <h2>Partnership possibilities</h2>
        <p>
          The exchange supports needs and offers across these mechanisms. Each is explained and
          given an indicative GCBTAS fit score; publishers can also add up to 10 of their own,
          explained and self-scored against the same dimensions. Active agreements include bilateral
          terms, disputes and participant fairness scores with short reasons. GCBTAS-aligned
          certification is available through separate evidence-reviewed applications; real-world
          impact reporting still requires defined evidence criteria.
        </p>
      </div>
      <div className="mt-6">
        <MechanismGuide />
      </div>
      <Button asChild className="mt-8">
        <Link to="/partnerships/opportunities">Explore the partnership exchange</Link>
      </Button>
    </main>
  );
}
