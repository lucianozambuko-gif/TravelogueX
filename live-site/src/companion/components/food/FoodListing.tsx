import { useState } from "react";
import { Heart, MapPin, Clock, Search, SlidersHorizontal, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  items,
  filterItems,
  emptyFilters,
  restaurantCategories,
  experienceCategories,
  type FoodItem,
  type Filters,
} from "./catalog";

export function FoodCard({ item, onOpen }: { item: FoodItem; onOpen: (i: FoodItem) => void }) {
  const [saved, setSaved] = useState(false);
  return (
    <article className="food-item flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="relative aspect-[3/2] overflow-hidden">
        <img
          src={item.image}
          alt={item.name}
          loading="lazy"
          className="food-photo h-full w-full object-cover"
        />
        <div className="absolute left-3 top-3 flex gap-2">
          {item.sponsored && (
            <span className="rounded bg-background/95 px-2 py-1 text-[10px] font-semibold text-primary">
              Sponsored
            </span>
          )}
          {item.premium && (
            <span className="rounded bg-background/95 px-2 py-1 text-[10px] font-semibold text-food">
              Premium partner
            </span>
          )}
        </div>
        <Button
          size="icon"
          variant="secondary"
          className="absolute right-3 top-3 h-8 w-8"
          aria-label={`${saved ? "Remove" : "Save"} ${item.name}`}
          aria-pressed={saved}
          title="Save for this visit"
          onClick={() => setSaved(!saved)}
        >
          <Heart className={saved ? "fill-primary text-primary" : ""} />
        </Button>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" />
          {item.city}, {item.country}
          <span className="ml-auto text-primary">{item.price}</span>
        </p>
        <h3 className="mt-3 text-xl font-semibold">{item.name}</h3>
        <p className="mt-2 text-xs text-food">{item.category}</p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-5">
          {item.duration ? (
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              {item.duration}
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">{item.cuisine}</span>
          )}
          <Button size="sm" variant="outline" onClick={() => onOpen(item)}>
            View details <ArrowRight />
          </Button>
        </div>
      </div>
    </article>
  );
}
export function FoodDetails({ item, onClose }: { item: FoodItem | null; onClose: () => void }) {
  return (
    <Dialog
      open={Boolean(item)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto rounded-lg">
        {item && (
          <>
            <DialogTitle className="pr-7 font-serif text-2xl">{item.name}</DialogTitle>
            <DialogDescription>
              {item.city}, {item.country} · Illustrative{" "}
              {item.kind === "place" ? "business" : "experience"} — not a live offer
            </DialogDescription>
            <img
              src={item.image}
              alt={item.name}
              className="aspect-[2/1] w-full rounded object-cover"
            />
            <p className="text-sm leading-relaxed">{item.description}</p>
            <div className="flex flex-wrap gap-2">
              {item.tags.map((t) => (
                <span key={t} className="rounded bg-secondary px-2 py-1 text-xs">
                  {t}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 border-y border-border py-4 text-sm">
              <p>
                Category
                <br />
                <strong>{item.category}</strong>
              </p>
              <p>
                Price range
                <br />
                <strong>{item.price} · Indicative only</strong>
              </p>
              {item.duration && (
                <p>
                  Duration
                  <br />
                  <strong>{item.duration}</strong>
                </p>
              )}
              <p>
                Access
                <br />
                <strong>Proposed free discovery</strong>
              </p>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Opening hours, availability, dietary suitability and accessibility would be confirmed
              with the provider. No booking or enquiry is sent from this prototype. Saved items last
              only for this visit.
            </p>
            <Button onClick={onClose}>Back to discovery</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
export function FeaturedGrid({ list }: { list: FoodItem[] }) {
  const [selected, setSelected] = useState<FoodItem | null>(null);
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((i) => (
          <FoodCard key={i.id} item={i} onOpen={setSelected} />
        ))}
      </div>
      <FoodDetails item={selected} onClose={() => setSelected(null)} />
    </>
  );
}
export function FoodListing({
  kind,
  initialCategory = "All",
  initialCountry = "All",
}: {
  kind: "place" | "experience";
  initialCategory?: string;
  initialCountry?: string;
}) {
  const [filters, setFilters] = useState<Filters>({
    ...emptyFilters,
    category: initialCategory,
    country: initialCountry,
  });
  const [selected, setSelected] = useState<FoodItem | null>(null);
  const source = items.filter((i) => i.kind === kind);
  const results = filterItems(source, filters);
  const options: { key: Exclude<keyof Filters, "query">; label: string; values: string[] }[] = [
    { key: "country", label: "Country", values: [...new Set(source.map((i) => i.country))] },
    {
      key: "city",
      label: "City / destination",
      values: [
        ...new Set(
          source
            .filter((i) => filters.country === "All" || i.country === filters.country)
            .map((i) => i.city),
        ),
      ],
    },
    {
      key: "category",
      label: kind === "place" ? "Restaurant category" : "Experience type",
      values: kind === "place" ? restaurantCategories : experienceCategories,
    },
    {
      key: "cuisine",
      label: "Cuisine / food type",
      values: [...new Set(source.map((i) => i.cuisine))],
    },
    { key: "price", label: "Price range", values: ["€", "€€", "€€€"] },
    {
      key: "tag",
      label: "Special food experiences",
      values: [...new Set(source.flatMap((i) => i.tags))],
    },
  ];
  return (
    <section className="food-container food-section">
      <div className="mb-7 border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl">
            <SlidersHorizontal className="h-5 w-5 text-primary" />
            Find your next food discovery
          </h2>
          <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)}>
            Reset filters
          </Button>
        </div>
        <label className="mt-5 flex items-center gap-3 rounded-md border border-input bg-card px-4">
          <Search className="h-4 w-4 text-primary" />
          <input
            aria-label="Search food listings"
            placeholder="Search a destination, place or flavour…"
            className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"
            value={filters.query}
            onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          />
        </label>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {options.map((o) => (
            <label key={o.key} className="text-[11px] text-muted-foreground">
              {o.label}
              <select
                aria-label={o.label}
                value={filters[o.key]}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    [o.key]: e.target.value,
                    ...(o.key === "country" ? { city: "All" } : {}),
                  })
                }
                className="mt-1.5 w-full rounded-md border border-input bg-card px-2 py-2.5 text-xs text-foreground"
              >
                <option value="All">All</option>
                {o.values.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </div>
      <p role="status" className="mb-5 text-sm text-muted-foreground">
        {results.length} illustrative {kind === "place" ? "food places" : "experiences"} · Paid
        placements are labelled; filters apply to every listing.
      </p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((i) => (
          <FoodCard key={i.id} item={i} onOpen={setSelected} />
        ))}
      </div>
      {results.length === 0 && (
        <div className="py-14 text-center">
          <h3 className="text-xl">No matching examples</h3>
          <p className="my-3 text-sm text-muted-foreground">
            Try another category or broaden your destination.
          </p>
          <Button variant="outline" onClick={() => setFilters(emptyFilters)}>
            Clear filters
          </Button>
        </div>
      )}
      <FoodDetails item={selected} onClose={() => setSelected(null)} />
    </section>
  );
}
