import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTrialStatus } from "@/hooks/usePlan";
import { getPlan } from "@/lib/plans";

const PLAN_TAB = { premium: "subscription", bundle: "both", agent: "agent", business: "business" } as const;
const PLAN_ID = { premium: "traveler", bundle: "creator", agent: "agent", business: "business" } as const;

/**
 * Shown on the dashboard during a member's free week, when they have every feature of their
 * portal's plan but no paid plan yet (so there is no subscription row to show).
 */
const FreeWeekPlanCard = () => {
  const { data: trial } = useTrialStatus();
  if (!trial || trial.paid || !trial.in_trial || !trial.trial_ends_at) return null;

  const plan = getPlan(PLAN_ID[trial.trial_plan] ?? "traveler");
  const ends = new Date(trial.trial_ends_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="bg-accent/5 border border-accent/20 rounded-lg p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5 text-accent" />
          <div>
            <p className="text-sm font-semibold text-foreground font-body">
              Free week of Plan {plan.number}: {plan.name}
            </p>
            <p className="text-xs text-muted-foreground font-body">
              Ends {ends}. Choose a plan before then to keep everything your portal gives you.
            </p>
          </div>
        </div>
        <Link to={`/subscription?plan=${PLAN_TAB[trial.trial_plan] ?? "subscription"}`}>
          <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">
            Choose {plan.name}
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default FreeWeekPlanCard;
