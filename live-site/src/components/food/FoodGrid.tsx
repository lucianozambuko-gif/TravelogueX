import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ListingCard from "@/components/community/ListingCard";
import { useCompanyPageLinks } from "@/hooks/useCompanyPages";
import type { CBTListing } from "@/hooks/useCbtListings";

/** Food listings as cards. */
export const FoodGrid = ({ items }: { items: CBTListing[] }) => {
  const { data: companies = {} } = useCompanyPageLinks();
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((l) => (
        <ListingCard key={l.id} listing={l} company={l.ownerId ? companies[l.ownerId] : null} />
      ))}
    </div>
  );
};

export const FoodGridLoading = () => (
  <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
    {[1, 2, 3].map((i) => (
      <Skeleton key={i} className="h-72 w-full rounded-2xl" />
    ))}
  </div>
);

/** What shows before any business has listed: an honest note and the way to be the first. */
export const FoodEmpty = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
    <UtensilsCrossed className="mx-auto h-7 w-7 text-accent" />
    <p className="mt-3 font-semibold text-foreground">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{children}</p>
    <Button asChild className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark">
      <Link to="/dashboard?section=listings">List your food business free</Link>
    </Button>
  </div>
);
