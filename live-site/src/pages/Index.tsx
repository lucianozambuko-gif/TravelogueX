import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect, useMemo, useRef } from "react";
import { Search, Globe, FileText, Users, ArrowRight, Star, TrendingUp, Package, Sparkles, Check, Clock, X, Pin, PinOff, Download, Upload, BedDouble, HandHeart, Gift, Mail, CreditCard, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import QuickTripModal from "@/components/QuickTripModal";

import TripCard from "@/components/TripCard";
import MemberCard from "@/components/MemberCard";
import { usePublicTrips } from "@/hooks/useTrips";
import { usePublicMembers } from "@/hooks/useMembers";
import { dbTripToDisplay, dbMemberToDisplay } from "@/lib/dataConverters";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscriptionStatus } from "@/hooks/useSubscriptionStatus";
import { useFormatFromEur } from "@/contexts/CurrencyContext";
import { useFreeTrips } from "@/hooks/useFreeTrips";

/** Mobile "what you get": one photo tile per feature, a few words each. */
const MOBILE_FEATURES = [
  { img: "/images/hd/airport-tile.webp", icon: Sparkles, title: "AI trip plans", line: "Day by day, in minutes", to: "/ai-trip-builder" },
  { img: "/images/hd/burj-tile.webp", icon: BedDouble, title: "Stays & flights", line: "Book in one place", to: "/accommodation" },
  { img: "/images/hd/halong-tile.webp", icon: Search, title: "Real trips", line: "By real travellers", to: "/search" },
  { img: "/images/hd/streetfood-tile.webp", icon: HandHeart, title: "Local tourism", line: "Money stays local", to: "/community-tourism" },
  { img: "/images/hd/durban-tile.webp", icon: MessageCircle, title: "Ask experts", line: "Chat & groups", to: "/directory" },
  { img: "/images/hd/castle-tile.webp", icon: TrendingUp, title: "Earn from trips", line: "Share & get paid", to: "/trip/new" },
];

/** Mobile "how it works": three picture steps for first-time visitors. */
const MOBILE_STEPS = [
  { img: "/images/hd/signpost-tile.webp", icon: Search, title: "Tell us where", line: "Type a place or pick an idea" },
  { img: "/images/hd/halong-boats-tile.webp", icon: Sparkles, title: "Get your plan", line: "Day by day, with prices" },
  { img: "/images/hd/forest-path-tile.webp", icon: BedDouble, title: "Book, go, share", line: "Stays, flights, then your story" },
];

const RECENT_TEASERS_KEY = "txt_recent_teasers";

interface RecentTeaser {
  query: string;
  title: string;
  countries: string[];
  days: number;
  ts: number;
  pinned?: boolean;
}

const sortTeasers = (list: RecentTeaser[]) =>
  [...list].sort((a, b) => {
    if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
    return b.ts - a.ts;
  });

