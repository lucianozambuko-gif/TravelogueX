import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BedDouble,
  Utensils,
  CookingPot,
  Compass,
  Leaf,
  Wine,
  Backpack,
  Bus,
  MapPin,
  Calendar,
  Shield,
  Globe,
  Camera,
  ChevronRight,
  PanelRight,
  Columns2,
  X,
  Megaphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { photos } from "./catalog";
export const sectors = [
  {
    name: "Taste local",
    icon: Utensils,
    brand: "The Olive Courtyard",
    image: photos.table,
    description: "Restaurant and food-place placements targeted to a destination.",
    paid: true,
  },
  {
    name: "Stay somewhere special",
    icon: BedDouble,
    brand: "Garden House Stays",
    image: photos.restaurant,
    description: "Independent accommodation and hospitality partners.",
    paid: true,
  },
  {
    name: "Cook & discover",
    icon: CookingPot,
    brand: "Tuscany Kitchen Stories",
    image: photos.cooking,
    description: "Cooking classes, food tours and workshops.",
    paid: false,
  },
  {
    name: "Community-led journeys",
    icon: Leaf,
    brand: "Maize & Garden Collective",
    image: photos.community,
    description: "Community-led tourism and local producers, with transparent partner terms.",
    paid: false,
  },
  {
    name: "Wine country",
    icon: Wine,
    brand: "Riverbend Wine Terrace",
    image: photos.vineyard,
    description: "Wine regions, cellar visits and regional food experiences.",
    paid: true,
  },
  {
    name: "Local adventures",
    icon: Compass,
    brand: "Trail & Table",
    image: photos.market,
    description: "Small operators connecting outdoor activities with local food.",
    paid: false,
  },
];
export function PartnerPanel({ inline = false }: { inline?: boolean }) {
  const [mode, setMode] = useState<"rail" | "ribbon">("rail");
  const [selected, setSelected] = useState<(typeof sectors)[number] | null>(null);
  const [hidden, setHidden] = useState(false);
  if (hidden)
    return (
      <Button
        variant="outline"
        size="sm"
        className={inline ? "" : "order-first m-3 h-fit lg:order-last"}
        onClick={() => setHidden(false)}
      >
        <PanelRight />
        Show partners
      </Button>
    );
  return (
    <>
      <aside
        aria-label="Partner discovery panel"
        className={
          inline
            ? "w-full"
            : `order-first min-w-0 px-3 py-3 lg:sticky lg:top-40 lg:order-last lg:self-start ${mode === "rail" ? "lg:ml-auto lg:w-[100px]" : "lg:w-full"}`
        }
      >
        <div
          className={`rounded-lg border border-primary/30 bg-card shadow-[var(--shadow-gold)] ${inline ? "p-4" : "p-2"}`}
        >
          <div className="mb-2 flex items-center justify-between gap-1">
            <span className="text-[9px] font-semibold uppercase text-primary">Partners</span>
            <Button
              size="icon"
              variant="ghost"
              className="h-5 w-5"
              title="Hide partner panel"
              aria-label="Hide partner panel"
              onClick={() => setHidden(true)}
            >
              <X />
            </Button>
          </div>
          <div className="mb-2 flex gap-1" role="group" aria-label="Panel design">
            <Button
              size="icon"
              variant={mode === "rail" ? "secondary" : "ghost"}
              className="h-6 w-6"
              title="Design A: compact icon rail"
              aria-label="Design A: compact icon rail"
              aria-pressed={mode === "rail"}
              onClick={() => setMode("rail")}
            >
              <PanelRight />
            </Button>
            <Button
              size="icon"
              variant={mode === "ribbon" ? "secondary" : "ghost"}
              className="h-6 w-6"
              title="Design B: labelled partner ribbon"
              aria-label="Design B: labelled partner ribbon"
              aria-pressed={mode === "ribbon"}
              onClick={() => setMode("ribbon")}
            >
              <Columns2 />
            </Button>
          </div>
          <div className="flex flex-wrap gap-1 lg:flex-col">
            {sectors.map((s, i) => (
              <Button
                key={s.name}
                aria-label={`Explore ${s.name}`}
                title={`${s.name}${s.paid ? " · Sponsored" : ""}`}
                variant="ghost"
                className={`relative h-10 ${mode === "rail" ? "w-10 p-0" : "justify-start px-2"} ${inline ? "" : ""}`}
                onClick={() => setSelected(s)}
              >
                <s.icon className={s.paid ? "text-primary" : "text-food"} />
                {mode === "ribbon" && <span className={"text-[10px]"}>{s.name}</span>}
                {s.paid && (
                  <span className="absolute right-1 top-0.5 text-[8px] text-primary">S</span>
                )}
                {inline && mode === "rail" && <span className="sr-only">{i}</span>}
              </Button>
            ))}
          </div>
          <p className="mt-2 hidden text-[8px] leading-relaxed text-muted-foreground md:block">
            S = Sponsored
            <br />
            Illustrative partners
          </p>
        </div>
      </aside>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg">
          {selected && (
            <>
              <DialogTitle className="pr-6 font-serif text-2xl">{selected.brand}</DialogTitle>
              <DialogDescription>
                {selected.paid ? "Sponsored example" : "Partner category example"} · {selected.name}
              </DialogDescription>
              <img
                src={selected.image}
                alt={selected.name}
                className="aspect-[2/1] w-full rounded object-cover"
              />
              <p className="text-sm leading-relaxed">{selected.description}</p>
              <p className="text-xs text-muted-foreground">
                A proposed destination-matched placement, not a live advertiser or offer.
                Advertising never changes member ratings. Businesses would receive click and enquiry
                reports; paid and affiliate links would be disclosed.
              </p>
              <Button asChild>
                <Link to="/restaurants" onClick={() => setSelected(null)}>
                  Explore food places <ChevronRight />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/food-partners" onClick={() => setSelected(null)}>
                  Promote your business
                </Link>
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
export const commercialSectors = [
  ["Boutique stays", BedDouble],
  ["Restaurants & tastes", Utensils],
  ["Culinary workshops", CookingPot],
  ["Local guides & agents", Compass],
  ["Community partners", Leaf],
  ["Wine & farm routes", Wine],
  ["Travel gear", Backpack],
  ["Transport & rentals", Bus],
  ["Destination spotlights", MapPin],
  ["Festivals & events", Calendar],
  ["Insurance partners", Shield],
  ["Travel technology", Globe],
  ["Creators & experts", Camera],
  ["Seasonal offers", Megaphone],
] as const;
