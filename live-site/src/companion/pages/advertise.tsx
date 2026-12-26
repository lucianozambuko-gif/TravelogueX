import { createFileRoute, Link } from "@/companion/router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Check,
  CreditCard,
  ImageUp,
  Rocket,
  RefreshCw,
  BarChart3,
  UserPlus,
  Stamp,
  Mail,
  Sparkles,
  LayoutTemplate,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { FormatShowcase, StampRail } from "@/companion/components/ads/LiveAds";
import { billingLabels, money, priceCents, type BillingModel } from "@/companion/lib/ads";
import { photos } from "@/companion/components/food/catalog";

export const Route = createFileRoute("/advertise")({
  head: () => ({
    meta: [
      { title: "Advertise on TravelogueX — Passport Stamps & Postcards" },
      {
        name: "description",
        content:
          "Self-service travel advertising: pick a format, upload your ad, pay monthly, yearly, per campaign or per click, and go live automatically.",
      },
      { property: "og:title", content: "Advertise on TravelogueX" },
      {
        property: "og:description",
        content:
          "Passport Stamps, Postcards, Spotlight Journeys and Destination Takeovers for travel brands.",
      },
    ],
  }),
  component: Advertise,
});

const formats = [
  {
    icon: Stamp,
    name: "Passport Stamp",
    text: "A perforated gold stamp with your logo, in a small partner strip on matching pages. Tap opens your postcard.",
  },
  {
    icon: Mail,
    name: "Travel Postcard",
    text: "A tilted photo postcard placed between related listings, with your headline and link.",
  },
  {
    icon: Sparkles,
    name: "Spotlight Journey",
    text: "A slim gold strip that expands into a full showcase. Only two partners per area.",
  },
  {
    icon: LayoutTemplate,
    name: "Destination Takeover",
    text: "One partner owns a cinematic branded section. Never more than one at a time.",
  },
];

const steps = [
  {
    icon: UserPlus,
    t: "Register",
    d: "Create your advertiser account and company profile, with your logo.",
  },
  {
    icon: ImageUp,
    t: "Design",
    d: "Upload images. They are cropped and resized for the format automatically. Preview before paying.",
  },
  {
    icon: CreditCard,
    t: "Pay",
    d: "Monthly, annual, one-off campaign or prepaid clicks. Total shown before checkout; invoice issued.",
  },
  {
    icon: Rocket,
    t: "Go live",
    d: "Payment activates the ad, assigns its place and sets start and end dates.",
  },
  {
    icon: RefreshCw,
    t: "Renew or stop",
    d: "Ads stop by themselves at expiry or when clicks run out. Renew or top up in one click.",
  },
  {
    icon: BarChart3,
    t: "Measure",
    d: "Impressions, clicks, click-through rate and daily trends in your dashboard.",
  },
];

function Advertise() {
  const [model, setModel] = useState<BillingModel>("monthly");
  const [weeks, setWeeks] = useState(4);
  const [clicks, setClicks] = useState(500);
  const { data: packages = [] } = useQuery({
    queryKey: ["ad-packages"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ad_packages")
        .select("*")
        .eq("active", true)
        .order("sort");
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <section className="food-hero relative isolate flex items-center overflow-hidden">
        <img
          src={photos.vineyard}
          alt="Vineyard terraces at golden hour"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-overlay/95 via-overlay/80 to-overlay/30" />
        <div className="food-container py-14">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            TravelogueX Stamps · Advertising for travel brands
          </p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight md:text-5xl">
            Be the stamp travellers remember.
          </h1>
          <p className="mt-5 max-w-xl text-foreground/90">
            Elegant, contextual ads that look like part of the journey: collectible stamps, photo
            postcards and destination showcases. Shown only where they fit, and fully self-service.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/partner-portal/new">Create your ad</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/partner-portal">Advertiser dashboard</Link>
            </Button>
          </div>
        </div>
      </section>

      <StampRail section="advertise" title="Live partner stamps, plus a free spot for yours" />

      <section className="food-container food-section">
        <h2 className="text-3xl font-bold">Four formats, one recognisable identity</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {formats.map((f) => (
            <div key={f.name} className="border-t border-primary/30 pt-4">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-3 text-xl">{f.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <FormatShowcase />

      <section className="border-y border-border bg-card/30">
        <div className="food-container food-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold">Packages & pricing</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Choose how you pay. Every option shows the total before checkout.
              </p>
            </div>
            <div
              className="flex flex-wrap gap-1 rounded-lg border border-border p-1"
              role="group"
              aria-label="Billing option"
            >
              {(Object.keys(billingLabels) as BillingModel[]).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={model === m ? "default" : "ghost"}
                  aria-pressed={model === m}
                  onClick={() => setModel(m)}
                >
                  {billingLabels[m].label}
                </Button>
              ))}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span>{billingLabels[model].hint}</span>
            {model === "campaign" && (
              <label className="flex items-center gap-2">
                Weeks{" "}
                <input
                  type="range"
                  min={1}
                  max={52}
                  value={weeks}
                  onChange={(e) => setWeeks(Number(e.target.value))}
                />{" "}
                <strong className="text-foreground">{weeks}</strong>
              </label>
            )}
            {model === "cpc" && (
              <label className="flex items-center gap-2">
                Clicks{" "}
                <input
                  type="range"
                  min={100}
                  max={5000}
                  step={100}
                  value={clicks}
                  onChange={(e) => setClicks(Number(e.target.value))}
                />{" "}
                <strong className="text-foreground">{clicks}</strong>
              </label>
            )}
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((p) => (
              <div
                key={p.id}
                className={`flex flex-col rounded-lg border p-5 ${p.tier === "Premium" ? "border-primary shadow-[var(--shadow-gold)]" : "border-border"} bg-card`}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
                  {p.tier}
                </p>
                <h3 className="mt-2 text-2xl">{p.name}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
                <p className="mt-4 text-3xl font-bold">
                  {money(priceCents(p, model, weeks, clicks))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {model === "monthly"
                    ? "per month"
                    : model === "annual"
                      ? "per year"
                      : model === "campaign"
                        ? `for ${weeks} week${weeks > 1 ? "s" : ""}`
                        : `${money(p.cpc_cents)} per click`}
                </p>
                <ul className="mt-4 grid gap-2 text-sm">
                  {p.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="h-4 w-4 shrink-0 text-food" />
                      {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-6">
                  <Button
                    asChild
                    className="w-full"
                    variant={p.tier === "Premium" ? "default" : "outline"}
                  >
                    <Link to="/partner-portal/new" search={{ pkg: p.slug, billing: model }}>
                      Choose {p.name}
                    </Link>
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Prices in EUR, excluding any applicable tax. Minimum €15 per order. Payments currently
            run in test mode until a card payment provider is connected.
          </p>
        </div>
      </section>

      <section className="food-container food-section">
        <h2 className="text-3xl font-bold">Fully automatic, from sign-up to renewal</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.t} className="rounded-lg border border-border bg-card p-5">
              <span className="text-xs text-primary">Step {i + 1}</span>
              <s.icon className="mt-2 h-6 w-6 text-primary" />
              <h3 className="mt-2 text-xl">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-3xl text-sm text-muted-foreground">
          Fair-play rules: ads are always labelled Sponsored, never change member ratings, only
          appear on relevant pages, and each placement has a fixed number of slots, so pages never
          fill up with ads.
        </p>
      </section>
      <SiteFooter />
    </div>
  );
}
