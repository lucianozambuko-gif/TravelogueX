import { Handshake } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import SocialLinks from "@/components/SocialLinks";
import { useCreatorProfile, useSocialAccounts } from "@/hooks/useCreator";
import { formatFollowers } from "@/lib/creatorProgram";

/**
 * Public block on a member profile: partner badge and the member's social pages as
 * brand icons that open each page. Any portal can list social pages; follower counts
 * are shown for Travel Bloggers.
 */
const CreatorSocialBadges = ({ memberId, category }: { memberId: string; category?: string | null }) => {
  const { data: profile } = useCreatorProfile(memberId);
  const { data: accounts = [] } = useSocialAccounts(memberId);
  if (!profile && accounts.length === 0) return null;
  const isBlogger = category === "travel_blogger" || !!profile;
  const total = accounts.reduce((s, a) => s + a.followers, 0);
  const heading = isBlogger
    ? `Follow on social${total > 0 ? ` · ${formatFollowers(total)} followers` : ""}`
    : category === "tourism_company" ? "Find us on" : "Social pages";

  return (
    <div className="mb-4 space-y-2">
      {profile && profile.status === "active" && (
        <div className="flex flex-wrap items-center gap-1.5">
          {profile.cobranding && (
            <Badge className="gap-1 bg-accent text-accent-foreground text-[10px]"><Handshake className="h-2.5 w-2.5" /> TravelogueX Partner</Badge>
          )}
          {profile.brand_name && <span className="text-xs font-semibold text-foreground">{profile.brand_name}</span>}
          {profile.niche && <span className="text-xs text-muted-foreground">· {profile.niche}</span>}
        </div>
      )}
      {accounts.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{heading}</h3>
          <SocialLinks accounts={accounts} size="md" showFollowers={isBlogger} />
        </div>
      )}
    </div>
  );
};

export default CreatorSocialBadges;
