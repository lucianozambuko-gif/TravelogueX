import { Link } from "react-router-dom";
import { Briefcase } from "lucide-react";
import { useMyAgentStats } from "@/hooks/useAgentContact";
import { useAgentTier, quotesLeft } from "@/hooks/useAgentQuotes";

interface Stat {
  label: string;
  value: string | number;
  to: string;
}

/** A Travel Agent's numbers at the top of the Overview, each opening the section behind it. */
const AgentStatsCard = () => {
  const { data: stats } = useMyAgentStats();
  const { data: tier } = useAgentTier();
  if (!stats || !tier || tier.tier === "none") return null;
  const paid = tier.tier === "paid";
  const left = quotesLeft(tier);

  const items: Stat[] = [
    { label: "Unread messages", value: stats.unread_enquiries, to: "/messages" },
    { label: "Quote requests (30 days)", value: stats.quote_requests_30d, to: "/dashboard?section=inquiries" },
    { label: "Open quotes", value: stats.open_quotes, to: "/dashboard?section=quotes" },
    { label: "Accepted (30 days)", value: stats.accepted_30d, to: "/dashboard?section=quotes" },
    paid
      ? { label: "Quotes this month", value: stats.quotes_this_month, to: "/dashboard?section=quotes" }
      : { label: "Free quotes left", value: `${left ?? 0}/${tier.quote_limit ?? 0}`, to: "/subscription?plan=agent" },
    paid
      ? { label: "Link clicks", value: stats.link_clicks, to: "/dashboard?section=links" }
      : { label: "Link clicks", value: "Plan 4", to: "/subscription?plan=agent" },
  ];
  if (paid && stats.whatsapp_on) {
    items.push({ label: "WhatsApp taps (30 days)", value: stats.whatsapp_taps_30d, to: "/dashboard?section=links" });
  }

  return (
    <div className="bg-card border border-border rounded-lg p-4 space-y-3">
      <h2 className="font-display text-base font-semibold text-foreground flex items-center gap-2">
        <Briefcase className="h-4 w-4 text-accent" /> Your agent work
      </h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {items.map((s) => (
          <Link
            key={s.label}
            to={s.to}
            className="rounded-md bg-muted/40 p-3 hover:bg-muted/70 transition-colors"
          >
            <p className="font-display text-lg font-bold text-foreground leading-tight">{s.value}</p>
            <p className="text-[11px] text-muted-foreground font-body">{s.label}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default AgentStatsCard;
