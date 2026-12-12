import { Briefcase } from "lucide-react";
import { useMemberOffers } from "@/hooks/usePlan";

/**
 * "Organised by <agent>" on trip cards in search. Shown only while the
 * author's plan still lets them offer organised trips, the same check the
 * trip page uses, so a lapsed plan never advertises a trip they can't sell.
 */
const OrganisedByBadge = ({
  memberId,
  name,
  className = "",
  fallback = null,
}: {
  memberId: string;
  name: string;
  className?: string;
  /** Shown instead when the trip isn't on offer right now. */
  fallback?: React.ReactNode;
}) => {
  const { data: offers } = useMemberOffers(memberId || null);
  if (!offers?.organised_trips) return <>{fallback}</>;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400 font-body ${className}`}
      title="An organised trip you can book with this travel agent"
    >
      <Briefcase className="h-2.5 w-2.5" />
      Organised by {name}
    </span>
  );
};

export default OrganisedByBadge;
