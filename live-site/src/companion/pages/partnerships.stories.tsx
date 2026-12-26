import { createFileRoute } from "@/companion/router";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { DestinationCards } from "@/companion/components/partnerships/destination-cards";
export const Route = createFileRoute("/partnerships/stories")({
  head: () =>
    pageHead(
      "Stories & knowledge",
      "Explore community tourism inspiration and learn the principles of responsible, community-led tourism.",
    ),
  component: Stories,
});
function Stories() {
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">PLACES, PEOPLE & POSSIBILITIES</div>
        <h1 className="page-title">Stories & knowledge</h1>
        <p>
          Travel inspiration with community ownership at its heart. Illustrative destination
          inspiration — not profiles or claims about registered enterprises.
        </p>
      </div>
      <DestinationCards />
      <div className="prose-content">
        <h2>What makes tourism community-based?</h2>
        <p>
          Community-based tourism puts local communities in control of tourism enterprises and their
          benefits. Ownership, participation in decision-making and fair distribution of income
          matter more than a label.
        </p>
        <h2>Partnership, not dependency</h2>
        <p>
          Commercial cooperation can expand market access and share skills without transferring
          control away from communities. Good partnerships document responsibilities, financial
          arrangements and each party’s right to leave.
        </p>
        <h2>Discover with care</h2>
        <p>
          Seek locally owned enterprises, respect cultural boundaries and ask how communities
          participate in decisions. Following an initiative is engagement, not evidence of financial
          impact.
        </p>
      </div>
    </main>
  );
}
