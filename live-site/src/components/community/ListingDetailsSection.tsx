import { useQuery } from "@tanstack/react-query";
import { detailLines, loadListingDetails } from "@/lib/listingDetails";

/** The extra fields for this kind of listing (route, timetable, opening hours, rooms...), if the owner filled any. */
const ListingDetailsSection = ({ listingId, category }: { listingId: string; category: string }) => {
  const { data } = useQuery({
    queryKey: ["listing-details", listingId],
    queryFn: () => loadListingDetails(listingId),
    staleTime: 60_000,
  });
  const lines = detailLines(category, data);
  if (lines.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="font-semibold text-foreground">Details</h2>
      <dl className="mt-2 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        {lines.map((l) => (
          <div key={l.label} className={l.list ? "sm:col-span-2" : undefined}>
            <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{l.label}</dt>
            <dd className="mt-0.5 whitespace-pre-line text-foreground/90">{l.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default ListingDetailsSection;
