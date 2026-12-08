import { createFileRoute } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Box, Check, CreditCard, Star, Users } from "lucide-react";
import lake from "@/assets/lake.jpg";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { live } from "@/components/site/links";
import { SpotlightJourney, StampRail } from "@/components/ads/LiveAds";

export const Route = createFileRoute("/subscription")({
  head: () => ({
    meta: [
      { title: "Subscription & Priority Listing — TravelogueX (design preview)" },
      {
        name: "description",
        content:
          "Premium membership and Priority Listing on TravelogueX: fully independent, one-time annual payments, no auto-renewal.",
      },
      { property: "og:title", content: "Subscription & Priority Listing — TravelogueX" },
      {
        property: "og:description",
        content: "Subscribe for premium access and/or purchase priority slots to boost your trips.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SubscriptionPage,
});

type Tab = "sub" | "prio" | "both";
const B = ({ children }: { children: ReactNode }) => (
  <strong className="font-semibold text-foreground">{children}</strong>
);

const plans: Record<
  Tab,
  { icon: typeof Users; name: string; price: string; unit: string; items: ReactNode[]; cta: string }
> = {
  sub: {
    icon: Users,
    name: "Premium Membership",
    price: "SEK 111.81",
    unit: "/year · One-time annual payment · No auto-renewal",
    cta: "Pay with PayFast — SEK 111.81/year",
    items: [
      <>
        Full access to <B>member profiles</B> and <B>contact details</B>
      </>,
      <>
        Complete <B>itineraries</B>, travel maps, and trip documentation
      </>,
      <>
        <B>Private messaging</B> with trip authors and members
      </>,
      <>Independent from priority listing — purchase either or both</>,
    ],
  },
  prio: {
    icon: Star,
    name: "Priority Listing",
    price: "SEK 167.71",
    unit: "/slot/year · No auto-renewal",
    cta: "Pay with PayFast — SEK 167.71/slot",
    items: [
      <>
        Your matching trips appear <B>at the top of search results</B>
      </>,
      <>
        Each slot: up to <B>2 countries</B> and <B>2 trip classifications</B>
      </>,
      <>Add as many slots as needed</>,
      <>Independent from subscription — no subscription required</>,
    ],
  },
  both: {
    icon: Box,
    name: "Subscribe + Boost",
    price: "SEK 279.52",
    unit: "+/year · SEK 111.81 subscription + SEK 167.71/slot",
    cta: "Pay with PayFast — SEK 279.52/year",
    items: [
      <>
        Everything in <B>Premium Membership</B>
      </>,
      <>
        Plus one or more <B>Priority Listing</B> slots
      </>,
      <>One single checkout</>,
    ],
  },
};

const h3 = "mt-6 text-sm font-semibold text-foreground";
const box = "rounded-lg border border-border bg-card p-6 md:p-7";

function SubscriptionPage() {
  const [tab, setTab] = useState<Tab>("sub");
  const p = plans[tab];
  const Icon = p.icon;
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="relative isolate overflow-hidden">
        <img
          src={lake}
          alt="Traveller in a wooden boat on a mountain lake at dusk"
          width={1920}
          height={1280}
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-overlay/70 via-overlay/75 to-background" />
        <div className="mx-auto max-w-2xl px-5 pb-10 pt-20 text-center md:pt-28">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
            Membership Options
          </p>
          <h1 className="mt-3 text-3xl font-bold md:text-4xl">Subscription & Priority Listing</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-foreground/85">
            Choose one or both — subscribe for premium access and/or purchase priority slots to
            boost your trips. They are fully independent.
          </p>
        </div>
      </section>
      <StampRail section="subscription" />
      <SpotlightJourney section="subscription" />

      <div className="mx-auto max-w-3xl px-5 pb-16">
        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-md bg-secondary p-1 text-sm">
          {(
            [
              ["sub", "Subscription", Users],
              ["prio", "Priority Listing", Star],
              ["both", "Both", Box],
            ] as const
          ).map(([k, l, I]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`flex items-center justify-center gap-2 rounded px-2 py-1.5 ${tab === k ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <I className="h-3.5 w-3.5" />
              {l}
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-lg border-2 border-primary/40 bg-card p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Icon className="h-5 w-5 text-primary" />
            {p.name}
          </h2>
          <div className="mt-4 rounded bg-secondary/60 py-4 text-center">
            <p className="font-serif text-3xl font-bold">{p.price}</p>
            <p className="text-xs text-muted-foreground">{p.unit}</p>
          </div>
          <ul className="mt-5 space-y-2 text-xs text-muted-foreground">
            {p.items.map((i, n) => (
              <li key={n} className="flex gap-2">
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{i}</span>
              </li>
            ))}
          </ul>
          <a
            href={live("/subscription")}
            className="mt-6 flex items-center justify-center gap-2 rounded bg-primary py-3 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <CreditCard className="h-4 w-4" />
            {p.cta}
          </a>
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Secure payment via PayFast.
          </p>
        </div>

        <hr className="my-10 border-border" />

        <article className={box}>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Users className="h-5 w-5 text-primary" />
            What is Premium Subscription?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            The Premium Subscription is an annual membership that unlocks full access to
            TravelogueX's content and communication features. It is designed for travelers who want
            to explore detailed trip documentation created by experienced members.
          </p>
          <h3 className={h3}>What You Get</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              <B>Full member profiles</B> — Access complete profiles including contact details,
              travel history, and consultancy information.
            </li>
            <li>
              <B>Detailed itineraries</B> — View complete day-by-day breakdowns, accommodations,
              costs, and logistics for every documented trip.
            </li>
            <li>
              <B>Travel maps</B> — Explore interactive maps showing routes and destinations for each
              trip.
            </li>
            <li>
              <B>Private messaging</B> — Contact trip authors and other members directly through the
              platform's messaging system.
            </li>
          </ul>
          <h3 className={h3}>Key Details</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Costs <B>SEK 111.81/year</B> — a single annual payment with <B>no auto-renewal</B>.
            </li>
            <li>
              Completely <B>independent</B> from Priority Listing — you can subscribe without
              purchasing any priority slots.
            </li>
            <li>
              Does not affect your trips, ratings, or search placement — it only unlocks viewing and
              messaging features.
            </li>
          </ul>
        </article>

        <article className={`${box} mt-8`}>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Star className="h-5 w-5 text-primary" />
            What is Priority Listing?
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Priority Listing is a voluntary, paid feature that boosts the visibility of your
            documented trips in search results. It is designed for serious travel documentarians and
            consultants who want their expertise to be discovered more easily.
          </p>
          <h3 className={h3}>How It Works</h3>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Purchase one or more <B>Priority Slots</B> at <B>SEK 167.71/year each</B>.
            </li>
            <li>
              Each slot lets you select up to <B>2 countries</B> and <B>2 trip classifications</B>.
            </li>
            <li>
              All your trips matching the selected criteria appear{" "}
              <B>at the top of search results</B>, marked with a subtle priority indicator.
            </li>
            <li>
              Purchase <B>additional slots</B> to cover more countries and classifications.
            </li>
          </ol>
          <h3 className={h3}>Ranking Among Priority Members</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            When multiple members target the same search criteria, all their priority trips appear
            above standard results. The order among them is determined by:
          </p>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              <B>Shield Rating</B> — higher shield ratings rank first.
            </li>
            <li>
              <B>Trip Count</B> — more documented trips rank higher if shield ratings are equal.
            </li>
            <li>
              <B>Member Rating</B> — average rating from other members as a tiebreaker.
            </li>
            <li>
              <B>Subscription Date</B> — earlier subscribers rank first as a final tiebreaker.
            </li>
          </ol>
          <h3 className={h3}>Key Details</h3>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              <B>Flat-rate pricing</B> — SEK 167.71/year per slot. No auction, no pay-per-click, no
              variable pricing.
            </li>
            <li>
              <B>No exclusivity</B> — multiple members can hold priority for the same countries and
              classifications.
            </li>
            <li>
              <B>Slot independence</B> — each slot operates separately with its own matching
              criteria.
            </li>
            <li>
              <B>No auto-renewal</B> — slots expire after 12 months. You'll be notified before
              expiration.
            </li>
            <li>
              Completely <B>independent</B> from subscription — you can boost your trips without
              being a subscriber.
            </li>
            <li>
              Does not affect trip content, ratings, or shield scores — it only boosts{" "}
              <B>placement in search results</B>.
            </li>
          </ul>
        </article>
      </div>
      <SpotlightJourney section="subscription" index={1} />
      <SiteFooter />
    </div>
  );
}
