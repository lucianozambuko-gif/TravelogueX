import { ExternalLink, Link2 } from "lucide-react";
import { useAgentPublicLinks } from "@/hooks/useAgentLinks";
import { outPath } from "@/lib/agentLinks";

/**
 * A travel agent's own booking (affiliate) links on their public profile.
 * Links go through /out/<id>, so the site's partner script can't change them.
 */
const AgentBookingLinks = ({ memberId, firstName }: { memberId: string; firstName: string }) => {
  const { data: links = [] } = useAgentPublicLinks(memberId);
  if (links.length === 0) return null;
  return (
    <div className="mb-4">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1">
        <Link2 className="h-3 w-3" /> Book with {firstName}'s partners
      </h3>
      <ul className="space-y-1.5">
        {links.map((l) => (
          <li key={l.id}>
            <a
              href={outPath(l.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-2 rounded-md border border-border px-2.5 py-1.5 hover:border-accent"
            >
              <ExternalLink className="h-3 w-3 mt-0.5 shrink-0 text-muted-foreground group-hover:text-accent" />
              <span className="min-w-0">
                <span className="block text-xs text-foreground group-hover:text-accent">{l.label}</span>
                <span className="block text-[10px] text-muted-foreground">
                  {l.description ? `${l.description} · ` : ""}{l.host}
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-[10px] text-muted-foreground mt-1.5">
        You book on the partner's site. Arrangements are between you, {firstName} and the partner; TravelogueX
        isn't part of the booking.
      </p>
    </div>
  );
};

export default AgentBookingLinks;
