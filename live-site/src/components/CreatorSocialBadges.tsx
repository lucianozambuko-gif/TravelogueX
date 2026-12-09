import { BadgeCheck, Handshake } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useCreatorProfile, useSocialAccounts } from "@/hooks/useCreator";
import { formatFollowers, getSocialPlatform } from "@/lib/creatorProgram";

/** Public block on a member profile: partner badge and social platforms with follower counts. */
const CreatorSocialBadges = ({ memberId }: { memberId: string }) => {
  const { data: profile } = useCreatorProfile(memberId);
  const { data: accounts = [] } = useSocialAccounts(memberId);
  if (!profile && accounts.length === 0) return null;
  const total = accounts.reduce((s, a) => s + a.followers, 0);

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
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Social following · {formatFollowers(total)}
          </h3>
          <ul className="flex flex-wrap gap-1.5">
            {accounts.map((a) => {
              const p = getSocialPlatform(a.platform);
              const body = (
                <>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                  {p.label} <strong className="text-foreground">{formatFollowers(a.followers)}</strong>
                  {a.verified && <BadgeCheck className="h-3 w-3 text-emerald-600" aria-label="verified" />}
                </>
              );
              return (
                <li key={a.id}>
                  {a.url ? (
                    <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:border-accent" title={a.handle}>
                      {body}
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground" title={a.handle}>{body}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default CreatorSocialBadges;
