import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  BedDouble,
  Box,
  Calendar,
  FileText,
  Globe,
  Heart,
  HandHeart,
  Languages,
  MapPin,
  MessageSquare,
  Share2,
  Shield,
  Sparkles,
  Star,
  TrendingUp,
  User,
  Users,
} from "lucide-react";
import hero from "@/assets/hero.jpg";
import journal from "@/assets/journal.jpg";
import village from "@/assets/village.jpg";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { live } from "@/components/site/links";
import { HomeFood } from "@/components/food/HomeFood";
import { PartnerPanel } from "@/components/food/PartnerPanel";
import { SpotlightJourney, StampRail } from "@/components/ads/LiveAds";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TravelogueX — Structured Travel Documentation (design preview)" },
      {
        name: "description",
        content:
          "Document your legacy, search authentic trips, propose organised trips and design custom itineraries with AI. Design preview of TravelogueX.com.",
      },
      { property: "og:title", content: "TravelogueX — Structured Travel Documentation" },
      {
        property: "og:description",
        content: "Design preview of TravelogueX.com with new travel photography.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const chips = [
  "Structured Travel Knowledge Repository",
  "Comprehensive Trip Records",
  "Access to Experienced Travellers",
  "Practical Trip Planning Support",
  "Searchable and Decision-Oriented",
  "Professional Information Environment",
  "Direct Expert Engagement",
];
const examples = [
  "10 days in Japan with kids",
  "2 weeks backpacking Vietnam on a budget",
  "Romantic week in Italy",
  "Safari in Kenya & Tanzania",
  "Solo trip through Patagonia",
  "Family Christmas in Lapland",
];

const tag =
  "rounded bg-secondary px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-foreground/85";
const shields = (
  <span className="flex gap-0.5 text-muted-foreground/60">
    {[0, 1, 2, 3, 4].map((i) => (
      <Shield key={i} className="h-3.5 w-3.5" />
    ))}
  </span>
);

