import { Link } from "react-router-dom";
import { Check, Coins, Link2, MousePointerClick, Users, BadgeCheck, TrendingUp, Wallet, ArrowRight, Handshake, UtensilsCrossed } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import { Button } from "@/components/ui/button";
import { PORTALS } from "@/lib/portals";
import {
  BOOKING_SHARE_PCT, CREATOR_TIERS, COBRANDING_BONUS_PCT, COMMUNITY_MEMBER_WEIGHT, MAX_SHARE_PCT, REFERRAL_EARNING_MONTHS, formatFollowers, shareFor,
} from "@/lib/creatorProgram";
import { usePortalCounts } from "@/hooks/useCreator";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { formatMoney } from "@/lib/consultancyPricing";

const zar = (n: number) => formatMoney(n, "ZAR");

const STEPS = [
  { icon: Link2, title: "Share your links", text: "Get your own code and ready-made links for flights, transfers, tours, tickets and eSIMs. Put them in your bio, posts, stories and videos." },
  { icon: MousePointerClick, title: "Your audience books", text: "Every click is logged against your code. Followers who join TravelogueX through you become your community." },
  { icon: Users, title: "Grow a community", text: "Host group chats for free. Members who join your groups count as your community too." },
  { icon: Wallet, title: "Get paid", text: "Your share of each commission is paid into your TravelogueX wallet once the partner confirms it. Withdraw to your bank." },
];