const Index = () => {
  const { user } = useAuth();
  const { isPaid } = useSubscriptionStatus();
  const fmtEur = useFormatFromEur();
  const freeTrips = useFreeTrips();
  const freeCtaHref = user ? (isPaid || freeTrips.remaining > 0 ? "/ai-trip-builder" : "/subscription?plan=subscription") : "/register";
  const freeCtaLabel = user
    ? isPaid
      ? "Plan a trip"
      : freeTrips.remaining > 0
      ? `Use my free trip (${freeTrips.remaining} left)`
      : "Upgrade to keep planning"
    : "Start free";
  const ctaHref = user ? (isPaid ? "/dashboard" : "/subscription?plan=subscription") : "/register";
  const ctaLabel = user ? (isPaid ? "Go to Dashboard" : "Upgrade Membership") : "Register as a Member";
  const [searchQuery, setSearchQuery] = useState("");
  const [teaserOpen, setTeaserOpen] = useState(false);
  const [teaserQuery, setTeaserQuery] = useState("");
  const [subscriptionCost, setSubscriptionCost] = useState(5);
  const [costPerSlot, setCostPerSlot] = useState(5);
  const [bundleCost, setBundleCost] = useState(10);
  const [recentTeasers, setRecentTeasers] = useState<RecentTeaser[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_TEASERS_KEY);
      if (raw) setRecentTeasers(sortTeasers(JSON.parse(raw)));
    } catch {
      // ignore
    }
  }, []);

  const persistRecents = (list: RecentTeaser[]) => {
    try {
      localStorage.setItem(RECENT_TEASERS_KEY, JSON.stringify(list));
    } catch {
      // ignore quota errors
    }
  };

  const handleTeaserReady = (query: string, teaser: { title: string; countries: string[]; suggestedDays: number }) => {
    setRecentTeasers((prev) => {
      const existing = prev.find((r) => r.query.toLowerCase() === query.toLowerCase());
      const updated: RecentTeaser = {
        query,
        title: teaser.title,
        countries: teaser.countries,
        days: teaser.suggestedDays,
        ts: Date.now(),
        pinned: existing?.pinned ?? false,
      };
      const others = prev.filter((r) => r.query.toLowerCase() !== query.toLowerCase());
      // Keep all pinned + cap unpinned at 6
      const pinned = others.filter((r) => r.pinned);
      const unpinned = others.filter((r) => !r.pinned);
      const nextUnpinned = updated.pinned ? unpinned : [updated, ...unpinned].slice(0, 6);
      const nextPinned = updated.pinned ? [updated, ...pinned] : pinned;
      const next = sortTeasers([...nextPinned, ...nextUnpinned]);
      persistRecents(next);
      return next;
    });
  };

  const togglePin = (query: string) => {
    let nowPinned = false;
    let label = query;
    setRecentTeasers((prev) => {
      const next = sortTeasers(
        prev.map((r) => {
          if (r.query !== query) return r;
          nowPinned = !r.pinned;
          label = r.title || r.query;
          return { ...r, pinned: nowPinned };
        })
      );
      persistRecents(next);
      return next;
    });
    const truncated = label.length > 40 ? `${label.slice(0, 40)}…` : label;
    toast.success(nowPinned ? `Pinned · ${truncated}` : `Unpinned · ${truncated}`, {
      duration: 1800,
    });
  };

  const clearRecents = () => {
    // Keep pinned, clear the rest
    setRecentTeasers((prev) => {
      const next = prev.filter((r) => r.pinned);
      if (next.length === 0) {
        try {
          localStorage.removeItem(RECENT_TEASERS_KEY);
        } catch {
          // ignore
        }
      } else {
        persistRecents(next);
      }
      return next;
    });
  };

  const exportRecents = () => {
    if (recentTeasers.length === 0) {
      toast.info("No teasers to export yet.");
      return;
    }
    const payload = {
      type: "traveloguex.recent-teasers",
      version: 1,
      exportedAt: new Date().toISOString(),
      teasers: recentTeasers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `traveloguex-teasers-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${recentTeasers.length} teaser${recentTeasers.length === 1 ? "" : "s"}.`);
  };

  const importRecents = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const raw: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.teasers)
        ? parsed.teasers
        : [];
      if (raw.length === 0) {
        toast.error("No teasers found in that file.");
        return;
      }
      const valid: RecentTeaser[] = raw
        .filter((r): r is RecentTeaser => {
          const x = r as Partial<RecentTeaser>;
          return typeof x?.query === "string" && x.query.trim().length > 0;
        })
        .map((r) => ({
          query: String(r.query),
          title: typeof r.title === "string" ? r.title : "",
          countries: Array.isArray(r.countries) ? r.countries.map(String) : [],
          days: typeof r.days === "number" ? r.days : 0,
          ts: typeof r.ts === "number" ? r.ts : Date.now(),
          pinned: !!r.pinned,
        }));
      if (valid.length === 0) {
        toast.error("That file doesn't contain valid teasers.");
        return;
      }
      setRecentTeasers((prev) => {
        // Merge: imported overrides on query match (case-insensitive), keep unique
        const map = new Map<string, RecentTeaser>();
        for (const r of prev) map.set(r.query.toLowerCase(), r);
        for (const r of valid) {
          const key = r.query.toLowerCase();
          const existing = map.get(key);
          map.set(key, {
            ...r,
            // preserve a pre-existing pin if either was pinned
            pinned: !!(existing?.pinned || r.pinned),
            ts: Math.max(existing?.ts ?? 0, r.ts),
          });
        }
        const merged = sortTeasers(Array.from(map.values()));
        // Cap unpinned at 6, keep all pinned
        const pinned = merged.filter((r) => r.pinned);
        const unpinned = merged.filter((r) => !r.pinned).slice(0, 6);
        const next = sortTeasers([...pinned, ...unpinned]);
        persistRecents(next);
        return next;
      });
      toast.success(`Imported ${valid.length} teaser${valid.length === 1 ? "" : "s"}.`);
    } catch {
      toast.error("Couldn't read that file. Make sure it's a valid teaser export.");
    }
  };

  const { data: dbTrips, isLoading: tripsLoading } = usePublicTrips();
  const { data: dbMembers, isLoading: membersLoading } = usePublicMembers();

  const featuredTrips = useMemo(() => (dbTrips ?? []).slice(0, 3).map(dbTripToDisplay), [dbTrips]);
  const featuredMembers = useMemo(() => (dbMembers ?? []).slice(0, 3).map(dbMemberToDisplay), [dbMembers]);

  useEffect(() => {
    const fetchPackages = async () => {
      const { data } = await supabase
        .from("subscription_packages")
        .select("package_type, price")
        .eq("is_active", true);
      if (data) {
        for (const pkg of data) {
          if (pkg.package_type === "premium") setSubscriptionCost(Number(pkg.price));
          else if (pkg.package_type === "priority") setCostPerSlot(Number(pkg.price));
          else if (pkg.package_type === "bundle") setBundleCost(Number(pkg.price));
        }
      }
    };
    fetchPackages();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setTeaserQuery(q);
    setTeaserOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-[hsl(210,25%,8%)] text-white">
        {/* Hero photo, darkened so the text stays readable */}
        {/* Sharp, enhanced photo: a portrait crop on phones, full width on bigger screens */}
        <picture>
          <source media="(max-width: 767px)" srcSet="/images/hd/alps-mobile.webp" type="image/webp" />
          <source srcSet="/images/hd/alps-lg.webp" type="image/webp" />
          <img
            src="/images/hero-alps.jpg"
            alt="Snow-capped Alps above a mountain village"
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />
        </picture>
        {/* Phones: keep the photo clear at the top, darken only behind the text */}
        <div className="md:hidden absolute inset-0 bg-gradient-to-b from-[hsl(210,25%,8%)]/30 via-[hsl(210,25%,8%)]/45 to-[hsl(210,25%,8%)]/90" />
        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[hsl(210,25%,8%)]/90 via-[hsl(210,25%,8%)]/65 to-[hsl(210,25%,8%)]/25" />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_20%_-20%,hsl(38,92%,50%,0.08),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_80%_120%,hsl(210,60%,30%,0.12),transparent_60%)]" />
        {/* Subtle dot texture */}
        <div
          className="hidden md:block absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: "radial-gradient(circle, hsl(40,20%,98%) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="container py-10 md:py-20 relative z-10">
          <div className="mb-6 md:mb-10">
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-4 [text-shadow:0_1px_8px_rgba(0,0,0,0.7)] md:[text-shadow:none]"
            >
              Passionate Travel Directory
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15, ease: "easeOut" }}
              className="font-display text-4xl md:text-6xl font-bold leading-tight mb-4 md:mb-5 [text-shadow:0_2px_14px_rgba(0,0,0,0.55)] md:[text-shadow:none]"
            >
              <span className="md:hidden">
                Plan it. Live it.
                <br />
                Share it.
              </span>
              <span className="hidden md:inline">
                Structured Travel
                <br />
                Documentation
              </span>
            </motion.h1>

            {/* Mobile: the free trial in three words instead of a paragraph */}
            {!isPaid && (
              <Link
                to={freeCtaHref}
                className="md:hidden inline-flex items-center gap-2 rounded-full bg-accent/15 border border-accent/50 px-3 py-1.5 text-xs font-semibold text-accent"
              >
                <Gift className="h-3.5 w-3.5" />
                2 free trips · no card needed
              </Link>
            )}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3, ease: "easeOut" }}
              className="hidden md:block text-base md:text-lg font-body text-white/85 max-w-3xl leading-relaxed"
            >
              Start exploring. A dedicated platform for anyone in the travel world, travel bloggers, travel agents, passionate travellers and all, to document your legacy, search for authentic trips, propose organised trips, and design custom itineraries with the power of AI.
            </motion.p>

            <div className="hidden md:flex flex-wrap gap-x-6 gap-y-2 mt-6 text-sm font-body text-white/75">
              {[
                "Structured Travel Knowledge Repository",
                "Comprehensive Trip Records",
                "Access to Experienced Travellers",
                "Practical Trip Planning Support",
                "Searchable and Decision-Oriented",
                "Professional Information Environment",
                "Direct Expert Engagement",
                "Monetise Your Travel Expertise",
                "AI-Powered Trip Builder",
              ].map((title) => (
                <span key={title} className="flex items-center gap-1.5">
                  <span className="h-1 w-1 rounded-full bg-accent shrink-0" />
                  {title === "Monetise Your Travel Expertise" ? (
                    <Dialog>
                      <DialogTrigger asChild>
                        <button className="bg-accent/20 text-accent font-semibold px-3 py-1 rounded-md border border-accent/40 hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer text-xs">
                          {title}
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle className="font-display text-lg">Monetise Your Travel Expertise</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 text-sm text-muted-foreground font-body">
                          <p className="leading-relaxed">
                            TravelogueX provides several avenues for experienced travelers to turn their knowledge and
                            documentation into income.
                          </p>

                          <div>
                            <h3 className="font-semibold text-foreground mb-1">Travel Consultancy</h3>
                            <p className="text-xs leading-relaxed">
                              Offer paid consultancy services directly through your member profile. Set your hourly or
                              per-trip rate, describe your areas of expertise, and let subscribers contact you for
                              personalised travel advice. You control the pricing and scope of your services.
                            </p>
                          </div>

                          <div>
                            <h3 className="font-semibold text-foreground mb-1">Priority Listing</h3>
                            <p className="text-xs leading-relaxed">
                              Invest in priority listing slots ({fmtEur(costPerSlot)}/slot/year) to ensure your documented trips appear
                              prominently when users search for your specialised countries and classifications. Each
                              slot covers up to 2 countries and 2 trip classifications. Ideal for professionals and
                              travel consultants who want maximum visibility.
                            </p>
                          </div>

                          <div>
                            <h3 className="font-semibold text-foreground mb-1">Reputation Building</h3>
                            <p className="text-xs leading-relaxed">
                              Build a data-driven portfolio of travel experience. Your shield rating (1–5), trip count,
                              and member ratings serve as credibility signals that attract subscribers and consultancy
                              clients. The more you document, the stronger your professional profile becomes.
                            </p>
                          </div>

                          <div>
                            <h3 className="font-semibold text-foreground mb-1">How It Works Together</h3>
                            <p className="text-xs leading-relaxed">
                              Document your trips → build your shield rating → activate consultancy on your profile →
                              boost visibility with priority listing. Subscribers discover your expertise through
                              search, view your detailed trip records, and contact you directly for paid guidance.
                            </p>
                          </div>

                          <div className="pt-2 border-t border-border">
                            <Link to="/subscription" className="text-xs font-semibold text-accent hover:underline">
                              View Subscription & Priority Listing →
                            </Link>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  ) : title === "AI-Powered Trip Builder" ? (
                    <Link
                      to="/ai-trip-builder"
                      className="bg-accent/20 text-accent font-semibold px-3 py-1 rounded-md border border-accent/40 hover:bg-accent hover:text-accent-foreground transition-colors cursor-pointer text-xs"
                    >
                      {title}
                    </Link>
                  ) : (
                    <span className="text-white/70 font-medium">{title}</span>
                  )}
                </span>
              ))}
            </div>
          </div>

          {/* Quick access to the two live booking surfaces */}
          <div className="flex flex-col items-stretch md:items-start gap-2.5 mb-6 max-w-md md:max-w-none">
            <Button asChild className="w-full md:w-auto h-auto min-h-12 py-3 px-6 whitespace-normal text-center rounded-md font-body font-bold uppercase tracking-wide bg-accent text-accent-foreground hover:bg-gold-dark">
              <Link to="/accommodation">
                <BedDouble className="h-4 w-4 mr-2 shrink-0" />
                Accommodation & More
              </Link>
            </Button>
            <Button asChild className="w-full md:w-auto h-auto min-h-12 py-3 px-6 whitespace-normal text-center rounded-md font-body font-bold uppercase tracking-wide bg-[#178A45] text-white hover:bg-[#13733A]">
              <Link to="/community-tourism">
                <HandHeart className="h-4 w-4 mr-2 shrink-0" />
                Find a community-based tourism
              </Link>
            </Button>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 max-w-md">
            <div className="relative flex-1">
              <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-accent" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Where to? e.g. 10 days in Japan"
                className="h-12 sm:h-10 pl-9 bg-card text-card-foreground border-border font-body"
              />
            </div>
            <Button type="submit" className="h-12 sm:h-10 bg-accent text-accent-foreground hover:bg-gold-dark font-body font-semibold">
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Plan trip
            </Button>
          </form>

          <p className="hidden md:block text-[11px] font-body text-white/50 mt-2 max-w-md">
            Get an AI-generated trip teaser instantly · free preview
          </p>

          {/* Example chips */}
          <div className="mt-4 max-w-2xl">
            <p className="text-[10px] font-body uppercase tracking-[0.2em] text-white/40 mb-2">
              Try an example
            </p>
            <div className="-mx-4 px-4 flex flex-nowrap md:flex-wrap gap-2 overflow-x-auto md:overflow-visible md:mx-0 md:px-0 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[
                "10 days in Japan with kids",
                "2 weeks backpacking Vietnam on a budget",
                "Romantic week in Italy",
                "Safari in Kenya & Tanzania",
                "Solo trip through Patagonia",
                "Family Christmas in Lapland",
              ].map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => {
                    setSearchQuery(example);
                    setTeaserQuery(example);
                    setTeaserOpen(true);
                  }}
                  className="shrink-0 whitespace-nowrap text-xs font-body px-3 py-1.5 rounded-full bg-white/5 hover:bg-accent hover:text-accent-foreground text-white/80 border border-white/10 hover:border-accent transition-colors"
                >
                  {example}
                </button>
              ))}
            </div>
          </div>

          {recentTeasers.length === 0 ? null : (
            <div className="mt-5 max-w-2xl">
              <div className="flex items-center justify-between mb-2 gap-3 flex-wrap">
                <p className="text-[10px] font-body uppercase tracking-[0.2em] text-white/40 flex items-center gap-1.5">
                  <Clock className="h-3 w-3" />
                  Your recent teasers
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={clearRecents}
                    className="text-[10px] font-body uppercase tracking-wider text-white/40 hover:text-accent transition-colors"
                    title="Clear unpinned teasers"
                  >
                    Clear unpinned
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentTeasers.map((r) => (
                  <div
                    key={r.query}
                    className={`group flex items-center text-xs font-body rounded-full border transition-colors max-w-[280px] ${
                      r.pinned
                        ? "bg-accent/20 border-accent/60 text-white"
                        : "bg-accent/10 border-accent/30 text-white/85 hover:bg-accent/15"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery(r.query);
                        setTeaserQuery(r.query);
                        setTeaserOpen(true);
                      }}
                      title={r.query}
                      className="flex items-center gap-2 pl-3 pr-2 py-1.5 min-w-0"
                    >
                      <Sparkles className="h-3 w-3 text-accent shrink-0" />
                      <span className="truncate">{r.title || r.query}</span>
                      {r.days > 0 && (
                        <span className="text-[10px] text-white/50 shrink-0">· {r.days}d</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePin(r.query);
                      }}
                      aria-label={r.pinned ? "Unpin teaser" : "Pin teaser"}
                      title={r.pinned ? "Unpin" : "Pin to top"}
                      className={`flex items-center justify-center h-6 w-6 mr-1 rounded-full transition-colors ${
                        r.pinned
                          ? "text-accent hover:text-white hover:bg-accent/40"
                          : "text-white/40 hover:text-accent hover:bg-accent/20"
                      }`}
                    >
                      {r.pinned ? (
                        <Pin className="h-3 w-3 fill-current" />
                      ) : (
                        <Pin className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Mobile: how it works in three pictures, for first-time visitors */}
      <section className="md:hidden pt-8 bg-background">
        <div className="container">
          <h2 className="font-display text-xl font-bold text-foreground mb-4">How it works</h2>
          <div className="flex flex-col gap-3">
            {MOBILE_STEPS.map(({ img, icon: Icon, title, line }, i) => (
              <div key={title} className="relative w-full aspect-[16/10] overflow-hidden rounded-xl shadow-sm">
                <img src={img} alt={title} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="h-9 w-9 rounded-full bg-accent text-accent-foreground font-display font-bold text-lg flex items-center justify-center shadow">
                    {i + 1}
                  </span>
                  <span className="h-9 w-9 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                    <Icon className="h-4 w-4 text-white" />
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <p className="font-display text-lg font-bold leading-tight">{title}</p>
                  <p className="text-xs font-body text-white/80">{line}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mobile: what you get, as photo tiles instead of a list of words */}
      <section className="md:hidden py-8 bg-background">
        <div className="container">
          <h2 className="font-display text-xl font-bold text-foreground mb-4">What you get</h2>
          <div className="flex flex-col gap-3">
            {MOBILE_FEATURES.map(({ img, icon: Icon, title, line, to }) => (
              <Link
                key={title}
                to={to}
                className="relative w-full aspect-[16/10] overflow-hidden rounded-xl shadow-sm active:scale-[0.98] transition-transform"
              >
                <img src={img} alt={title} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                <div className="absolute top-3 left-3 h-10 w-10 rounded-full bg-accent flex items-center justify-center shadow">
                  <Icon className="h-5 w-5 text-accent-foreground" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                  <p className="font-display text-lg font-bold leading-tight">{title}</p>
                  <p className="text-xs font-body text-white/80">{line}</p>
                </div>
              </Link>
            ))}
          </div>

          {/* Free trial card */}
          {!isPaid && (
            <div className="mt-5 rounded-xl border-2 border-accent bg-accent/10 p-4">
              <p className="font-display text-lg font-bold text-foreground mb-3">Try it free</p>
              <div className="grid grid-cols-3 gap-2 mb-4 text-center">
                {[
                  { icon: Gift, label: "2 free trips" },
                  { icon: Mail, label: "Email + phone" },
                  { icon: CreditCard, label: "No card" },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="rounded-lg bg-card border border-border py-2.5">
                    <Icon className="h-5 w-5 text-accent mx-auto mb-1" />
                    <p className="text-[11px] font-semibold font-body text-foreground leading-tight">{label}</p>
                  </div>
                ))}
              </div>
              {user && !isPaid && (
                <div className="flex gap-1 mb-3" aria-label={`${freeTrips.remaining} of 2 free trips left`}>
                  {[0, 1].map((i) => (
                    <span key={i} className={`h-1.5 flex-1 rounded-full ${i < freeTrips.remaining ? "bg-accent" : "bg-muted-foreground/25"}`} />
                  ))}
                </div>
              )}
              <Button asChild className="w-full h-12 bg-accent text-accent-foreground hover:bg-gold-dark font-body font-bold">
                <Link to={freeCtaHref}>{freeCtaLabel}</Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Stats bar */}
      <section style={{ display: "none" }} className="border-b border-border bg-card">
        <div className="container py-6">
          <div className="grid grid-cols-3 divide-x divide-border">
            {[
              { icon: FileText, label: "Documented Trips", value: "2,840+" },
              { icon: Users, label: "Registered Members", value: "1,120+" },
              { icon: Globe, label: "Countries Covered", value: "147" },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="text-center px-4">
                <Icon className="h-4 w-4 text-accent mx-auto mb-1.5" />
                <p className="font-display text-xl font-bold text-foreground">{value}</p>
                <p className="text-xs text-muted-foreground font-body">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured trips */}
      <section className="py-14">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex items-end justify-between mb-6"
          >
            <div>
              <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
                Recently Documented
              </p>
              <h2 className="font-display text-2xl font-bold text-foreground">Featured Trips</h2>
            </div>
            <Link
              to="/search"
              className="text-sm text-muted-foreground hover:text-accent transition-colors flex items-center gap-1 font-body"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {featuredTrips.map((trip, i) => (
              <motion.div
                key={trip.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.12, ease: "easeOut" }}
                className="h-full"
              >
                <TripCard trip={trip} index={i} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Members */}
      <section className="py-14 bg-secondary/30">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="flex items-end justify-between mb-6"
          >
            <div>
              <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
                Experienced Authors
              </p>
              <h2 className="font-display text-2xl font-bold text-foreground">Featured Trip Authors</h2>
            </div>
            <Link
              to="/directory"
              className="text-sm text-muted-foreground hover:text-accent transition-colors flex items-center gap-1 font-body"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
            {featuredMembers.map((member, i) => (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.5, delay: i * 0.12, ease: "easeOut" }}
                className="h-full"
              >
                <MemberCard member={member} index={i} />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Subscription & Priority Listing */}
      <section className="py-14 border-b border-border">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="text-center mb-8"
          >
            <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-1">
              Membership Options
            </p>
            <h2 className="font-display text-2xl font-bold text-foreground mb-2">Subscribe, Boost, or Both</h2>
            <p className="hidden md:block text-sm text-muted-foreground font-body max-w-lg mx-auto">
              Three flexible options — subscribe, boost your trips, or get both in a single checkout.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Subscription */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: 0, ease: "easeOut" }}
              className="bg-card border-2 border-border rounded-lg p-6 md:p-8 flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <Users className="h-5 w-5 text-accent" />
                <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent">Subscription</p>
              </div>
              <h2 className="font-display text-xl font-bold text-foreground mb-2">Premium Membership</h2>
              <p className="hidden md:block text-sm text-muted-foreground font-body leading-relaxed mb-4 flex-1">
                Full access to member profiles, detailed itineraries, travel maps, contact information, and private
                messaging. No priority listing required.
              </p>
              <div className="flex items-end justify-between mb-4">
                <div>
                  <p className="font-display text-2xl font-bold text-foreground">
                    {fmtEur(subscriptionCost)}<span className="text-sm font-normal text-muted-foreground">/year</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground font-body">
                    One-time annual payment · No auto-renewal
                  </p>
                </div>
              </div>
              <Link to="/subscription">
                <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">
                  Subscribe Now
                </Button>
              </Link>
            </motion.div>

            {/* Priority Listing */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: 0.12, ease: "easeOut" }}
              className="bg-card border-2 border-accent/60 rounded-lg p-6 md:p-8 flex flex-col"
            >
              <div className="flex items-center gap-2 mb-3">
                <Star className="h-5 w-5 text-accent" />
                <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent">
                  Priority Listing
                </p>
              </div>
              <h2 className="font-display text-xl font-bold text-foreground mb-2">
                Boost Your Trips in Search
              </h2>
              <p className="hidden md:block text-sm text-muted-foreground font-body leading-relaxed mb-4 flex-1">
                Get your documented trips to the top of search results. Reach more travellers, attract consultancy
                enquiries, and monetise your expertise. No subscription required.
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground font-body mb-4 flex-1 md:flex-none">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-accent" /> Top placement
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-accent" /> 2 countries + 2 classifications/slot
                </span>
              </div>
              <div className="flex items-end justify-between mb-4">
                <div>
                  <p className="font-display text-2xl font-bold text-foreground">
                    {fmtEur(costPerSlot)}<span className="text-sm font-normal text-muted-foreground">/slot/year</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground font-body">
                    Independent from subscription · Add as many slots as needed
                  </p>
                </div>
              </div>
              <Link to="/subscription">
                <Button
                  variant="outline"
                  className="w-full border-accent/40 text-accent hover:bg-accent hover:text-accent-foreground font-body text-sm"
                >
                  Get Priority Listing
                </Button>
              </Link>
            </motion.div>

            {/* Both */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: 0.24, ease: "easeOut" }}
              className="bg-card border-2 border-accent/50 rounded-lg p-6 md:p-8 flex flex-col relative"
            >
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-accent text-accent-foreground font-body text-[10px] px-2">Best Value</Badge>
              </div>
              <div className="flex items-center gap-2 mb-3">
                <Package className="h-5 w-5 text-accent" />
                <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent">Both</p>
              </div>
              <h2 className="font-display text-xl font-bold text-foreground mb-2">Subscribe + Boost</h2>
              <p className="hidden md:block text-sm text-muted-foreground font-body leading-relaxed mb-4 flex-1">
                Get premium membership and priority listing together in a single checkout. Full access plus top
                placement in search results.
              </p>
              <div className="flex items-end justify-between mb-4">
                <div>
                  <p className="font-display text-2xl font-bold text-foreground">
                    {fmtEur(bundleCost)}<span className="text-sm font-normal text-muted-foreground">+/year</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground font-body">
                    {fmtEur(subscriptionCost)} subscription + {fmtEur(costPerSlot)}/slot · One checkout
                  </p>
                </div>
              </div>
              <Link to="/subscription">
                <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">
                  Get Both
                </Button>
              </Link>
            </motion.div>
          </div>
        </div>
      </section>

      {/* AI Trip Builder CTA */}
      <section className="hidden md:block py-14 bg-secondary text-secondary-foreground border-y border-border">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="flex flex-col items-center gap-8 text-center"
          >
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="h-5 w-5 text-accent" />
                <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent">
                  First 2 trips free
                </p>
              </div>

              <Link to="/ai-trip-builder">
                <Button className="bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                  <Sparkles className="h-4 w-4 mr-2" /> Launch AI Trip Builder
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Why travel with TravelogueX: photo cards */}
      <section className="py-16 bg-background">
        <div className="container">
          <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-2">
            Why travel with TravelogueX
          </p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground mb-5 md:mb-2">
            Your next great story is waiting to be lived
          </h2>
          <p className="hidden md:block text-sm text-muted-foreground font-body mb-8 max-w-xl">
            Every journey changes you. Document it, share it, and help the next traveler go further.
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                img: "/images/forest.jpg",
                title: "Document every journey",
                desc: "Turn your trips into living travel stories that inspire others and build your reputation as a passionate traveler.",
                quote: "The world is a book, and those who do not travel read only one page.",
                cta: "Share a trip",
                to: "/trip/new",
              },
              {
                img: "/images/castle.jpg",
                title: "Discover authentic places",
                desc: "Find community-based tourism projects and local experiences that put money straight into the hands of local people.",
                quote: "Travel far enough, you meet yourself.",
                cta: "Explore community tourism",
                to: "/community-tourism",
              },
              {
                img: "/images/durban.jpg",
                title: "Connect with real travelers",
                desc: "Ask questions, join private groups and get advice from members who have already been where you are going.",
                quote: "Alone we can travel fast; together we travel far.",
                cta: "Meet the community",
                to: "/directory",
              },
              {
                img: "/images/airport.jpg",
                title: "Plan smarter with AI",
                desc: "Build a day-by-day plan in minutes, then book stays, flights and attractions in one place.",
                quote: "Your dream trip starts with one decision: go.",
                cta: "Try the AI Trip Builder",
                to: "/ai-trip-builder",
              },
            ].map((card) => (
              <Link
                key={card.title}
                to={card.to}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-accent/50"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={card.img}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h3 className="font-display text-lg font-bold text-foreground">{card.title}</h3>
                  <p className="hidden md:block text-sm text-muted-foreground font-body leading-relaxed">{card.desc}</p>
                  <p className="text-xs italic text-accent/90 font-body">"{card.quote}"</p>
                  <span className="mt-auto pt-2 text-sm font-semibold text-accent font-body">
                    {card.cta} →
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-secondary py-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="container text-center"
        >
          <h2 className="font-display text-2xl font-bold text-foreground mb-3">Document Your Travel Experience</h2>
          <p className="hidden md:block text-sm text-muted-foreground max-w-md mx-auto mb-6 font-body leading-relaxed">
            Create a structured record of your journeys. Share itineraries, costs, and logistics with a passionate
            community of experienced travelers.
          </p>
          <Link to={ctaHref}>
            <Button className="bg-accent text-accent-foreground hover:bg-gold-dark font-body">
              {ctaLabel}
            </Button>
          </Link>
        </motion.div>
      </section>

      {/* What We Offer – detailed explanations */}
      <section style={{ display: "none" }} className="bg-primary text-primary-foreground py-14">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px" }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <p className="text-xs font-body font-semibold uppercase tracking-[0.2em] text-accent mb-2">What We Offer</p>
            <h2 className="font-display text-2xl font-bold mb-8">Platform Overview</h2>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
            {[
              {
                title: "Structured Travel Knowledge Repository",
                desc: "An organized platform that documents travel experiences curated by passionate travellers and independent travel consultants.",
              },
              {
                title: "Comprehensive Trip Records",
                desc: "Members can explore detailed travel documentation including itineraries, cost, attractions, logistics, and practical planning information.",
              },
              {
                title: "Access to Experienced Travellers",
                desc: "Engage with individuals who have completed the documented trips and may be available to provide guidance or consultation, either voluntarily or for a fee.",
              },
              {
                title: "Practical Trip Planning Support",
                desc: "The platform supports users in designing and organizing personalized travel experiences.",
              },
              {
                title: "Searchable and Decision-Oriented",
                desc: "Trips are systematically presented and searchable by relevant criteria, enabling users to identify suitable travel experiences efficiently.",
              },
              {
                title: "Professional Information Environment",
                desc: "The platform is not a social network, blog, or storytelling space. Its primary purpose is the structured presentation of travel knowledge to support informed travel decision-making.",
              },
              {
                title: "Direct Expert Engagement",
                desc: "Where appropriate, users may contact the authors of documented travel experiences for practical insights and expert guidance.",
              },
              {
                title: "Monetise Your Travel Expertise",
                desc: "Experienced travelers can offer paid consultancy services through their profile, set hourly or per-trip rates, and use priority listing to boost visibility. Combined with a strong shield rating and documented trip history, the platform helps turn travel knowledge into a credible, data-driven portfolio that attracts clients and subscribers.",
              },
              {
                title: "AI-Powered Trip Builder",
                desc: "Premium subscribers can use our AI Trip Builder to generate complete, research-based travel plans. Input your departure, destination, transport type, tourism classification, and budget — and receive a structured day-by-day itinerary with accommodation options, food recommendations, budget breakdown, and practical travel tips.",
              },
            ].map(({ title, desc }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: i * 0.06, ease: "easeOut" }}
                className="border-l-2 border-accent/40 pl-3"
              >
                <p className="font-semibold text-primary-foreground text-sm mb-0.5">{title}</p>
                <p className="text-primary-foreground/60 text-xs leading-relaxed">{desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />

      <QuickTripModal open={teaserOpen} onOpenChange={setTeaserOpen} query={teaserQuery} onTeaserReady={handleTeaserReady} />
    </div>
  );
};

export default Index;
