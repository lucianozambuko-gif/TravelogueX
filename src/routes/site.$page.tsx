import { createFileRoute, notFound } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { live } from "@/components/site/links";
import { SpotlightJourney, StampRail } from "@/components/ads/LiveAds";

const pages: Record<string, { title: string; path: string; intro: string }> = {
  search: {
    title: "Search Trips",
    path: "/search",
    intro: "Search documented trips shared by TravelogueX members.",
  },
  "ai-trip-builder": {
    title: "AI Trip Builder",
    path: "/ai-trip-builder",
    intro: "Design a custom itinerary with the help of AI.",
  },
  members: {
    title: "Members",
    path: "/directory",
    intro: "Browse the TravelogueX member directory.",
  },
  leaderboard: {
    title: "Leaderboard",
    path: "/leaderboard",
    intro: "See the most active TravelogueX members.",
  },
  dashboard: {
    title: "Dashboard",
    path: "/dashboard",
    intro: "Your personal TravelogueX space for trips and activity.",
  },
  messages: { title: "Messages", path: "/messages", intro: "Talk with other TravelogueX members." },
};

export const Route = createFileRoute("/site/$page")({
  loader: ({ params }) => {
    const p = pages[params.page];
    if (!p) throw notFound();
    return p;
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.title ?? "Page"} — TravelogueX sample` }],
  }),
  component: SamplePage,
  notFoundComponent: () => <div className="p-10 text-center">Page not found</div>,
  errorComponent: () => <div className="p-10 text-center">Something went wrong</div>,
});

function SamplePage() {
  const p = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <StampRail section="home" />
      <SpotlightJourney section="home" />
      <section className="food-container py-14 text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-primary">
          Ad placement preview
        </p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">{p.title}</h1>
        <p className="mx-auto mt-4 max-w-xl text-muted-foreground">{p.intro}</p>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
          This sample shows where ads would sit on this page. The page itself works only on the real
          website.
        </p>
        <a
          href={live(p.path)}
          className="mt-6 inline-flex rounded-md border border-border px-5 py-2.5 font-medium hover:text-primary"
        >
          Open the real {p.title} page
        </a>
      </section>
      <SpotlightJourney section="home" index={1} />
      <SiteFooter />
    </div>
  );
}
