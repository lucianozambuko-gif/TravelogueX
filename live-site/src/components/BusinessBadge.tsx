import { BadgeCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useBusinessMembers } from "@/hooks/usePlan";

/**
 * "Verified business" badge for members on the Business plan whom the team has verified.
 * Renders nothing for everyone else.
 */
const BusinessBadge = ({ memberId, className = "" }: { memberId: string; className?: string }) => {
  const { data: businesses } = useBusinessMembers();
  if (!businesses?.get(memberId)) return null;
  return (
    <Badge className={`text-[10px] px-1.5 py-0 gap-1 bg-[#5FB0E9]/15 text-[#5FB0E9] border-[#5FB0E9]/30 ${className}`}>
      <BadgeCheck className="h-3 w-3" /> Verified business
    </Badge>
  );
};

export default BusinessBadge;
