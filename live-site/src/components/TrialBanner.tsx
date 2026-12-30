import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { useTrialStatus } from "@/hooks/usePlan";
import { getPlan } from "@/lib/plans";

const PLAN_TAB = { premium: "subscription", bundle: "both", agent: "agent", business: "business" } as const;
const PLAN_ID = { premium: "traveler", bundle: "creator", agent: "agent", business: "business" } as const;

/**
 * Free-week reminder. Every new member gets 7 days of their portal's plan.
 * From day 6 (last 48 hours) and after it ends, members who haven't paid see this bar.
 */
const TrialBanner = () => {
  const { data: trial } = useTrialStatus();
  if (!trial || trial.paid || !trial.trial_ends_at) return null;

  const ends = new Date(trial.trial_ends_at);
  const msLeft = ends.getTime() - Date.now();
  const lastTwoDays = trial.in_trial && msLeft <= 48 * 3600 * 1000;
  const ended = !trial.in_trial;
  if (!lastTwoDays && !ended) return null;

  const plan = getPlan(PLAN_ID[trial.trial_plan] ?? "traveler");
  const when = ends.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });

  return (
    <div className="bg-accent text-accent-foreground">
      <div className="container flex flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2 text-center text-xs sm:text-sm font-body">
        <Clock className="h-4 w-4 shrink-0" />
        <span>
          {ended
            ? "Your free week has ended. Choose a plan to get messaging, contact details, full itineraries and your listings back."
            : `Your free week ends ${when}. Choose a plan now to keep everything.`}
        </span>
        <Link
          to={`/subscription?plan=${PLAN_TAB[trial.trial_plan] ?? "subscription"}`}
          className="rounded-md bg-secondary px-3 py-1 font-semibold text-secondary-foreground hover:opacity-90"
        >
          Choose {plan.name}
        </Link>
      </div>
    </div>
  );
};

export default TrialBanner;