function Index() {
  const [q, setQ] = useState("");
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />

      <div className="grid lg:grid-cols-[minmax(0,1fr)_200px]">
        <main className="min-w-0">
          {/* HERO — same content, photo added on the right */}
          <section className="relative isolate overflow-hidden">
            <img
              src={hero}
              alt="Hiker on a mountain ridge above the clouds at sunrise"
              width={1920}
              height={1280}
              className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover md:left-1/3 md:w-auto"
            />
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-background from-35% via-background/80 to-background/10" />
            <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-background to-transparent" />
            <div className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-20">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                Passionate Travel Directory
              </p>
              <h1 className="mt-5 max-w-xl text-4xl font-bold leading-tight md:text-6xl">
                Structured Travel Documentation
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-foreground/85 md:text-lg">
                Start exploring. A dedicated platform for anyone in the travel world, travel
                bloggers, travel agents, passionate travellers and all, to document your legacy,
                search for authentic trips, propose organised trips, and design custom itineraries
                with the power of AI.
              </p>
              <ul className="mt-6 flex max-w-4xl flex-wrap gap-x-6 gap-y-2 text-xs text-foreground/85 md:text-sm">
                {chips.map((c) => (
                  <li key={c} className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-primary" />
                    {c}
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-primary" />
                  <span className="rounded border border-primary/50 bg-primary/10 px-3 py-1 font-semibold text-primary">
                    Monetise Your Travel Expertise
                  </span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-1 w-1 rounded-full bg-primary" />
                  <a
                    href={live("/ai-trip-builder")}
                    className="rounded border border-primary/50 bg-primary/10 px-3 py-1 font-semibold text-primary"
                  >
                    AI-Powered Trip Builder
                  </a>
                </li>
              </ul>
              <div className="mt-8 flex flex-col items-start gap-2">
                <a
                  href={live("/accommodation")}
                  className="inline-flex items-center gap-3 rounded bg-primary px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-primary-foreground hover:opacity-90"
                >
                  <BedDouble className="h-4 w-4" /> Accommodation & More
                </a>
                <a
                  href={live("/community-tourism")}
                  className="inline-flex items-center gap-3 rounded bg-accent px-4 py-2.5 text-sm font-semibold uppercase tracking-wide text-accent-foreground hover:opacity-90"
                >
                  <HandHeart className="h-4 w-4" /> Find a Community-based Tourism
                </a>
              </div>
              <form
                className="mt-3 flex max-w-md gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  window.open(live("/ai-trip-builder"), "_blank");
                }}
              >
                <label className="flex flex-1 items-center gap-2 rounded border border-border bg-card/80 px-3">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Try: 10 days in Japan, family-friendly…"
                    className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted-foreground"
                  />
                </label>
                <button className="inline-flex items-center gap-2 rounded bg-primary px-4 text-sm font-semibold text-primary-foreground">
                  <Sparkles className="h-4 w-4" /> Plan trip
                </button>
              </form>
              <p className="mt-2 text-xs text-muted-foreground">
                Get an AI-generated trip teaser instantly · free preview
              </p>
              <p className="mt-6 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                Try an example
              </p>
              <div className="mt-2 flex max-w-2xl flex-wrap gap-2">
                {examples.map((x) => (
                  <button
                    key={x}
                    type="button"
                    onClick={() => setQ(x)}
                    className="rounded-full border border-border bg-card/70 px-3 py-1.5 text-xs hover:border-primary"
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
          </section>
          <StampRail section="home" />
          <SpotlightJourney section="home" />

          {/* FEATURED TRIPS */}
          <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                  Recently Documented
                </p>
                <h2 className="mt-2 text-2xl font-bold md:text-3xl">Featured Trips</h2>
              </div>
              <a
                href={live("/search")}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              <article className="rounded-lg border border-border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-lg font-bold leading-snug">
                    Cultural & Gastronomic Exploration of Mizoram
                  </h3>
                  <span className="flex shrink-0 items-center gap-1 rounded border border-border px-1.5 py-0.5 text-[10px]">
                    <User className="h-3 w-3" /> Member
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  by <span className="text-foreground">Dr Sunil Kumar</span>
                </p>
                <p className="mt-3 flex gap-4 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> India
                  </span>
                  <span>$ Under SEK 10,182.72</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {["Cultural Tourism", "Heritage Tourism", "Gastronomy Tourism"].map((t) => (
                    <span key={t} className={tag}>
                      {t}
                    </span>
                  ))}
                </div>
                <a
                  href={live("/search")}
                  className="mt-3 inline-flex items-center gap-1.5 rounded border border-border px-3 py-1.5 text-xs"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Ask
                </a>
                <div className="mt-4 flex gap-4 border-t border-border pt-4 text-muted-foreground">
                  <Heart className="h-4 w-4" />
                  <MessageSquare className="h-4 w-4" />
                  <Share2 className="h-4 w-4" />
                  <Star className="h-4 w-4" />
                </div>
              </article>
            </div>
          </section>

          {/* FEATURED AUTHORS */}
          <section className="border-y border-border bg-card/40">
            <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                    Experienced Authors
                  </p>
                  <h2 className="mt-2 text-2xl font-bold md:text-3xl">Featured Trip Authors</h2>
                </div>
                <a
                  href={live("/directory")}
                  className="flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
              <div className="mt-6 grid gap-5 md:grid-cols-3">
                {[
                  {
                    i: "PW",
                    n: "Priadi Wibisono",
                    loc: "Indonesia",
                    role: "Travel Agent",
                    where: "In Indonesia",
                    lang: "English",
                    bio: "We are from Indonesia and we are specialist for West Java. We are ready to collaborate for visitors who…",
                    paid: "Paid SEK 509.14/s",
                    tags: [
                      "Overland Tourism",
                      "Educational Tourism",
                      "Sustainable Tourism",
                      "Heritage Tourism",
                    ],
                    more: "+6 more",
                    cta: true,
                  },
                  {
                    i: "GR",
                    n: "Giuseppina Reale",
                    loc: "",
                    role: "Traveler",
                    bio: "",
                    tags: [] as string[],
                  },
                  {
                    i: "GM",
                    n: "Gabriele Freeg Manidi",
                    loc: "Austria, Belgium, Dominican Republic +19",
                    role: "Traveler",
                    where: "In Switzerland",
                    lang: "Italian",
                    bio: "Love north. Love mountain. Love hiking. Van life.",
                    tags: [
                      "Adventure Tourism",
                      "Cultural Tourism",
                      "Gastronomy Tourism",
                      "Agritourism",
                    ],
                    more: "+6 more",
                  },
                ].map((a) => (
                  <a
                    key={a.n}
                    href={live("/directory")}
                    className="flex flex-col rounded-lg border border-border bg-card p-5 hover:border-primary/50"
                  >
                    <div className="flex gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded bg-primary font-serif text-sm font-bold text-primary-foreground">
                        {a.i}
                      </span>
                      <div>
                        <h3 className="text-lg font-bold">{a.n}</h3>
                        <p className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                          {a.loc && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {a.loc}
                            </span>
                          )}
                          <span className="flex items-center gap-1">
                            <FileText className="h-3 w-3" />0 trips
                          </span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded border border-primary/50 px-1.5 text-primary">
                            {a.role}
                          </span>
                          {a.where && (
                            <span className="flex items-center gap-1 rounded bg-secondary px-1.5">
                              <MapPin className="h-3 w-3" />
                              {a.where}
                            </span>
                          )}
                          {a.lang && (
                            <span className="flex items-center gap-1 rounded bg-secondary px-1.5">
                              <Languages className="h-3 w-3" />
                              {a.lang}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {a.bio && <p className="mt-4 text-sm text-muted-foreground">{a.bio}</p>}
                    <div className="mt-auto pt-4">
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        {a.paid ? (
                          <span className="rounded border border-border px-1.5 py-0.5 text-foreground">
                            {a.paid}
                          </span>
                        ) : (
                          <span>No consultancy</span>
                        )}
                        {shields}
                      </div>
                      {a.tags.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {a.tags.map((t) => (
                            <span key={t} className={tag}>
                              {t}
                            </span>
                          ))}
                          <span className="self-center text-[11px] text-muted-foreground">
                            {a.more}
                          </span>
                        </div>
                      )}
                      {a.cta && (
                        <span className="mt-3 flex items-center justify-center gap-2 rounded bg-primary py-2 text-xs font-semibold text-primary-foreground">
                          <Calendar className="h-3.5 w-3.5" /> Sign up to book a session
                        </span>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          </section>

          <HomeFood />

          {/* MEMBERSHIP — same content, photo behind */}
          <section className="relative isolate overflow-hidden">
            <img
              src={village}
              alt="Two travellers walking through a village street with local craft stalls"
              loading="lazy"
              width={1920}
              height={1280}
              className="absolute inset-0 -z-10 h-full w-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-overlay/85" />
            <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-primary">
                  Membership Options
                </p>
                <h2 className="mt-2 text-2xl font-bold md:text-3xl">Subscribe, Boost, or Both</h2>
                <p className="mx-auto mt-3 max-w-md text-sm text-foreground/80">
                  Three flexible options — subscribe, boost your trips, or get both in a single
                  checkout.
                </p>
              </div>
              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {[
                  {
                    icon: Users,
                    k: "Subscription",
                    t: "Premium Membership",
                    d: "Full access to member profiles, detailed itineraries, travel maps, contact information, and private messaging. No priority listing required.",
                    p: "SEK 111.81",
                    u: "/year",
                    s: "One-time annual payment · No auto-renewal",
                    c: "Subscribe Now",
                    solid: true,
                  },
                  {
                    icon: Star,
                    k: "Priority Listing",
                    t: "Boost Your Trips in Search",
                    d: "Get your documented trips to the top of search results. Reach more travellers, attract consultancy enquiries, and monetise your expertise. No subscription required.",
                    extra: true,
                    p: "SEK 167.71",
                    u: "/slot/year",
                    s: "Independent from subscription · Add as many slots as needed",
                    c: "Get Priority Listing",
                    gold: true,
                  },
                  {
                    icon: Box,
                    k: "Both",
                    t: "Subscribe + Boost",
                    d: "Get premium membership and priority listing together in a single checkout. Full access plus top placement in search results.",
                    p: "SEK 279.52",
                    u: "+/year",
                    s: "SEK 111.81 subscription + SEK 167.71/slot · One checkout",
                    c: "Get Both",
                    solid: true,
                    gold: true,
                    best: true,
                  },
                ].map((c) => (
                  <div
                    key={c.k}
                    className={`relative flex flex-col rounded-lg border-2 bg-card/95 p-7 ${c.gold ? "border-primary/60" : "border-border"}`}
                  >
                    {c.best && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                        Best Value
                      </span>
                    )}
                    <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                      <c.icon className="h-4 w-4" />
                      {c.k}
                    </p>
                    <h3 className="mt-3 text-xl font-bold">{c.t}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{c.d}</p>
                    {c.extra && (
                      <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                        <p className="flex items-center gap-2">
                          <TrendingUp className="h-3.5 w-3.5 text-primary" />
                          Top placement
                        </p>
                        <p className="flex items-center gap-2">
                          <Globe className="h-3.5 w-3.5 text-primary" />2 countries + 2
                          classifications/slot
                        </p>
                      </div>
                    )}
                    <div className="mt-auto pt-6">
                      <p>
                        <span className="font-serif text-2xl font-bold">{c.p}</span>
                        <span className="font-serif text-sm text-muted-foreground">{c.u}</span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">{c.s}</p>
                      <Link
                        to="/subscription"
                        className={`mt-4 block rounded py-2.5 text-center text-sm font-semibold ${c.solid ? "bg-primary text-primary-foreground" : "border border-border text-primary"} ${!c.solid ? "" : "hover:opacity-90"}`}
                      >
                        {c.c}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* PREMIUM FEATURE */}
          <section className="border-b border-border bg-secondary/60 py-12 text-center">
            <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-primary">
              <Sparkles className="h-4 w-4" /> Premium Feature
            </p>
            <a
              href={live("/ai-trip-builder")}
              className="mt-3 inline-flex items-center gap-2 rounded bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
            >
              <Sparkles className="h-4 w-4" /> Launch AI Trip Builder
            </a>
          </section>

          {/* DOCUMENT — same content, photo added */}
          <section className="relative isolate overflow-hidden">
            <img
              src={journal}
              alt="Hands holding a travel journal with a map by a window over a coastal town"
              loading="lazy"
              width={1920}
              height={1280}
              className="absolute inset-0 -z-10 h-full w-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-overlay/80" />
            <div className="mx-auto max-w-xl px-5 py-20 text-center">
              <h2 className="text-2xl font-bold md:text-3xl">Document Your Travel Experience</h2>
              <p className="mt-4 text-foreground/85">
                Create a structured record of your journeys. Share itineraries, costs, and logistics
                with a passionate community of experienced travelers.
              </p>
              <a
                href={live("/register")}
                className="mt-6 inline-flex rounded bg-primary px-5 py-2.5 font-semibold text-primary-foreground shadow-[var(--shadow-gold)] hover:opacity-90"
              >
                Register as a Member
              </a>
            </div>
          </section>
          <SpotlightJourney section="home" index={1} />
        </main>
        <PartnerPanel />
      </div>
      <SiteFooter />
    </div>
  );
}
