import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Button } from "@/components/ui/button";
import { FoodNav } from "./FoodNav";
import { PartnerPanel } from "./PartnerPanel";
import { SpotlightJourney, StampRail } from "@/components/ads/LiveAds";

export function FoodShell({ children, panel = true }: { children: ReactNode; panel?: boolean }) {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <FoodNav />
      <div className="border-b border-border bg-secondary/50">
        <div className="food-container py-2 text-[11px] text-muted-foreground">
          Proposed TravelogueX extension · Illustrative businesses, photography and offers · No live
          bookings or payments
        </div>
      </div>
      <div className={panel ? "grid lg:grid-cols-[minmax(0,1fr)_200px]" : ""}>
        <main className="min-w-0">
          <StampRail section="food" />
          <SpotlightJourney section="food" />
          {children}
          <SpotlightJourney section="food" index={1} />
        </main>
        {panel && <PartnerPanel />}
      </div>
      <SiteFooter />
    </div>
  );
}

export function FoodHero({
  image,
  title,
  eyebrow,
  description,
  children,
}: {
  image: string;
  title: string;
  eyebrow: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <section className="food-hero relative isolate flex items-center overflow-hidden">
      <img src={image} alt={title} className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-overlay/95 via-overlay/75 to-overlay/20" />
      <div className="food-container py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight md:text-5xl">{title}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-foreground/90">{description}</p>
        {children && <div className="mt-7 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  description,
  link,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  link?: "/restaurants" | "/food-experiences" | "/food-partners";
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
        {description && (
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {link && (
        <Button asChild variant="link">
          <Link to={link}>
            Explore all <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}
