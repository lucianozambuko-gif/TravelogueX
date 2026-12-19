import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@/companion/router";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Plus, Sparkles, ChevronDown, Stamp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { safeUrl, type LiveAd } from "@/companion/lib/ads";
import { photos } from "@/companion/components/food/catalog";

const EX = "example-";
const ex = (
  id: string,
  format: string,
  company_name: string,
  title: string,
  body: string,
  image_url: string | null,
  destination: string,
  cta_label = "Discover",
): LiveAd => ({
  id: EX + id,
  format,
  company_name,
  title,
  body,
  image_url,
  destination,
  cta_label,
  link_url: "",
  logo_url: null,
  category: "",
  placement_key: "",
  tier: "",
});
/** Clearly labelled sample ads, shown only where no advertiser has booked the slot yet. */
const examples: LiveAd[] = [
  ex(
    "s1",
    "stamp",
    "Garden House Stays",
    "Slow mornings in a garden suite",
    "Boutique rooms ten minutes from the old town.",
    photos.restaurant,
    "Lisbon, Portugal",
    "See rooms",
  ),
  ex(
    "s2",
    "stamp",
    "Riverbend Wine Terrace",
    "Cellar tour and terrace tasting",
    "Three valley wines, local cheese and a view.",
    photos.vineyard,
    "Douro Valley",
    "Book a tasting",
  ),
  ex(
    "s3",
    "stamp",
    "Tuscany Kitchen Stories",
    "Hand-made pasta class",
    "Cook with a local family, then eat together.",
    photos.cooking,
    "Tuscany, Italy",
    "Join a class",
  ),
  ex(
    "s4",
    "stamp",
    "Trail & Table",
    "Market walk with a local guide",
    "Taste twelve street-food stops in one morning.",
    photos.market,
    "George Town, Malaysia",
    "Reserve",
  ),
  ex(
    "p1",
    "postcard",
    "The Olive Courtyard",
    "Sunset dinner on the olive terrace",
    "Five courses from our own grove, overlooking the bay.",
    photos.table,
    "Palermo, Sicily",
    "Book a table",
  ),
  ex(
    "p2",
    "postcard",
    "Maize & Garden Collective",
    "Cook with a village kitchen",
    "Community-led cooking day; income stays in the village.",
    photos.community,
    "Oaxaca, Mexico",
    "Learn more",
  ),
  ex(
    "sp",
    "spotlight",
    "Riverbend Wine Terrace",
    "Harvest season in the Douro Valley",
    "Grape picking, cellar dinners and river views, September to October.",
    photos.vineyard,
    "Douro Valley, Portugal",
    "Plan your visit",
  ),
  ex(
    "sp2",
    "spotlight",
    "Maize & Garden Collective",
    "Cook with a village kitchen in Oaxaca",
    "A community-led cooking day where the income stays in the village.",
    photos.community,
    "Oaxaca, Mexico",
    "Learn more",
  ),
  ex(
    "tk",
    "takeover",
    "Visit Sicily Coast",
    "Sicily, one table at a time",
    "Markets at dawn, long lunches and fishing-village dinners. Discover the island's food trail.",
    photos.table,
    "Sicily, Italy",
    "Explore the trail",
  ),
];
const isExample = (ad: LiveAd) => ad.id.startsWith(EX);
const exampleById = (id: string) => examples.find((a) => a.id === EX + id) as LiveAd;
function withExamples(real: LiveAd[], formats: string[], max: number) {
  const r = real.filter((a) => formats.includes(a.format));
  return r.length
    ? r.slice(0, max)
    : examples.filter((a) => formats.includes(a.format)).slice(0, max);
}

export type AdSection = "home" | "food" | "subscription" | "advertise";

function useLiveAds(section: AdSection, limit: number) {
  return useQuery({
    queryKey: ["live-ads", section, limit],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_live_ads", {
        p_section: section,
        p_limit: limit,
      });
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 60_000,
  });
}

function useImpressions(ads: LiveAd[]) {
  useEffect(() => {
    for (const ad of ads) {
      if (isExample(ad)) continue;
      const key = `tx-ad-seen-${ad.id}`;
      if (sessionStorage.getItem(key)) continue;
      sessionStorage.setItem(key, "1");
      void supabase
        .rpc("record_ad_event", { p_campaign: ad.id, p_kind: "impression" })
        .then(() => undefined);
    }
  }, [ads]);
}

