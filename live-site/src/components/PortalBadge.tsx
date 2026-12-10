import { getPortal } from "@/lib/portals";
import { cn } from "@/lib/utils";

/** The member's portal (Traveler, Travel Blogger, Travel Agent, Tourism Company) with its own icon and colour. */
const PortalBadge = ({ category, className }: { category?: string | null; className?: string }) => {
  const portal = getPortal(category);
  const Icon = portal.icon;
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold", className)}
      style={{ color: portal.ink, borderColor: `${portal.color}55`, backgroundColor: `${portal.color}14` }}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {portal.name}
    </span>
  );
};

export default PortalBadge;
