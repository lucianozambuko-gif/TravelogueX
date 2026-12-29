import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { adIsRunning, adPriceCents, rand, safeUrl, type AdPackage, type MyAd } from "@/lib/ads";
import { countWords, readingMinutes } from "@/lib/articles";
import { SHARE_CHANNELS, shareHref } from "@/lib/sharing";
import { shouldLoadTravelpayouts } from "@/lib/travelpayouts";
import { missingForReview } from "@/components/ads/AdEditor";
import { missingToPublish, type ArticleDraft } from "@/pages/ArticleEditorPage";
import { ALL_SECTIONS } from "@/components/dashboard/DashboardSidebar";
import { hiddenSectionsFor, PORTAL_IDS } from "@/lib/portalView";
import { cleanLinks, cleanPagePath } from "../../../supabase/functions/_shared/helpGuide";
import { GET } from "../../../api/preview";

const read = (p: string) => readFileSync(p, "utf8");

describe("advertising", () => {
  const pkg = { monthly_cents: 29900, annual_cents: 299000, weekly_cents: 11900, click_cents: 300 } as AdPackage;
  const ad = (over: Partial<MyAd>) =>
    ({ status: "active", ends_at: new Date(2000).toISOString(), billing_model: "monthly", click_budget: 0, clicks_used: 0, ...over }) as MyAd;

  it("prices each way of paying, never below the smallest order", () => {
    expect(adPriceCents(pkg, "monthly", 4, 500, 29900)).toBe(29900);
    expect(adPriceCents(pkg, "annual", 4, 500, 29900)).toBe(299000);
    expect(adPriceCents(pkg, "campaign", 4, 500, 29900)).toBe(47600);
    expect(adPriceCents(pkg, "campaign", 1, 500, 29900)).toBe(29900);
    expect(adPriceCents(pkg, "clicks", 4, 500, 29900)).toBe(150000);
    expect(rand(29900)).toBe("R299");
  });
  it("knows when an ad is still running", () => {
    expect(adIsRunning(ad({}), 1000)).toBe(true);
    expect(adIsRunning(ad({}), 3000)).toBe(false);
    expect(adIsRunning(ad({ status: "approved" }), 1000)).toBe(false);
    expect(adIsRunning(ad({ billing_model: "clicks", click_budget: 100, clicks_used: 100 }), 1000)).toBe(false);
  });
  it("only links to https addresses", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a");
    for (const bad of ["http://example.com", "javascript:alert(1)", "example.com", ""]) expect(safeUrl(bad)).toBeNull();
  });
  it("says what an ad still needs before it can be checked", () => {
    const full = { company_name: "Bay Boats", title: "Two days", body: "", cta_label: "", link_url: "https://example.com", destination: "", country: "", image_path: "a.jpg", logo_path: null };
    expect(missingForReview(full)).toEqual([]);
    expect(missingForReview({ ...full, link_url: "example.com", image_path: null })).toHaveLength(2);
  });
});

describe("Travel Stories", () => {
  it("counts words the way the database does", () => {
    expect(countWords("## Hello **big** world")).toBe(3);
    expect(countWords("[the site](https://example.com/a) - ok")).toBe(3);
    expect(countWords("  ")).toBe(0);
    expect(readingMinutes(50)).toBe(1);
  });
  it("lists what is missing before publishing", () => {
    const draft: ArticleDraft = { kind: "text", look: "classic", slides: [], video: "", liveAt: "", title: "A week in Durban", body: "word ".repeat(60), destination: "Durban", country: "South Africa", category: "x", tags: "", cover: "c.jpg", likes: false, comments: false, sharing: false };
    expect(missingToPublish(draft)).toEqual([]);
    expect(missingToPublish({ ...draft, body: "too short", cover: null })).toHaveLength(2);
    expect(missingToPublish({ ...draft, body: "word ".repeat(1501) })).toHaveLength(1);
  });
});

describe("sharing", () => {
  it("escapes the message and link for every channel", () => {
    for (const c of SHARE_CHANNELS) {
      const href = shareHref(c.id, "https://traveloguex.com/trip/1?a=b&c=d", "Sun & sea", "Trip");
      expect(href).toContain(encodeURIComponent("https://traveloguex.com/trip/1?a=b&c=d"));
      expect(href).not.toContain("Sun & sea");
    }
  });
});

describe("everything is linked", () => {
  it("gives all four portals stories and advertising", () => {
    const ids = ALL_SECTIONS.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(["articles", "advertising"]));
    for (const p of PORTAL_IDS) {
      for (const s of ["articles", "advertising"]) expect(hiddenSectionsFor(p, 0)).not.toContain(s);
    }
  });
  it("has a route and a menu or footer link for each new page", () => {
    const app = read("src/App.tsx");
    const menus = read("src/components/SiteHeader.tsx") + read("src/components/SiteFooter.tsx");
    for (const p of ["/discover", "/travel-stories", "/advertise"]) {
      expect(app).toContain(`path="${p}"`);
      expect(menus).toContain(p);
    }
  });
  it("keeps the partner script off the story editor, in both places that load it", () => {
    expect(shouldLoadTravelpayouts("/travel-stories/write")).toBe(false);
    expect(shouldLoadTravelpayouts("/travel-stories/durban")).toBe(true);
    expect(read("index.html")).toContain('"/travel-stories/write"');
  });
  it("lets the help assistant link to the new pages", () => {
    expect(cleanLinks(["/advertise", "/dashboard?section=articles", "/travel-stories"])).toHaveLength(3);
    expect(cleanPagePath("/travel-stories/a-week-in-durban-1a2b3c")).toBe("/travel-stories/…");
    expect(cleanPagePath("/travel-stories/write")).toBe("/travel-stories/write");
  });
});

describe("link previews", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const ask = async (query: string) => (await GET(new Request(`https://example.com/api/preview?${query}`))).text();
  const stub = (data: unknown[]) => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://db.example.com");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(data)));
    vi.stubGlobal("fetch", fetchMock);
    // The test browser (jsdom) has no AbortSignal.timeout; Node and Vercel do.
    vi.stubGlobal("AbortSignal", { timeout: () => undefined });
    return fetchMock;
  };

  it("shows a story's own title and photo, with its text escaped", async () => {
    stub([{ title: 'Durban "by" <b>bike</b>', excerpt: "Along the beachfront", cover_path: "u/p.jpg" }]);
    const html = await ask("kind=article&id=durban-by-bike-1a2b3c");
    expect(html).toContain('og:title" content="Durban &quot;by&quot; &lt;b&gt;bike&lt;/b&gt;"');
    expect(html).toContain("/storage/v1/object/public/article-photos/u/p.jpg");
    expect(html).not.toContain("<b>bike");
  });
  it("falls back to the general card, and never looks up a malformed id", async () => {
    const fetchMock = stub([]);
    expect(await ask("kind=trip&id=1%26select=*")).toContain('og:title" content="TravelogueX"');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await ask("kind=trip&id=11111111-1111-1111-1111-111111111111")).toContain('og:title" content="TravelogueX"');
  });
  it("sends link readers to the preview before the catch-all", () => {
    const { rewrites } = JSON.parse(read("vercel.json"));
    expect(rewrites.at(-1).destination).toBe("/index.html");
    const bots = new RegExp(`^${rewrites[0].has[0].value}$`);
    expect(bots.test("WhatsApp/2.23.20.0")).toBe(true);
    expect(bots.test("facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)")).toBe(true);
    expect(bots.test("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBe(false);
  });
});