function openAd(ad: LiveAd) {
  if (isExample(ad)) {
    window.location.assign("/advertise");
    return;
  }
  const url = safeUrl(ad.link_url);
  void supabase
    .rpc("record_ad_event", { p_campaign: ad.id, p_kind: "click" })
    .then(() => undefined);
  if (url) window.open(url, "_blank", "noopener,noreferrer");
}

function Initials({ name }: { name: string }) {
  return (
    <span className="font-serif text-lg font-bold text-primary">
      {name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}

/** Postcard detail shown when a stamp is opened. */
export function PostcardView({ ad, onVisit }: { ad: LiveAd; onVisit?: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-md border border-primary/30 bg-cream text-cream-foreground">
      {ad.image_url && (
        <img src={ad.image_url} alt={ad.title} className="aspect-[3/2] w-full object-cover" />
      )}
      <div className="grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cream-foreground/60">
            {isExample(ad) ? "Example ad · " : "Sponsored · "}
            {ad.company_name}
            {ad.destination ? ` · ${ad.destination}` : ""}
          </p>
          <h3 className="mt-2 font-serif text-2xl font-bold">{ad.title}</h3>
          {ad.body && (
            <p className="mt-2 text-sm leading-relaxed text-cream-foreground/80">{ad.body}</p>
          )}
        </div>
        <div className="hidden w-20 sm:block">
          <div className="tx-stamp tx-stamp-mini grid place-items-center bg-background p-1.5">
            {ad.logo_url ? (
              <img src={ad.logo_url} alt="" className="h-full w-full object-contain" />
            ) : (
              <Initials name={ad.company_name} />
            )}
          </div>
          <div className="tx-postmark mt-2 h-6 w-full rounded-sm" />
        </div>
      </div>
      {onVisit && (
        <div className="px-5 pb-5">
          <Button onClick={onVisit}>
            {isExample(ad) ? "Advertise like this" : ad.cta_label || "Discover"} <ExternalLink />
          </Button>
        </div>
      )}
    </div>
  );
}

/** Passport Stamps: small collectible seals; tap opens a postcard. Unobtrusive, but distinct. */
export function StampRail({
  section,
  title = "Stamped by our travel partners",
}: {
  section: AdSection;
  title?: string;
}) {
  const { data = [] } = useLiveAds(section, 6);
  const real = data;
  const stamps = (real.length ? real : examples.filter((a) => a.format === "stamp")).slice(0, 4);
  const [open, setOpen] = useState<LiveAd | null>(null);
  useImpressions(stamps);
  return (
    <section aria-label="Sponsored partner stamps" className="border-y border-border bg-card/40">
      <div className="food-container flex items-center gap-4 overflow-x-auto py-4">
        <div className="hidden shrink-0 sm:block">
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
            <Stamp className="h-3.5 w-3.5" /> Partner stamps
          </p>
          <p className="mt-1 max-w-[11rem] text-xs text-muted-foreground">{title}</p>
        </div>
        <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.2em] text-primary sm:hidden">
          Sponsored
        </span>
        <ul className="flex shrink-0 items-center gap-3">
          {stamps.map((ad, i) => (
            <li key={ad.id}>
              <button
                type="button"
                onClick={() => setOpen(ad)}
                aria-label={`${isExample(ad) ? "Example ad" : "Sponsored"}: ${ad.company_name} — ${ad.title}`}
                title={`${ad.company_name} · Sponsored`}
                className="tx-stamp-btn block"
                style={{ transform: `rotate(${((i % 3) - 1) * 3}deg)` }}
              >
                <span className="tx-stamp tx-stamp-size grid place-items-center bg-cream p-1.5 shadow-[var(--shadow-gold)]">
                  {ad.logo_url ? (
                    <img src={ad.logo_url} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <Initials name={ad.company_name} />
                  )}
                </span>
              </button>
            </li>
          ))}
          <li>
            <Link
              to="/advertise"
              className="tx-stamp-btn block"
              aria-label="Your brand here: advertise on TravelogueX"
            >
              <span className="tx-stamp tx-stamp-size grid place-items-center border-2 border-dashed border-primary/50 bg-background text-center text-[9px] font-semibold uppercase leading-tight text-primary">
                <span>
                  <Plus className="mx-auto mb-0.5 h-4 w-4" />
                  Your
                  <br />
                  stamp
                </span>
              </span>
            </Link>
          </li>
        </ul>
        <p className="ml-auto hidden shrink-0 text-[10px] text-muted-foreground lg:block">
          Sponsored · ads never change member ratings
        </p>
      </div>
      <Dialog open={Boolean(open)} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {open && (
            <>
              <DialogTitle className="sr-only">{open.title}</DialogTitle>
              <DialogDescription className="sr-only">
                Sponsored postcard from {open.company_name}
              </DialogDescription>
              <PostcardView ad={open} onVisit={() => openAd(open)} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

/** Postcards placed inside related content. Renders nothing when no partner has booked it. */
export function PostcardSlot({ section }: { section: AdSection }) {
  const { data = [] } = useLiveAds(section, 6);
  const cards = withExamples(data, ["postcard"], 2);
  useImpressions(cards);
  if (!cards.length) return null;
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {cards.map((ad) => (
        <button
          key={ad.id}
          type="button"
          onClick={() => openAd(ad)}
          className="food-item text-left -rotate-[0.6deg] transition hover:rotate-0"
          aria-label={`${isExample(ad) ? "Example" : "Sponsored"} postcard: ${ad.title}`}
        >
          <PostcardView ad={ad} />
        </button>
      ))}
    </div>
  );
}

/** Spotlight Journey: one slim strip that expands into a showcase on tap. */
export function SpotlightJourney({
  section,
  index = 0,
  ad: forcedAd,
  label,
}: {
  section: AdSection;
  index?: number;
  ad?: LiveAd;
  label?: string;
}) {
  const { data = [] } = useLiveAds(section, 6);
  const ad = forcedAd ?? withExamples(data, ["spotlight", "postcard", "takeover"], 2)[index];
  const [expanded, setExpanded] = useState(false);
  useImpressions(ad ? [ad] : []);
  if (!ad) return null;
  return (
    <section aria-label="Sponsored spotlight" className="food-container my-8">
      {label && (
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {label}
        </p>
      )}
      <div className="overflow-hidden rounded-lg border border-primary/30 bg-card shadow-[var(--shadow-gold)]">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3 text-left"
        >
          <span className="tx-stamp tx-stamp-mini grid place-items-center bg-cream p-1.5">
            {ad.logo_url ? (
              <img src={ad.logo_url} alt="" className="h-full w-full object-contain" />
            ) : (
              <Initials name={ad.company_name} />
            )}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-3 w-3" /> Spotlight journey ·{" "}
              {isExample(ad) ? "Example ad" : "Sponsored"}
            </span>
            <span className="block truncate font-serif text-lg">{ad.title}</span>
          </span>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-primary transition ${expanded ? "rotate-180" : ""}`}
          />
        </button>
        {expanded && (
          <div className="grid gap-5 border-t border-border p-4 md:grid-cols-[1.4fr_1fr]">
            {ad.image_url && (
              <img
                src={ad.image_url}
                alt={ad.title}
                className="aspect-[16/7] w-full rounded object-cover"
              />
            )}
            <div>
              <p className="text-sm text-muted-foreground">
                {ad.company_name}
                {ad.destination ? ` · ${ad.destination}` : ""}
              </p>
              {ad.body && <p className="mt-3 text-sm leading-relaxed">{ad.body}</p>}
              <Button className="mt-4" onClick={() => openAd(ad)}>
                {isExample(ad) ? "Advertise like this" : ad.cta_label || "Discover"}{" "}
                <ExternalLink />
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/** Destination Takeover: one exclusive branded section. */
export function DestinationTakeover({
  section,
  ad: forcedAd,
  label,
}: {
  section: AdSection;
  ad?: LiveAd;
  label?: string;
}) {
  const { data = [] } = useLiveAds(section, 6);
  const ad = forcedAd ?? withExamples(data, ["takeover"], 1)[0];
  useImpressions(ad ? [ad] : []);
  if (!ad) return null;
  return (
    <section
      aria-label="Sponsored destination takeover"
      className="relative isolate my-10 overflow-hidden"
    >
      {ad.image_url && (
        <img
          src={ad.image_url}
          alt={ad.title}
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-overlay/95 via-overlay/70 to-overlay/10" />
      <div className="food-container py-14">
        <p
          className={
            label
              ? "text-[10px] font-semibold uppercase tracking-[0.25em] text-primary"
              : "mt-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-primary"
          }
        >
          {label ? `${label} — ` : ""}Destination partner ·{" "}
          {isExample(ad) ? "Example ad" : "Sponsored"} · {ad.company_name}
        </p>
        <h2 className="mt-3 max-w-xl text-3xl font-bold md:text-4xl">{ad.title}</h2>
        {ad.body && (
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-foreground/90">{ad.body}</p>
        )}
        <Button className="mt-6" onClick={() => openAd(ad)}>
          {isExample(ad) ? "Advertise like this" : ad.cta_label || "Discover"} <ExternalLink />
        </Button>
      </div>
    </section>
  );
}

type FormatFact = {
  n: number;
  name: string;
  what: string;
  where: string;
  size: string;
  tap: string;
  from: string;
  prices?: [string, string][];
};

function FormatRow({ fact, children }: { fact: FormatFact; children: ReactNode }) {
  return (
    <article className="grid min-w-0 grid-cols-1 gap-5 rounded-lg border border-border bg-card p-4 sm:p-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <div className="min-w-0">
        <p className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary font-serif text-lg font-bold text-primary-foreground">
            {fact.n}
          </span>
          <span className="font-serif text-2xl font-bold">{fact.name}</span>
        </p>
        <p className="mt-3 text-sm leading-relaxed">{fact.what}</p>
        <dl className="mt-4 space-y-2 text-sm">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
              Where it shows
            </dt>
            <dd className="text-muted-foreground">{fact.where}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
              Size
            </dt>
            <dd className="text-muted-foreground">{fact.size}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
              When tapped
            </dt>
            <dd className="text-muted-foreground">{fact.tap}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
              Prices
            </dt>
            <dd>
              <table className="mt-1 w-full text-sm">
                <tbody>
                  {(fact.prices ?? []).map(([k, v]) => (
                    <tr key={k} className="border-b border-border/60 last:border-0">
                      <td className="py-1 pr-3 text-muted-foreground">{k}</td>
                      <td className="py-1 text-right font-semibold">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-muted-foreground">
                EUR, before tax · minimum order €15
              </p>
            </dd>
          </div>
        </dl>
      </div>
      <div className="min-w-0 rounded-md border border-dashed border-primary/40 bg-background p-3 sm:p-5">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          Live example · try it
        </p>
        {children}
      </div>
    </article>
  );
}

/** One clearly explained, working example of every ad format, for the advertising page. */
export function FormatShowcase() {
  const stamp = exampleById("s1");
  const postcard = exampleById("p1");
  const spotlight = exampleById("sp");
  const takeover = exampleById("tk");
  const [open, setOpen] = useState<LiveAd | null>(null);
  return (
    <>
      <section aria-label="One example of every ad format" className="food-container food-section">
        <h2 className="text-3xl font-bold">The four ad types, explained</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Each one is shown at its real size, exactly as travellers see it. Tap the examples to see
          what happens.
        </p>
        <div className="mt-8 space-y-6">
          <FormatRow
            fact={{
              n: 1,
              name: "Passport Stamp",
              what: "Your logo as a small collectible stamp. It is the smallest and cheapest ad.",
              where:
                "In the \u201cPartner stamps\u201d strip near the top of pages (up to 4 stamps per page).",
              size: "Double a real postage stamp.",
              tap: "It opens into a large postcard with your photo, text and link.",
              from: "From €15 / month",
              prices: [
                ["Monthly", "€15 / month"],
                ["Annual (12 months for 10)", "€150 / year"],
                ["One-off campaign (1–52 weeks)", "€6 / week"],
                ["Pay per click (from 100 clicks)", "€0.15 / click"],
              ],
            }}
          >
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[auto_auto_minmax(0,1fr)]">
              <div className="text-center">
                <p className="mb-2 text-xs font-semibold">Before: on the page</p>
                <button
                  type="button"
                  onClick={() => setOpen(stamp)}
                  className="tx-stamp-btn mx-auto block rounded-sm ring-2 ring-primary/60 ring-offset-4 ring-offset-background"
                  aria-label={`Example ad: ${stamp.company_name} — ${stamp.title}. Opens the postcard.`}
                >
                  <span className="tx-stamp tx-stamp-size grid place-items-center bg-cream p-1.5 shadow-[var(--shadow-gold)]">
                    {stamp.logo_url ? (
                      <img src={stamp.logo_url} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <Initials name={stamp.company_name} />
                    )}
                  </span>
                </button>
                <p className="mt-2 text-xs font-semibold text-primary">👆 Tap me</p>
              </div>
              <p className="text-center text-2xl text-primary" aria-hidden>
                <span className="sm:hidden">↓</span>
                <span className="hidden sm:inline">→</span>
              </p>
              <div className="min-w-0">
                <p className="mb-2 text-center text-xs font-semibold sm:text-left">
                  After tapping: it opens like this
                </p>
                <div className="pointer-events-none origin-top scale-[0.92]">
                  <PostcardView ad={stamp} onVisit={() => {}} />
                </div>
              </div>
            </div>
          </FormatRow>
          <FormatRow
            fact={{
              n: 2,
              name: "Travel Postcard",
              what: "A photo card with your headline, short text and button, always open.",
              where:
                "Inside matching content, next to related listings (for example a restaurant near food pages).",
              size: "A full card, like one listing.",
              tap: "The button takes the traveller to your website or offer.",
              from: "From €35 / month",
              prices: [
                ["Monthly", "€35 / month"],
                ["Annual (12 months for 10)", "€350 / year"],
                ["One-off campaign (1–52 weeks)", "€12 / week"],
                ["Pay per click (from 100 clicks)", "€0.25 / click"],
              ],
            }}
          >
            <div className="mx-auto max-w-md">
              <PostcardView
                ad={postcard}
                onVisit={() => window.location.assign("/partner-portal/new")}
              />
            </div>
          </FormatRow>
          <FormatRow
            fact={{
              n: 3,
              name: "Spotlight Journey",
              what: "A slim banner with an arrow. It stays small until the traveller opens it.",
              where: "Across the page width, 1 or 2 per page.",
              size: "One slim strip when closed; a large showcase when open.",
              tap: "The arrow opens a big photo, your text and a button.",
              from: "From €75 / month",
              prices: [
                ["Monthly", "€75 / month"],
                ["Annual (12 months for 10)", "€750 / year"],
                ["One-off campaign (1–52 weeks)", "€25 / week"],
                ["Pay per click (from 100 clicks)", "€0.40 / click"],
              ],
            }}
          >
            <p className="mb-2 text-xs font-semibold text-primary">
              👆 Tap the banner or its arrow to open it
            </p>
            <div className="[&_.food-container]:w-full [&_section]:my-0">
              <SpotlightJourney section="advertise" ad={spotlight} />
            </div>
            <Button className="mt-4" onClick={() => window.location.assign("/partner-portal/new")}>
              Advertise like this <ExternalLink />
            </Button>
          </FormatRow>
          <FormatRow
            fact={{
              n: 4,
              name: "Destination Takeover",
              what: "A large photo section that belongs to one partner only, for a destination.",
              where: "A full-width section on the destination's pages. Only one partner at a time.",
              size: "The full width of the page.",
              tap: "The button takes the traveller to your website or offer.",
              from: "From €190 / month",
              prices: [
                ["Monthly", "€190 / month"],
                ["Annual (12 months for 10)", "€1,900 / year"],
                ["One-off campaign (1–52 weeks)", "€60 / week"],
                ["Pay per click (from 100 clicks)", "€0.75 / click"],
              ],
            }}
          >
            <div className="overflow-hidden rounded-md [&_.food-container]:w-[calc(100%-2rem)] [&_section]:my-0">
              <DestinationTakeover section="advertise" ad={takeover} />
            </div>
          </FormatRow>
        </div>
      </section>
      <Dialog open={Boolean(open)} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {open && (
            <>
              <DialogTitle className="sr-only">{open.title}</DialogTitle>
              <DialogDescription className="sr-only">
                Sponsored postcard from {open.company_name}
              </DialogDescription>
              <PostcardView ad={open} onVisit={() => openAd(open)} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
