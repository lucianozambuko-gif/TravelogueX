import { Link } from "react-router-dom";
import { BadgePercent, Camera, Crown, Handshake, MessageSquare, ShieldCheck, UserPlus } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import FoodNav from "@/components/food/FoodNav";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { usePageTitle } from "@/hooks/usePageTitle";
import { FOOD_CATEGORIES } from "@/lib/companyListings";

const STEPS = [
  { icon: UserPlus, title: "Join and set up your profile", text: "Any portal works. A restaurant or winery usually fits the Tourism Company portal best." },
  { icon: Camera, title: "Add your listing", text: "Your photos, cuisine, the diets you cater for, prices and the days you are full." },
  { icon: ShieldCheck, title: "Our team checks it", text: "Usually within 2 working days. You see the status in your dashboard." },
  { icon: MessageSquare, title: "Answer travellers", text: "Enquiries arrive in your dashboard and you reply in Messages. You agree dates and payment directly." },
];

const EXTRAS = [
  { icon: BadgePercent, title: "Advertise", text: "Show a stamp, postcard or banner on the food pages and the rest of the site.", to: "/advertise", cta: "See ad options" },
  { icon: Crown, title: "Priority listing", text: "Appear first in the countries you choose.", to: "/subscription?plan=priority", cta: "See priority listing" },
  { icon: Handshake, title: "Partnerships", text: "Work with community-based enterprises and tourism companies. Free to join.", to: "/partnerships", cta: "See Partnerships" },
];

/** /food-partners: how a food or hospitality business gets on TravelogueX. */
const FoodPartnersPage = () => {
  usePageTitle("List your food business");
  const { user } = useAuth();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageBanner
        image="/images/streetfood.jpg"
        photoRight
        kicker="For food businesses"
        title="Bring travellers to your table"
        subtitle="List your restaurant, winery, market, class or food tour for free."
      >
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
            <Link to={user ? "/dashboard?section=listings" : "/register?portal=tourism_company"}>
              {user ? "Add my listing" : "Join free and list"}
            </Link>
          </Button>
          {!user && (
            <Button asChild variant="outline" className="border-white/50 bg-white/10 text-white hover:bg-white/20 hover:text-white">
              <Link to="/dashboard?section=listings">I already have an account</Link>
            </Button>
          )}
        </div>
      </PageBanner>
      <FoodNav />
      <main className="container flex-1 py-10 font-body">
        <h2 className="font-display text-2xl font-bold">How it works</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-accent/15 text-xs font-bold text-accent">{i + 1}</span>
                <s.icon className="h-4 w-4 text-accent" />
              </div>
              <h3 className="mt-3 font-semibold text-foreground">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold">Who can list</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {FOOD_CATEGORIES.map((c) => (
              <li key={c.id} className="rounded-full border border-border bg-card px-4 py-2 text-sm">{c.label}</li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold">Want to be seen by more people?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your listing stays free. These are optional.</p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {EXTRAS.map((x) => (
              <article key={x.title} className="flex flex-col rounded-2xl border border-border bg-card p-5">
                <x.icon className="h-6 w-6 text-accent" />
                <h3 className="mt-2 font-semibold text-foreground">{x.title}</h3>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{x.text}</p>
                <Button asChild variant="outline" className="mt-4 self-start"><Link to={x.to}>{x.cta}</Link></Button>
              </article>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default FoodPartnersPage;
