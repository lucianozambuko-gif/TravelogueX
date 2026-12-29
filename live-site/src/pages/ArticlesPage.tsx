import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PenLine, Play, Presentation, Search } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SpotlightSlot, StampSlot } from "@/components/ads/AdSlots";
import { ArticleGrid } from "@/components/articles/ArticleCard";
import { useArticleCategories, useArticleCountries, useArticleSearch, type ArticleFilters } from "@/hooks/useArticles";

const PAGE_SIZE = 12;
const SORTS = [
  { value: "recent", label: "Newest first" },
  { value: "popular", label: "Most popular" },
  { value: "oldest", label: "Oldest first" },
  { value: "alpha", label: "A to Z" },
];
const KINDS = [
  { value: undefined, label: "Everything" },
  { value: "text", label: "Written stories" },
  { value: "slides", label: "Slide shows" },
  { value: "video", label: "Videos" },
  { value: "live", label: "Live streams" },
] as const;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ALL = "all";

const Shelf = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-10">
    <h2 className="mb-4 font-display text-2xl font-bold">{title}</h2>
    {children}
  </section>
);

/** /travel-stories: search and browse articles written by members. */
const ArticlesPage = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const uuid = (key: string) => { const v = params.get(key); return v && UUID.test(v) ? v : undefined; };
  const author = uuid("author");
  const category = uuid("category");
  const country = params.get("country") ?? undefined;
  const sort = SORTS.some((s) => s.value === params.get("sort")) ? (params.get("sort") as ArticleFilters["sort"]) : "recent";
  const kind = KINDS.find((k) => k.value && k.value === params.get("kind"))?.value;
  const page = Math.max(1, Math.min(500, Math.floor(Number(params.get("page"))) || 1));
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const { data: categories = [] } = useArticleCategories();
  const { data: countries = [] } = useArticleCountries();
  const results = useArticleSearch({ q, author, category, country, kind, sort, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const filtered = !!(q || author || category || country || kind);
  const featured = useArticleSearch({ featured: true, limit: 3 }, !filtered && page === 1);

  const update = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  };
  const submit = (e: FormEvent) => { e.preventDefault(); update("q", text.trim()); };

  const items = results.data ?? [];
  const total = Number(items[0]?.total ?? 0);
  const pages = Math.ceil(total / PAGE_SIZE);
  const authorName = author ? items[0]?.author_name : undefined;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageBanner
        image="/images/castle.jpg"
        kicker="Read, watch, join live"
        title="Travel Stories by people who went there"
        subtitle="Places, food, culture and practical tips, in words, slide shows, videos and live streams from TravelogueX members."
      >
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild className="gap-2 bg-accent text-accent-foreground hover:bg-gold-dark">
            <Link to="/travel-stories/write"><PenLine className="h-4 w-4" /> Write a story</Link>
          </Button>
          <Button asChild variant="outline" className="gap-2 border-white/60 bg-black/30 text-white hover:bg-black/50 hover:text-white">
            <Link to="/travel-stories/write?type=slides"><Presentation className="h-4 w-4" /> Make a slide show</Link>
          </Button>
          <Button asChild variant="outline" className="gap-2 border-white/60 bg-black/30 text-white hover:bg-black/50 hover:text-white">
            <Link to="/travel-stories/write?type=video"><Play className="h-4 w-4" /> Share a video or live stream</Link>
          </Button>
        </div>
      </PageBanner>
      <StampSlot section="articles" country={country} />

      <main className="container flex-1 py-8">
        <div role="group" aria-label="What to show" className="mb-4 flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <Button key={k.label} size="sm" variant={k.value === kind ? "default" : "outline"} aria-pressed={k.value === kind} onClick={() => update("kind", k.value)}>
              {k.label}
            </Button>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_repeat(3,11rem)]">
          <form onSubmit={submit} className="flex gap-2">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by title, place or author" aria-label="Search stories" maxLength={100} />
            <Button type="submit" variant="outline" size="icon" className="shrink-0" aria-label="Search"><Search className="h-4 w-4" /></Button>
          </form>
          <Select value={category ?? ALL} onValueChange={(v) => update("category", v === ALL ? undefined : v)}>
            <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {categories.filter((c) => c.active || c.id === category).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={country ?? ALL} onValueChange={(v) => update("country", v === ALL ? undefined : v)}>
            <SelectTrigger aria-label="Country"><SelectValue placeholder={country} /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All countries</SelectItem>
              {country && !countries.some((c) => c.country === country) && <SelectItem value={country}>{country}</SelectItem>}
              {countries.map((c) => <SelectItem key={c.country} value={c.country}>{c.country} ({c.articles})</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(v) => update("sort", v === "recent" ? undefined : v)}>
            <SelectTrigger aria-label="Sort by"><SelectValue /></SelectTrigger>
            <SelectContent>{SORTS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        <SpotlightSlot section="articles" country={country} />

        {!!featured.data?.length && !filtered && page === 1 && <Shelf title="Picked by our team"><ArticleGrid articles={featured.data} /></Shelf>}

        <Shelf title={authorName ? `Stories by ${authorName}` : filtered ? `${total} ${total === 1 ? "story" : "stories"} found` : "All stories"}>
          {results.isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-80 rounded-lg" />)}</div>
          ) : results.error ? (
            <p className="py-12 text-center text-sm text-muted-foreground">The stories couldn't be loaded. Please try again in a minute.</p>
          ) : items.length ? (
            <ArticleGrid articles={items} />
          ) : filtered || page > 1 ? (
            <div className="rounded-lg border border-border bg-card py-12 text-center">
              <p className="text-sm text-muted-foreground">No stories match this search.</p>
              <Button asChild variant="outline" className="mt-4"><Link to="/travel-stories">Show all stories</Link></Button>
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-card px-4 py-12 text-center">
              <p className="font-display text-lg font-semibold">Be the first to post one</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Tell other travellers about a place you know. Posting comes with every plan and with the free week.</p>
              <Button asChild className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark"><Link to="/travel-stories/write">Write a story</Link></Button>
            </div>
          )}
        </Shelf>

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</Button>
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => update("page", String(page + 1))}>Next</Button>
          </nav>
        )}
      </main>
      <SiteFooter />
    </div>
  );
};

export default ArticlesPage;
