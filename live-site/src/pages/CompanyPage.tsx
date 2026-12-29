import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, Building2, Eye, Globe, Mail, MapPin, Phone } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ExampleNotice from "@/components/community/ExampleNotice";
import ListingCard from "@/components/community/ListingCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCompanyListings, useCompanyPage } from "@/hooks/useCompanyPages";
import { tierRank } from "@/hooks/useCbtListings";
import { companyPageState } from "@/lib/companyPages";
import { countryName } from "@/lib/listingCountry";
import { isExampleId } from "@/lib/exampleListings";
import BusinessBadge from "@/components/BusinessBadge";
import { supabase } from "@/integrations/supabase/client";

/** Public page for a member's listings (any portal): their details and their approved listings. */

const OWNER_LABEL: Record<string, string> = {
  tourism_company: "Tourism company",
  travel_agent: "Travel agent",
  travel_blogger: "Travel blogger",
  traveler: "Local host",
};
const CompanyPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data: page, isLoading } = useCompanyPage(slug);
  const { data: listings = [], isLoading: listingsLoading } = useCompanyListings(page?.owner_id);
  // The owner's member id (for the "Verified business" badge) and portal (for the label).
  const { data: owner } = useQuery({
    queryKey: ["company-owner-member", page?.owner_id ?? null],
    enabled: !!page?.owner_id && !isExampleId(page.owner_id),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("members").select("id, profile_category").eq("user_id", page!.owner_id).maybeSingle();
      return data ? { id: data.id as string, category: (data.profile_category as string | null) ?? "" } : null;
    },
  });

  useEffect(() => {
    if (!page) return;
    const before = document.title;
    document.title = `${isExampleId(page.owner_id) ? "Example: " : ""}${page.name} · TravelogueX`;
    return () => {
      document.title = before;
    };
  }, [page]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-8">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-8 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
        <SiteFooter />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteHeader />
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-16 text-center font-body">
          <Building2 className="h-8 w-8 text-accent" />
          <p className="mt-3 font-semibold text-foreground">This company page isn't available.</p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            The address may be wrong, or the company hasn't made its page public yet.
          </p>
          <Button asChild variant="outline" className="mt-4 rounded-full">
            <Link to="/community-tourism">Browse community tourism</Link>
          </Button>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const place = [page.city, page.country ? countryName(page.country) : ""].filter(Boolean).join(", ");
  const example = isExampleId(page.owner_id);
  const state = companyPageState(page);
  const sorted = [...listings].sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || b.createdAt - a.createdAt);
  const initials = page.name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const hasContact = !!(page.website || page.public_email || page.public_phone);

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      {example && (
        <div className="mx-auto w-full max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
          <ExampleNotice what="host" />
        </div>
      )}

      {!page.is_visible && (
        <div className="border-b border-accent/40 bg-accent/10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 text-sm font-body sm:px-6 lg:px-8">
            <Eye className="h-4 w-4 text-accent" />
            <span className="font-semibold text-foreground">
              {page.viewer_is_owner ? "Preview: only you and our team can see this page." : "Admin preview: this page isn't public."}
            </span>
            <span className="text-muted-foreground">{state.text}</span>
            {page.viewer_is_owner && (
              <Link to="/dashboard?section=listings" className="font-semibold text-accent hover:underline">
                Edit your page
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="flex-1">
        <section className="relative">
          <div className="h-40 w-full overflow-hidden bg-gradient-to-br from-primary/15 via-muted to-accent/15 sm:h-56">
            {page.cover_url && (
              <img src={page.cover_url} alt="" className="h-full w-full object-cover" />
            )}
          </div>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="-mt-10 flex flex-col gap-4 sm:-mt-12 sm:flex-row sm:items-end">
              <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-background bg-card text-xl font-semibold text-accent shadow-sm sm:h-24 sm:w-24">
                {page.logo_url ? (
                  <img src={page.logo_url} alt={`${page.name} logo`} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <div className="pb-1">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
                  {example ? "Example host" : OWNER_LABEL[owner?.category ?? ""] ?? "Tourism company"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-semibold leading-tight sm:text-3xl">{page.name}</h1>
                  {owner && <BusinessBadge memberId={owner.id} />}
                </div>
                {page.tagline && <p className="mt-1 text-muted-foreground font-body">{page.tagline}</p>}
                {place && (
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" /> {place}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-3 lg:px-8">
          <aside className="space-y-4 lg:order-2">
            {hasContact && (
              <div className="rounded-2xl border border-border bg-card p-5 font-body">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Contact</h2>
                <div className="mt-3 space-y-2 text-sm">
                  {page.website && (
                    <a
                      href={page.website}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="flex items-center gap-2 font-medium text-accent hover:underline"
                    >
                      <Globe className="h-4 w-4 shrink-0" />
                      <span className="truncate">{page.website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  )}
                  {page.public_email && (
                    <a href={`mailto:${page.public_email}`} className="flex items-center gap-2 text-foreground hover:text-accent">
                      <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{page.public_email}</span>
                    </a>
                  )}
                  {page.public_phone && (
                    <p className="flex items-center gap-2 text-foreground">
                      <Phone className="h-4 w-4 shrink-0 text-muted-foreground" /> {page.public_phone}
                    </p>
                  )}
                </div>
              </div>
            )}
            <Link
              to="/community-tourism"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-accent font-body"
            >
              <ArrowLeft className="h-3 w-3" /> All community tourism projects
            </Link>
          </aside>

          <main className="space-y-8 lg:col-span-2 lg:order-1">
            {page.about && (
              <section>
                <h2 className="font-display text-lg font-semibold">About {page.name}</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground font-body">{page.about}</p>
              </section>
            )}

            <section>
              <h2 className="font-display text-lg font-semibold">
                {example ? "Example projects and stays" : "Projects and stays"}{listings.length > 0 ? ` (${listings.length})` : ""}
              </h2>
              {listingsLoading ? (
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {[1, 2].map((i) => (
                    <Skeleton key={i} className="h-72 w-full rounded-2xl" />
                  ))}
                </div>
              ) : sorted.length > 0 ? (
                <div className="mt-4 grid gap-5 md:grid-cols-2">
                  {sorted.map((l) => (
                    <ListingCard key={l.id} listing={l} />
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground font-body">No live listings yet.</p>
              )}
            </section>
          </main>
        </div>
      </div>

      <SiteFooter />
    </div>
  );
};

export default CompanyPage;
