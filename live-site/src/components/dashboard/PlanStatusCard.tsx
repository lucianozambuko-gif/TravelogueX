import { Link } from "react-router-dom";
import { Briefcase, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import FreeWeekPlanCard from "@/components/dashboard/FreeWeekPlanCard";
import { useAgentTier, quotesLeft } from "@/hooks/useAgentQuotes";
import { useSubscriptionPackages } from "@/hooks/useSubscriptionPackages";
import { useCurrency, useFormatFrom } from "@/contexts/CurrencyContext";
import { getPlan, type PlanId } from "@/lib/plans";

const PLAN_BY_PACKAGE: Record<string, PlanId> = {
  premium: "traveler",
  bundle: "creator",
  agent: "agent",
  business: "business",
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Complimentary owner plans run for decades: say so instead of showing a date 100 years away. */
const expiryLabel = (iso: string, monthly: boolean) => {
  const d = new Date(iso);
  if (d.getFullYear() - new Date().getFullYear() > 20) return "No expiry";
  return `${monthly ? "Paid until" : "Expires"} ${fmtDate(iso)}`;
};

interface Props {
  isPaid: boolean;
  subscription: { plan?: string | null; expires_at?: string | null } | null;
  /** The member's own portal (profile_category). */
  category?: string | null;
}

/**
 * The plan line on the dashboard. Travel Agents see their monthly plan or their free
 * Starter allowance; everyone else sees their plan or the upgrade banner.
 */
const PlanStatusCard = ({ isPaid, subscription, category }: Props) => {
  const isAgent = category === "travel_agent";
  const { data: tier } = useAgentTier(isAgent);
  const { premium, agent, agentCurrency, agentOnSale, planCurrency, ready } = useSubscriptionPackages();
  const { convert, format } = useCurrency();
  const fmtPlan = useFormatFrom(planCurrency);
  const agentPrice = ready && agentOnSale ? format(convert(agent, agentCurrency)) : null;

  if (isAgent && tier?.tier === "starter") {
    const left = quotesLeft(tier);
    return (
      <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-accent shrink-0" /> Starter (free)
          </h3>
          <p className="text-sm text-muted-foreground font-body mt-1">
            {left ?? 0} of {tier.quote_limit ?? 0} quotes left this month, and up to {tier.link_limit} booking links.
            Plan 4: Travel Agent gives you unlimited quotes, 20 links with click counts, WhatsApp enquiries and Creator Studio.
          </p>
        </div>
        <Link to="/subscription?plan=agent" className="shrink-0">
          <Button className="w-full sm:w-auto bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">
            {agentPrice ? `Get Plan 4 for ${agentPrice}/month` : "See Plan 4"}
          </Button>
        </Link>
      </div>
    );
  }

  if (!isPaid) {
    return (
      <div className="bg-accent/10 border border-accent/30 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-base font-bold text-foreground flex items-center gap-2">
            <Crown className="h-4 w-4 text-accent shrink-0" /> Upgrade to Plan 1: Traveler, {ready ? fmtPlan(premium) : "…"}/year
          </h3>
          <p className="text-sm text-muted-foreground font-body mt-1">
            Unlock AI Trip Builder, community posts, private messaging, and full member profiles.
          </p>
        </div>
        <Link to="/subscription" className="shrink-0">
          <Button className="w-full sm:w-auto bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">Upgrade now</Button>
        </Link>
      </div>
    );
  }

  if (!subscription?.expires_at) return <FreeWeekPlanCard />;

  const planId = PLAN_BY_PACKAGE[subscription.plan ?? ""] ?? (isAgent ? "agent" : "traveler");
  const plan = getPlan(planId);
  const monthly = plan.billing === "month";
  const daysLeft = Math.ceil((new Date(subscription.expires_at).getTime() - Date.now()) / 86_400_000);
  const endingSoon = monthly && daysLeft <= 5;

  return (
    <div className={`${endingSoon ? "bg-accent/10 border-accent/40" : "bg-accent/5 border-accent/20"} border rounded-lg p-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {monthly ? <Briefcase className="h-5 w-5 text-accent shrink-0" /> : <Crown className="h-5 w-5 text-accent shrink-0" />}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground font-body">Plan {plan.number}: {plan.name}</p>
            <p className="text-xs text-muted-foreground font-body">
              {expiryLabel(subscription.expires_at, monthly)}
              {endingSoon && ". Pay the next month to keep unlimited quotes and your links."}
            </p>
          </div>
        </div>
        {monthly ? (
          <Link to="/subscription?plan=agent" className="shrink-0">
            <Button size="sm" className="w-full sm:w-auto bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">
              Pay next month{agentPrice ? ` (${agentPrice})` : ""}
            </Button>
          </Link>
        ) : (
          <Link to="/subscription" className="shrink-0">
            <Button variant="outline" size="sm" className="w-full sm:w-auto font-body text-xs">Manage</Button>
          </Link>
        )}
      </div>
    </div>
  );
};

export default PlanStatusCard;
