import { useEffect, useRef } from "react";
import { createFileRoute, Link, useLocation } from "@/companion/router";
import { Button } from "@/components/ui/button";
import { Check, Globe2, HeartHandshake } from "lucide-react";
import { pageHead } from "@/companion/lib/partnerships/platform";
import {
  freeForCbt,
  mainRevenueChannels,
  ownerMoneyPolicy,
  secondaryRevenueChannels,
} from "@/companion/lib/partnerships/revenue";
import { CommercialEnquiryForm } from "@/companion/components/partnerships/commercial-enquiries";

/** Joining is free for everyone. TravelogueX plans live on /subscription, so there is one plan system. */
const memberships = [
  {
    type: "cbt",
    name: "CBT enterprise",
    audience: "Community-based tourism enterprises",
    features: [
      "Free, always",
      "Your page in the CBT directory",
      "Partnership exchange and fair agreements",
      "GCBTAS certification application",
      "Learning, community and events",
    ],
  },
  {
    type: "company",
    name: "Tourism company",
    audience: "Private tourism companies",
    features: [
      "Free to join and be listed",
      "Find community-led suppliers",
      "Publish offers and record agreements",
      "Certification for private tourism companies",
      "Paid visibility only if you ask for it",
    ],
  },
  {
    type: "individual",
    name: "Individual",
    audience: "Travellers, researchers and professionals",
    features: [
      "Free",
      "Save and follow enterprises",
      "Community, learning and events",
      "Your own digital passport",
    ],
  },
] as const;

export const Route = createFileRoute("/partnerships/membership")({
  head: () =>
    pageHead(
      "Membership & company options",
      "Free for CBT enterprises, always. Joining is free for everyone. Private tourism companies can ask for a premium listing, featured placement or sponsorship.",
    ),
  component: Membership,
});

function Membership() {
  const enquiryFold = useRef<HTMLDetailsElement>(null);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#commercial-enquiry" && enquiryFold.current) {
      enquiryFold.current.open = true;
      document.getElementById("commercial-enquiry")?.scrollIntoView();
    }
  }, [hash]);
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">A GLOBAL PLACE FOR EVERYONE</div>
        <h1 className="page-title">Start with a connection.</h1>
        <p>
          Membership is open worldwide and free to join. CBT enterprises never pay for anything here.
          Private tourism companies can ask for extra visibility.
        </p>
      </div>
      <div className="notice-panel">
        <Globe2 />
        <p>
          Your TravelogueX account is your sign-in here. TravelogueX plans (for messaging, listings
          and business tools) are separate: see <Link to="/subscription" className="text-primary">Plans and prices</Link>.
        </p>
      </div>
      <div className="notice-panel">
        <HeartHandshake />
        <div>
          <p>
            <strong>Who pays — and who never does</strong>
          </p>
          <ul className="policy-list">
            {ownerMoneyPolicy.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </div>
      <div className="member-grid swipe-row">
        {memberships.map((membership) => (
          <article className="member-card" key={membership.type}>
            <h3>{membership.name}</h3>
            <span className="pill">{membership.audience}</span>
            <div className="pricing-value">Free</div>
            <ul>
              {membership.features.map((feature) => (
                <li key={feature}>
                  <Check />
                  {feature}
                </li>
              ))}
            </ul>
            <Button asChild>
              <Link to="/partnerships/join" search={{ type: membership.type }}>
                Join for free
              </Link>
            </Button>
          </article>
        ))}
      </div>
      <section className="mt-10">
        <div className="eyebrow">SUSTAINING THE NETWORK</div>
        <h2>How TravelogueX Partnerships is funded</h2>
        <p className="section-subtitle form-intro">
          Private tourism companies fund the platform by asking for extra visibility. CBT enterprises
          never pay, and fees go to the platform operator, never as donations to CBT projects.
        </p>
        <div className="member-grid swipe-row">
          {mainRevenueChannels.map((channel) => (
            <article className="member-card" key={channel.kind}>
              <h3>{channel.name}</h3>
              <p className="privacy-note">Paid by: {channel.payers}</p>
              <p>{channel.description}</p>
              <details className="mechanism-fold mt-4">
                <summary>Terms</summary>
                <p className="text-muted-foreground">{channel.terms}</p>
              </details>
            </article>
          ))}
        </div>
        <details className="mechanism-fold mt-6">
          <summary>
            <strong>What CBT enterprises get free</strong>
          </summary>
          <ul className="policy-list">
            {freeForCbt.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="privacy-note">
            This is how TravelogueX Partnerships supports CBT: through the website itself. The owner
            does not give, collect or pass on money for CBT projects.
          </p>
        </details>
        <details className="mechanism-fold mt-3" ref={enquiryFold}>
          <summary>
            <strong>
              Private companies — ask about a premium listing, featured placement or
              sponsorship
            </strong>
          </summary>
          <CommercialEnquiryForm />
        </details>
        {secondaryRevenueChannels.map((channel) => (
          <p className="privacy-note mt-4" key={channel.kind}>
            Secondary, on request only: {channel.name.toLowerCase()} —{" "}
            {channel.description.charAt(0).toLowerCase() + channel.description.slice(1)}
          </p>
        ))}
      </section>
      <div className="prose-content">
        <details className="mechanism-fold legal-fold mt-6">
          <summary>
            <strong>For organisations worldwide</strong>
          </summary>
          <p>
            CBT enterprises and tourism companies can complete tailored registrations, publish in
            their dedicated directories and use the partnership exchange. CBT enterprises are never
            asked to pay; company registration and listing are free too.
          </p>
        </details>
        <details className="mechanism-fold legal-fold mt-3">
          <summary>
            <strong>Transparent by design</strong>
          </summary>
          <p>
            Payment cannot buy verification, certification or partnership impact recognition. Every
            paid placement is labelled, and its price is agreed with you before anything is charged.
          </p>
          <p>
            <Link to="/partnerships/terms" className="text-primary">
              Read the membership and platform terms
            </Link>{" "}
            for cancellation, content and partnership rules.
          </p>
        </details>
      </div>
    </main>
  );
}
