import { BadgeCheck } from "lucide-react";
import SocialIcon from "@/components/SocialIcon";
import { formatFollowers, getSocialPlatform, socialAccountUrl } from "@/lib/creatorProgram";
import type { SocialAccount } from "@/hooks/useCreator";
import { cn } from "@/lib/utils";

/** Icon colour that stays readable on the platform's brand colour. */
const iconColour = (platform: string) => (platform === "snapchat" ? "#111111" : "#FFFFFF");

interface Props {
  accounts: SocialAccount[];
  /** sm for cards, md for profile pages. */
  size?: "sm" | "md";
  /** Show the follower count under each icon. */
  showFollowers?: boolean;
  /**
   * The row sits inside a link (a member card). Nested links are invalid HTML, so the
   * icons become buttons that open the page in a new tab and don't open the card.
   */
  insideLink?: boolean;
  max?: number;
  className?: string;
}

/** A row of brand-coloured social icons; each one opens that member's page on the platform. */
const SocialLinks = ({ accounts, size = "sm", showFollowers = false, insideLink = false, max, className }: Props) => {
  if (accounts.length === 0) return null;
  const shown = max ? accounts.slice(0, max) : accounts;
  const extra = accounts.length - shown.length;
  const circle = size === "md" ? "h-10 w-10" : "h-8 w-8";
  const icon = size === "md" ? "h-5 w-5" : "h-4 w-4";

  return (
    <ul className={cn("flex flex-wrap items-start gap-2", className)}>
      {shown.map((a) => {
        const p = getSocialPlatform(a.platform);
        const url = socialAccountUrl(a);
        const label = `${p.label}${a.handle ? ` ${a.handle}` : ""}${a.followers ? ` · ${formatFollowers(a.followers)} followers` : ""}`;
        const face = (
          <span
            className={cn("relative inline-flex items-center justify-center rounded-full shadow-sm ring-2 ring-background transition-transform", circle, url && "group-hover/social:scale-110")}
            style={{ backgroundColor: p.color, color: iconColour(a.platform) }}
          >
            <SocialIcon platform={a.platform} className={icon} />
            {a.verified && (
              <BadgeCheck className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-background text-emerald-600" aria-label="verified" />
            )}
          </span>
        );
        const body = (
          <>
            {face}
            {showFollowers && a.followers > 0 && (
              <span className="text-[10px] font-semibold leading-none text-muted-foreground">{formatFollowers(a.followers)}</span>
            )}
          </>
        );
        const itemClass = "group/social flex flex-col items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-full";
        return (
          <li key={a.id}>
            {!url ? (
              <span className={itemClass} title={label}>{body}</span>
            ) : insideLink ? (
              <button
                type="button"
                className={itemClass}
                title={`Open ${label}`}
                aria-label={`Open ${label}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  window.open(url, "_blank", "noopener,noreferrer");
                }}
              >
                {body}
              </button>
            ) : (
              <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={itemClass} title={`Open ${label}`} aria-label={`Open ${label}`}>
                {body}
              </a>
            )}
          </li>
        );
      })}
      {extra > 0 && (
        <li className={cn("inline-flex items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground", circle)}>+{extra}</li>
      )}
    </ul>
  );
};

export default SocialLinks;
