import { useEffect, useRef } from "react";
import { createFileRoute, Link } from "@/companion/router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Check, Globe2, HeartHandshake } from "lucide-react";
import { pageHead } from "@/companion/lib/partnerships/platform";
import { defaultPlans } from "@/companion/lib/partnerships/ecosystem";
import { getPublicPlans } from "@/companion/lib/partnerships/ecosystem.functions";
import {
  freeForCbt,
  mainRevenueChannels,
  ownerMoneyPolicy,
  secondaryRevenueChannels,
} from "@/companion/lib/partnerships/revenue";
import { CommercialEnquiryForm } from "@/companion/components/partnerships/commercial-enquiries";

const options = queryOptions({ queryKey: ["public-plans"], queryFn: () => getPublicPlans() });

export const Route = createFileRoute("/partnerships/membership")({
  head: () =>
    pageHead(
      "Membership & company options",
      "Free for CBT enterprises, always. TravelogueX Partnerships is funded by private tourism companies through subscriptions, premium listings, featured placements and sponsorships, plus optional individual memberships.",
    ),
  loader: ({ context }) => context.queryClient.ensureQueryData(options),
  component: Membership,
});

function Membership() {
  const { data: overrides } = useSuspenseQuery(options);
  const enquiryFold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (window.location.hash === "#commercial-enquiry" && enquiryFold.current) {
      enquiryFold.current.open = true;
      document.getElementById("commercial-enquiry")?.scrollIntoView();
    }
  }, []);
  const plans = defaultPlans
    .map((plan) => ({ ...plan, ...overrides.find((override) => override.code === plan.code) }))
    .filter((plan) => plan.active);
  return (
    <main className="container section">
      <div className="page-intro">
        <div className="eyebrow">A GLOBAL PLACE FOR EVERYONE</div>
        <h1 className="page-title">Start with a connection.</h1>
        <p>
          Membership is open worldwide. CBT enterprises never pay — everything for them is free.
          TravelogueX Partnerships is funded by private tourism companies through subscriptions,
          premium listings, featured placements and sponsorships, plus optional individual
          memberships.
        </p>
      </div>
      <div className="notice-panel">
        <Globe2 />
        <p>
          All annual plans are shown in euros for an international audience. Paid checkout is not
          currently available, and no payment will be taken.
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
        {plans.map((plan) => (
          <article className="member-card" key={plan.code}>
            <h3>{plan.name}</h3>
            <span className="pill">
              {plan.audience === "cbt"
                ? "For CBT enterprises"
                : plan.audience === "company"
                  ? "For private tourism companies"
                  : "For individuals"}
            </span>
            <div className="pricing-value">
              €{(plan.price_cents / 100).toFixed(plan.price_cents % 100 ? 2 : 0)}
              <small> / year</small>
            </div>
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check />
                  {feature}
                </li>
              ))}
            </ul>
            {plan.price_cents === 0 ? (
              <Button asChild>
                <Link to="/partnerships/auth" search={{ mode: "register", type: plan.audience }}>
                  Join for free
                </Link>
              </Button>
            ) : (
              <Button disabled variant="outline">
                Checkout unavailable
              </Button>
            )}
          </article>
        ))}
      </div>
      <section className="mt-10">
        <div className="eyebrow">SUSTAINING THE NETWORK</div>
        <h2>How TravelogueX Partnerships is funded</h2>
        <p className="section-subtitle form-intro">
          Mostly private tourism companies fund the platform; a small part comes from optional
          individual memberships. None of these is paid by CBT enterprises, and fees go to the
          platform operator, never as donations to CBT projects.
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
              Private companies — ask about a subscription, premium listing, featured placement or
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
            asked to pay; company registration and listing are free too, with Company Partner as an
            optional paid extra.
          </p>
        </details>
        <details className="mechanism-fold legal-fold mt-3">
          <summary>
            <strong>Transparent by design</strong>
          </summary>
          <p>
            Membership fees cannot buy verification or partnership impact recognition. Network
            Supporter membership supports the platform only; it is not a donation to any CBT project
            and gives no ownership or control over followed initiatives. Annual prices are editable
            introductory plans until checkout becomes available.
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
