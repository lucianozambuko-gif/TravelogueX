import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import PageBanner from "@/components/PageBanner";
import { Button } from "@/components/ui/button";
import { AdPreview } from "@/components/ads/AdViews";
import { BillingPicker, BillingTotal, DEFAULT_BILLING } from "@/components/ads/BillingPicker";
import { useAdPackages } from "@/hooks/useAds";
import { AD_EXAMPLES } from "@/lib/adExamples";
import { SECTION_LABELS } from "@/lib/ads";

const STEPS = [
  { title: "Make your ad", text: "Add your text, link and pictures. We crop them to the right size and you see the ad as travellers will." },
  { title: "We check it", text: "Our team looks at every ad before it can run. If something needs changing, we tell you what." },
  { title: "Pay in rand", text: "Pay with PayFast once your ad is approved. It goes live as soon as the payment comes through." },
  { title: "See how it does", text: "Your dashboard shows how many visitors saw it and clicked. It stops by itself; nothing renews on its own." },
];

const AdvertisePage = () => {
  const [billing, setBilling] = useState(DEFAULT_BILLING);
  const { data, isLoading, error } = useAdPackages();
  const packages = (data?.packages ?? []).filter((p) => p.active);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <PageBanner
        image="/images/hero-alps.jpg"
        kicker="Advertise"
        title="Put your travel business in front of travellers"
        subtitle="Four kinds of ad, shown only on pages where they fit, and always labelled as sponsored."
      >
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
            <Link to="/dashboard?section=advertising&new=1">Make an ad</Link>
          </Button>
          <Button asChild variant="outline" className="border-white/60 bg-transparent text-white hover:bg-white/10 hover:text-white">
            <Link to="/dashboard?section=advertising">See my ads</Link>
          </Button>
        </div>
      </PageBanner>

      <main className="container flex-1 py-10">
        <h2 className="font-display text-2xl font-bold md:text-3xl">The four kinds of ad</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          The companies below are made up. They show how each ad looks and what happens when a traveller taps it.
        </p>

        <div className="mt-6 rounded-lg border border-border bg-card p-5">
          <h3 className="mb-3 text-sm font-semibold">How would you like to pay?</h3>
          <BillingPicker value={billing} onChange={setBilling} />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>
        ) : error || !data ? (
          <p className="py-16 text-center text-sm text-muted-foreground">The prices couldn't be loaded. Please try again in a minute.</p>
        ) : packages.length === 0 || !data.settings.sales_open ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Ads aren't on sale right now. Please check back soon.</p>
        ) : (
          <div className="mt-6 space-y-6">
            {packages.map((p) => (
              <article key={p.slug} className="grid gap-6 rounded-lg border border-border bg-card p-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
                <div className="flex flex-col">
                  <h3 className="font-display text-xl font-bold">{p.name}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Shows on: {p.sections.filter((s) => SECTION_LABELS[s]).map((s) => SECTION_LABELS[s]).join(", ")}
                  </p>
                  <div className="mt-4"><BillingTotal pkg={p} billing={billing} minOrder={data.settings.min_order_cents} /></div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {data.free[p.slug] ? `${data.free[p.slug]} of ${p.max_slots} places free` : "All places are taken right now"}
                  </p>
                  <Button asChild variant="outline" className="mt-4 self-start">
                    <Link to={`/dashboard?section=advertising&new=${p.slug}`}>Choose {p.name}</Link>
                  </Button>
                </div>
                <div className="min-w-0 self-center"><AdPreview ad={AD_EXAMPLES[p.slug]} /></div>
              </article>
            ))}
          </div>
        )}

        <h2 className="mt-14 font-display text-2xl font-bold md:text-3xl">How it works</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="border-t border-accent/40 pt-4">
              <h3 className="font-display text-lg font-semibold">{i + 1}. {s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-3xl text-sm text-muted-foreground">
          Ads never change member ratings or the order of search results. Each page has a fixed number of places, so it never fills up with ads.
          Want your own stays and tours listed instead? <Link to="/dashboard?section=listings" className="text-accent hover:underline">Add a listing</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
};

export default AdvertisePage;
