import { Link } from "react-router-dom";
import { Check, Lock } from "lucide-react";

export interface PlanFeature {
  title: string;
  text: string;
  /** Where to use it. */
  to: string;
  action: string;
}

/**
 * What Plan 1: Traveler gives, each with a link to use it. Every one of these
 * is checked on the server (plan or free week), not just hidden in the page.
 */
export const TRAVELLER_PLAN_FEATURES: PlanFeature[] = [
  { title: "Full trip plans", text: "The day-by-day plan of every shared trip.", to: "/search", action: "Find a trip" },
  { title: "Contact details", text: "Reach trip authors and advisers by email or phone.", to: "/directory", action: "Browse members" },
  { title: "Private messages", text: "Write to any member, not only those who wrote first.", to: "/messages", action: "Open Messages" },
  { title: "Travel groups", text: "Start a group or post in one.", to: "/messages#groups", action: "See groups" },
  { title: "Unlimited AI plans", text: "Free members get 2 plans in all.", to: "/ai-trip-builder", action: "Plan a trip" },
  { title: "Offer advice", text: "Set your rate; members ask you and pay you directly.", to: "/dashboard?section=consultancy", action: "Set your rate" },
];

/** The Traveller plan's features on the dashboard: in use if paid, locked otherwise. */
const TravellerPlanFeatures = ({ isPaid }: { isPaid: boolean }) => (
  <section aria-labelledby="traveller-plan-features" className="rounded-lg border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
      <h2 id="traveller-plan-features" className="font-display text-base font-semibold text-foreground">
        {isPaid ? "Your Traveller plan includes" : "What the Traveller plan adds"}
      </h2>
      {!isPaid && (
        <Link to="/subscription" className="text-xs text-accent hover:underline font-body">See the plan</Link>
      )}
    </div>
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {TRAVELLER_PLAN_FEATURES.map((f) => (
        <li key={f.title} className="flex items-start gap-2.5 rounded-md border border-border/60 p-3">
          {isPaid ? (
            <Check className="h-4 w-4 text-accent shrink-0 mt-0.5" aria-label="Included" />
          ) : (
            <Lock className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" aria-label="Needs the plan" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground font-body">{f.title}</p>
            <p className="text-xs text-muted-foreground font-body">{f.text}</p>
            {isPaid && (
              <Link to={f.to} className="mt-1 inline-block text-xs text-accent hover:underline font-body">{f.action}</Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  </section>
);

export default TravellerPlanFeatures;
