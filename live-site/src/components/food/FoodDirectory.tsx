import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import FoodNav from "@/components/food/FoodNav";
import { FoodEmpty, FoodGrid, FoodGridLoading } from "@/components/food/FoodGrid";
import { PostcardSlot, StampSlot } from "@/components/ads/AdSlots";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCbtListings } from "@/hooks/useCbtListings";
import { usePageTitle } from "@/hooks/usePageTitle";
import { DIETARY_OPTIONS, FOOD_CATEGORIES } from "@/lib/companyListings";
import { filterFood, foodCountries, foodListings } from "@/lib/foodTourism";

interface Props {
  group: "eat" | "do";
  pageTitle: string;
  image: string;
  title: string;
  subtitle: string;
  emptyTitle: string;
}

const selectClass = "h-11 w-full rounded-md border border-input bg-background px-3 text-sm";

/** One searchable list of food listings. The filters live in the address, so a search can be shared. */
const FoodDirectory = ({ group, pageTitle, image, title, subtitle, emptyTitle }: Props) => {
  usePageTitle(pageTitle);
  const { listings, loading, error } = useCbtListings();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const type = params.get("type") ?? "";
  const country = params.get("country") ?? "";
  const dietary = params.get("dietary") ?? "";
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const all = foodListings(listings, group);
  const shown = filterFood(all, { q, type, country, dietary });
  const filtered = !!(q || type || country || dietary);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    update("q", text.trim());
  };

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <StampSlot section="food" country={country || undefined} />
      <PageBanner image={image} photoRight kicker="Food tourism" title={title} subtitle={subtitle} />
      <FoodNav />
      <main className="container flex-1 py-8 font-body">
        {all.length > 0 && (
          <form
            onSubmit={submit}
            role="search"
            className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_auto]"
          >
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Name, dish, cuisine or town"
              aria-label="Search food listings"
              className="h-11"
            />
            <select aria-label="Type" value={type} onChange={(e) => update("type", e.target.value)} className={selectClass}>
              <option value="">All types</option>
              {FOOD_CATEGORIES.filter((c) => c.group === group).map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select aria-label="Country" value={country} onChange={(e) => update("country", e.target.value)} className={selectClass}>
              <option value="">All countries</option>
              {foodCountries(all).map((c) => (
                <option key={c.name} value={c.name}>{c.name} ({c.count})</option>
              ))}
            </select>
            <select aria-label="Diet" value={dietary} onChange={(e) => update("dietary", e.target.value)} className={selectClass}>
              <option value="">Any diet</option>
              {DIETARY_OPTIONS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
            <Button type="submit" className="h-11"><Search className="mr-1 h-4 w-4" /> Search</Button>
          </form>
        )}
        {!loading && all.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground" role="status">
            {shown.length} of {all.length} shown
            {filtered && (
              <button type="button" onClick={() => setParams({}, { replace: true })} className="ml-3 font-semibold text-accent hover:underline">
                Clear filters
              </button>
            )}
          </p>
        )}

        <PostcardSlot section="food" country={country || undefined} />

        <div className="mt-6">
          {loading ? (
            <FoodGridLoading />
          ) : error ? (
            <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground" role="alert">
              We could not load the listings just now. Please refresh the page.
            </p>
          ) : all.length === 0 ? (
            <FoodEmpty title={emptyTitle}>
              Every listing here comes from a real business and is checked by our team first. Yours could be the first.
            </FoodEmpty>
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Nothing matches those filters yet. Try fewer of them.</p>
          ) : (
            <FoodGrid items={shown} />
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default FoodDirectory;