const PortalsPage = () => {
  const { data: counts } = usePortalCounts();
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  // The account type is picked once at sign-up and can't be switched afterwards.
  const joinHref = (id: string) => `/register?portal=${id}`;

  // Worked example for bloggers, using the same rules as the database.
  const exampleGross = 10_000;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <PageBanner
        image="/images/hero-alps.jpg"
        kicker="Four portals, one community"
        title="Pick the door that fits how you travel"
        subtitle="Everyone on TravelogueX joins through one of four portals. Your portal decides your dashboard, your tools and how you can earn."
      />

      <main className="flex-1">
        {/* The four portals */}
        <section className="container py-10">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">The four portals</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground font-body">
            New here? Read the one that sounds like you. Your account type is fixed once you sign up. If you pick the wrong one, our support team can change it.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {PORTALS.map((p) => {
              const Icon = p.icon;
              const n = counts?.[p.id];
              return (
                <article
                  key={p.id}
                  id={p.id === "travel_blogger" ? "blogger-portal" : undefined}
                  className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                >
                  <div className="relative h-36">
                    <img src={p.image} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[hsl(210,25%,8%)]/90 to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                      <div>
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: p.color }}>
                          <Icon className="h-5 w-5 text-[#171F4E]" />
                        </span>
                        <h3 className="mt-1 font-display text-xl font-bold">{p.name}</h3>
                      </div>
                      {typeof n === "number" && n > 0 && (
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-body">{n} {n === 1 ? "member" : "members"}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4 font-body">
                    <p className="text-xs font-semibold uppercase tracking-[0.15em]" style={{ color: p.color }}>{p.tagline}</p>
                    <p className="text-sm text-muted-foreground">{p.who}</p>
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-1">What you get</p>
                      <ul className="space-y-1">
                        {p.gets.map((g) => (
                          <li key={g} className="flex gap-1.5 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5 shrink-0 text-accent mt-0.5" />{g}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-foreground mb-1">How you earn</p>
                      <ul className="space-y-1">
                        {p.earns.map((g) => (
                          <li key={g} className="flex gap-1.5 text-xs text-muted-foreground"><Coins className="h-3.5 w-3.5 shrink-0 text-accent mt-0.5" />{g}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-auto pt-2 flex flex-col gap-2">
                      {!user && (
                        <Link to={joinHref(p.id)}>
                          <Button className="w-full bg-accent text-accent-foreground hover:bg-gold-dark">{p.cta}</Button>
                        </Link>
                      )}
                      {isAdmin && (
                        <Link to={`/dashboard?section=portal&portal=${p.id}`}>
                          <Button variant="outline" className="w-full">Open this portal (admin)</Button>
                        </Link>
                      )}
                      {p.id === "travel_blogger" && (
                        <a href="#bloggers" className="text-center text-xs text-accent underline underline-offset-2">How bloggers get paid</a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* How they connect */}
        <section className="border-y border-border bg-muted/40">
          <div className="container py-10">
            <h2 className="font-display text-2xl font-bold text-foreground">How the portals work together</h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3 font-body text-sm">
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="font-semibold text-foreground">Travelers bring real experience</p>
                <p className="mt-1 text-muted-foreground">Trip records, costs and local tips make TravelogueX worth searching. Locals answer questions about where they live.</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="font-semibold text-foreground">Bloggers bring the audience</p>
                <p className="mt-1 text-muted-foreground">They vouch for quality, send their followers here and host community groups. They are paid only on income they bring in.</p>
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="font-semibold text-foreground">Agents and companies bring the trips</p>
                <p className="mt-1 text-muted-foreground">Organised trips, community-based tourism and local experiences that travellers can book or ask about directly.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Partnerships and food */}
        <section className="container pt-10">
          <div className="grid gap-4 md:grid-cols-2 font-body">
            <article className="rounded-2xl border border-border bg-card p-5">
              <Handshake className="h-6 w-6 text-accent" />
              <h2 className="mt-2 font-display text-xl font-bold text-foreground">Partnerships</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Community-based enterprises and private tourism companies find each other, record fair agreements and
                apply for certification. Free to join from any portal.
              </p>
              <Button asChild variant="outline" className="mt-4"><Link to="/partnerships">See Partnerships</Link></Button>
            </article>
            <article className="rounded-2xl border border-border bg-card p-5">
              <UtensilsCrossed className="h-6 w-6 text-accent" />
              <h2 className="mt-2 font-display text-xl font-bold text-foreground">Food and hospitality</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Restaurants, wineries, markets, cooking classes and food tours list for free from any portal and show
                under Food tourism.
              </p>
              <Button asChild variant="outline" className="mt-4"><Link to="/food-partners">List your food business</Link></Button>
            </article>
          </div>
        </section>

        {/* Blogger partner programme */}
        <section id="bloggers" className="container py-10 scroll-mt-28">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent font-body">Travel Blogger partner programme</p>
          <h2 className="mt-1 font-display text-2xl md:text-3xl font-bold text-foreground">Earn from the trips you inspire</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground font-body">
            TravelogueX earns a commission when travellers book flights, transfers, tours, tickets and eSIMs through our partners,
            and when members buy Premium or priority listings. Bloggers who bring those travellers get a share of that income.
            On bookings you keep {BOOKING_SHARE_PCT}% and we keep {100 - BOOKING_SHARE_PCT}%, from your very first booking.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="rounded-xl border border-border bg-card p-4 font-body">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent">{i + 1}</span>
                  <Icon className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-2 font-semibold text-foreground">{title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 font-body">
            <div className="rounded-xl border border-accent/40 bg-accent/5 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Bookings through your links</p>
              <p className="mt-1 font-display text-3xl font-bold text-accent">You get {BOOKING_SHARE_PCT}%</p>
              <p className="mt-1 text-sm text-muted-foreground">of the commission our travel partners pay. The same for everyone, whatever your audience.</p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Plans and listings by members you bring</p>
              <p className="mt-1 font-display text-3xl font-bold text-foreground">You get {CREATOR_TIERS[0].basePct}% to {MAX_SHARE_PCT}%</p>
              <p className="mt-1 text-sm text-muted-foreground">of what they pay TravelogueX in their first {REFERRAL_EARNING_MONTHS} months, depending on your tier.</p>
            </div>
          </div>

          <h3 className="mt-8 font-display text-xl font-bold text-foreground">Your share of plans and listings grows with you</h3>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[560px] text-sm font-body">
              <thead className="bg-muted/60 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="p-3">Tier</th>
                  <th className="p-3">Reach needed</th>
                  <th className="p-3">And income brought in (last 90 days)</th>
                  <th className="p-3">Share of plans and listings</th>
                </tr>
              </thead>
              <tbody>
                {CREATOR_TIERS.map((t) => (
                  <tr key={t.name} className="border-t border-border">
                    <td className="p-3 font-semibold text-foreground">{t.name}</td>
                    <td className="p-3 text-muted-foreground">{t.minReach === 0 ? "Anyone" : `${formatFollowers(t.minReach)}+`}</td>
                    <td className="p-3 text-muted-foreground">
                      {t.minRevenue90d === 0 ? "None" : `${zar(t.minRevenue90d)}+`}
                    </td>
                    <td className="p-3 font-semibold text-accent">{t.basePct}% <span className="text-xs font-normal text-muted-foreground">{shareFor(t.basePct, true) > t.basePct ? `(${shareFor(t.basePct, true)}% co-branded)` : "(the top share)"}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-4 grid gap-2 md:grid-cols-2 text-xs text-muted-foreground font-body">
            <li className="flex gap-2"><BadgeCheck className="h-4 w-4 shrink-0 text-accent" /><span><strong className="text-foreground">Reach</strong> = your verified followers on every platform, plus {COMMUNITY_MEMBER_WEIGHT} for each member you bring onto TravelogueX (a member who joins is worth more than a passive follower).</span></li>
            <li className="flex gap-2"><TrendingUp className="h-4 w-4 shrink-0 text-accent" /><span><strong className="text-foreground">Fair rule:</strong> you need both the reach and the income for a tier. A big following alone does not raise your tier; it has to bring in bookings and members.</span></li>
            <li className="flex gap-2"><Handshake className="h-4 w-4 shrink-0 text-accent" /><span><strong className="text-foreground">Co-branding +{COBRANDING_BONUS_PCT}%:</strong> show the TravelogueX Partner badge and link in your bio, and we feature you as a partner on your profile. The bonus is on plans and listings only, up to {MAX_SHARE_PCT}% in total.</span></li>
            <li className="flex gap-2"><Users className="h-4 w-4 shrink-0 text-accent" /><span><strong className="text-foreground">Members you bring</strong> earn you your tier's share of their TravelogueX plan and priority listing payments for {REFERRAL_EARNING_MONTHS} months.</span></li>
          </ul>

          <div className="mt-6 rounded-xl border border-accent/30 bg-accent/5 p-4 text-sm font-body">
            <p className="font-semibold text-foreground">Example</p>
            <p className="mt-1 text-muted-foreground">
              Bookings through your links bring in {zar(exampleGross)} of commission. You get {BOOKING_SHARE_PCT}%:{" "}
              <strong className="text-foreground">{zar(exampleGross * BOOKING_SHARE_PCT / 100)}</strong> paid to your wallet.
              TravelogueX keeps {zar(exampleGross * (100 - BOOKING_SHARE_PCT) / 100)} to run the platform.
            </p>
          </div>

          <p className="mt-6 max-w-3xl text-xs text-muted-foreground font-body">
            Before you join, Creator Studio shows a short summary of what you're agreeing to, and you join only by ticking to agree.
            Co-branding is a separate choice. You can turn co-branding off, or leave the programme, at any time from Creator Studio;
            earnings already recorded are still paid. Read the{" "}
            <Link to="/partner-terms" className="underline underline-offset-2">Partner Programme Terms</Link>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to={user ? "/dashboard?section=creator" : "/register?portal=travel_blogger"}>
              <Button className="bg-accent text-accent-foreground hover:bg-gold-dark">
                {user ? "Open Creator Studio" : "Join as a Travel Blogger"} <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            </Link>
            <Link to="/messages#groups"><Button variant="outline">See community groups</Button></Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

export default PortalsPage;
