import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, HandHeart } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { StampSlot, TakeoverSlot } from "@/components/ads/AdSlots";
import { ArticleGrid } from "@/components/articles/ArticleCard";
import { useAuth } from "@/contexts/AuthContext";
import { useArticleSearch } from "@/hooks/useArticles";
import { PORTALS } from "@/lib/portals";

const REASONS = [
  { title: "Document every journey", text: "Give your trips a lasting home, with the route, the costs and the practical details, not just the highlights.", image: "/images/discover/journal.webp", to: "/trip/new", action: "Share a trip" },
  { title: "Discover authentic places", text: "Read trips that people really made, and articles about the places they know best.", image: "/images/hd/halong-boats-tile.webp", to: "/search", action: "Search trips" },
  { title: "Connect with real travellers", text: "Find people who have been where you're going, and ask them.", image: "/images/discover/village.webp", to: "/directory", action: "Meet the members" },
  { title: "Plan smarter with AI", text: "Turn an idea into a day-by-day plan. Your first two full plans are free.", image: "/images/discover/lake.webp", to: "/ai-trip-builder", action: "Plan a trip" },
];

const LEARNED = [
  "Write down the details that make a trip useful to someone else.",
  "Learn from what other travellers got right and wrong.",
  "Ask people and travel professionals who know the place.",
  "Keep your tickets, bookings and plans in one place.",
];

const QUESTIONS = [
  { q: "Where do I start?", a: <>Search the trips or read the <Link to="/travel-articles" className="text-accent hover:underline">travel articles</Link> without an account. When you want to like, save, comment or share a trip of your own, register free.</> },
  { q: "What do I get when I pay?", a: <>Full day-by-day itineraries, whole articles, private messages and more AI plans. Every new member gets a free week first, and no plan renews on its own. <Link to="/subscription" className="text-accent hover:underline">See the plans and prices</Link>.</> },
  { q: "Can I earn from what I know?", a: <>Yes. Any member with a plan can offer advice at their own rate, travel agents can send quotes, and bloggers can join the partner programme. Members pay each other directly; TravelogueX takes no fee. <Link to="/portals" className="text-accent hover:underline">Compare the four portals</Link>.</> },
  { q: "Can I promote my business here?", a: <>You can <Link to="/dashboard?section=listings" className="text-accent hover:underline">list your stays, tours and offers</Link>, or <Link to="/advertise" className="text-accent hover:underline">run an ad</Link> on the pages where it fits.</> },
];

const Gold = ({ to, children }: { to: string; children: ReactNode }) => (
  <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-gold-dark"><Link to={to}>{children}</Link></Button>
);

/** /discover: what TravelogueX is and where to go next. */
const DiscoverPage = () => {
  const { user } = useAuth();
  const { data: articles = [] } = useArticleSearch({ sort: "popular", limit: 3 });

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="relative isolate overflow-hidden">
          <img src="/images/discover/lake.webp" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_50%]" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[hsl(210,25%,8%)]/95 via-[hsl(210,25%,8%)]/65 to-[hsl(210,25%,8%)]/10" />
          <div className="container flex min-h-[480px] flex-col justify-center py-14 text-white md:min-h-[560px]">
            <h1 className="max-w-2xl font-display text-4xl font-bold leading-tight md:text-6xl">Your journeys are knowledge worth sharing.</h1>
            <p className="mt-5 max-w-lg text-base text-white/85 md:text-lg">
              TravelogueX is where travellers write down what they learned, find people who've been there, and plan what comes next.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Gold to="/search">Explore trips</Gold>
              <Button asChild size="lg" variant="outline" className="border-white/70 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to={user ? "/dashboard" : "/register"}>{user ? "Go to my dashboard" : "Join free"}</Link>
              </Button>
            </div>
          </div>
        </section>
        <StampSlot section="discover" />

        <section className="container py-14">
          <h2 className="max-w-xl font-display text-3xl font-bold md:text-4xl">Four things you can do here</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {REASONS.map((r) => (
              <Link key={r.title} to={r.to} className="group flex flex-col">
                <div className="aspect-[4/3] overflow-hidden rounded-lg">
                  <img src={r.image} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
                <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm font-medium text-accent group-hover:underline">{r.action} <ArrowRight className="h-4 w-4" /></span>
              </Link>
            ))}
          </div>
        </section>

        <section className="border-y border-border bg-card">
          <div className="container grid items-center gap-10 py-14 md:grid-cols-2">
            <img src="/images/discover/journal.webp" alt="A travel journal beside a coastal view" loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
            <div>
              <h2 className="font-display text-3xl font-bold md:text-4xl">From "I've been there" to "here's what I learned"</h2>
              <ul className="mt-6 space-y-3">
                {LEARNED.map((l) => <li key={l} className="flex gap-3 text-sm md:text-base"><Check className="mt-1 h-4 w-4 shrink-0 text-accent" /> {l}</li>)}
              </ul>
              <Button asChild variant="outline" className="mt-7"><Link to="/about">About TravelogueX</Link></Button>
            </div>
          </div>
        </section>

        {articles.length > 0 && (
          <section className="container py-14">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-3xl font-bold md:text-4xl">Articles members are reading</h2>
              <Link to="/travel-articles" className="text-sm font-medium text-accent hover:underline">All articles</Link>
            </div>
            <ArticleGrid articles={articles} />
          </section>
        )}

        <TakeoverSlot section="discover" />

        <section className="container py-14">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Find your place</h2>
          <p className="mt-3 max-w-xl text-muted-foreground">Everyone joins through one of four portals. Yours decides your tools and how you can earn.</p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PORTALS.map((p) => (
              <Link key={p.id} to="/portals" className="group border-t border-border pt-5">
                <p.icon className="h-6 w-6" style={{ color: p.color }} />
                <h3 className="mt-3 font-display text-lg font-semibold group-hover:text-accent">{p.name}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{p.tagline}</p>
              </Link>
            ))}
          </div>
          <div className="mt-12 grid overflow-hidden rounded-lg border border-border bg-card md:grid-cols-[18rem_minmax(0,1fr)]">
            <img src="/images/discover/village.webp" alt="Two travellers walking through a village" loading="lazy" className="h-56 w-full object-cover md:h-full" />
            <div className="p-6 md:p-8">
              <h3 className="flex items-center gap-2 font-display text-2xl font-bold"><HandHeart className="h-6 w-6 text-accent" /> Travel that pays the village</h3>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Homestays, tours and food projects run by local people, where the income stays in the community. Our team checks every listing.
              </p>
              <Button asChild variant="outline" className="mt-5"><Link to="/community-tourism">Find a community-based tourism</Link></Button>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-card">
          <div className="container grid gap-8 py-14 md:grid-cols-[1fr_1.4fr]">
            <h2 className="font-display text-3xl font-bold md:text-4xl">Good to know before you begin</h2>
            <Accordion type="single" collapsible>
              {QUESTIONS.map(({ q, a }) => (
                <AccordionItem key={q} value={q}>
                  <AccordionTrigger className="text-left">{q}</AccordionTrigger>
                  <AccordionContent className="leading-relaxed text-muted-foreground">{a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>

        <section className="relative isolate overflow-hidden">
          <img src="/images/halong.jpg" alt="" loading="lazy" className="absolute inset-0 -z-20 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-[hsl(210,25%,8%)]/70" />
          <div className="container py-16 text-center text-white">
            <h2 className="font-display text-3xl font-bold md:text-5xl">Your next journey starts here</h2>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Gold to={user ? "/trip/new" : "/register"}>{user ? "Share a trip" : "Register free"}</Gold>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default DiscoverPage;
