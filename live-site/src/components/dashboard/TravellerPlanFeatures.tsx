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
  { title: "Private messages", text: "Write to your connections, and ask trip authors about their trips.", to: "/messages", action: "Open Messages" },
  { title: "Travel Stories", text: "Read every story in full, and post your own stories, videos and live streams.", to: "/dashboard?section=articles", action: "Write a story" },
  { title: "Travel groups", text: "Start a group or post in one.", to: "/messages#groups", action: "See groups" },
  { title: "Unlimited AI plans", text: "Free members get 2 plans in all.", to: "/ai-trip-builder", action: "Plan a trip" },
  { title: "Offer advice", text: "Set your rate; members ask you and pay you directly.", to: "/dashboard?section=consultancy", action: "Set your rate" },
];

/**
 * What Plan 2: Creator adds for a Travel Blogger. Creator Studio and payouts are
 * checked on the server (plan or free week, plus the partner programme).
 */
export const CREATOR_PLAN_FEATURES: PlanFeature[] = [
  { title: "Everything in Traveller", text: "Full trip plans, contact details, messages, groups and unlimited AI plans.", to: "/search", action: "Find a trip" },
  { title: "Your code and booking links", text: "Ready-made links for flights, transfers, tours, tickets and eSIMs, with live clicks.", to: "/dashboard?section=creator", action: "Open Creator Studio" },
  { title: "A share of bookings", text: "80% of what TravelogueX earns from bookings through your links.", to: "/dashboard?section=payouts", action: "See your earnings" },
  { title: "A share of plans you bring", text: "30% to 60% of plans and listings bought by members you bring, for 12 months.", to: "/dashboard?section=creator", action: "Get your invite link" },
  { title: "Host group chats", text: "Start groups for your followers and post in them.", to: "/messages#groups", action: "See groups" },
  { title: "1 priority listing slot", text: "Your trips first in search for 2 countries and 2 trip types.", to: "/dashboard?section=subscription", action: "Set up your slot" },
];

/**
 * What Plan 3: Business adds for a Tourism Company. Listings themselves are free
 * for every member, so they are not sold here. The badge, spotlight and
 * social feature are switched on by our team once the plan is active.
 */
export const BUSINESS_PLAN_FEATURES: PlanFeature[] = [
  { title: "Everything in Creator", text: "Full trip plans, contact details, messages, groups and Creator Studio.", to: "/search", action: "Find a trip" },
  { title: "3 priority listing slots", text: "Your trips first in search for 6 countries and 6 trip types.", to: "/dashboard?section=business", action: "Set up your slots" },
  { title: "Homepage spotlight", text: "First place in Featured Trip Authors on the homepage.", to: "/", action: "See the homepage" },
  { title: "Verified business badge", text: "On your profile, member card and company page, once our team checks your company.", to: "/dashboard?section=business", action: "See your badge" },
  { title: "Social media feature", text: "Our team features your company on TravelogueX social media.", to: "/dashboard?section=business", action: "See Business tools" },
  { title: "Priority support", text: "Your questions go to the top of our queue.", to: "/dashboard?section=support", action: "Contact support" },
];

/** A plan's features on the dashboard: in use if paid, locked otherwise. */
export const PlanFeaturesCard = ({
  isPaid,
  planName,
  features,
  planLink = "/subscription",
}: {
  isPaid: boolean;
  planName: string;
  features: PlanFeature[];
  planLink?: string;
}) => (
  <section aria-label={`${planName} plan features`} className="rounded-lg border border-border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
      <h2 className="font-display text-base font-semibold text-foreground">
        {isPaid ? `Your ${planName} plan includes` : `What the ${planName} plan adds`}
      </h2>
      {!isPaid && (
        <Link to={planLink} className="text-xs text-accent hover:underline font-body">See the plan</Link>
      )}
    </div>
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {features.map((f) => (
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

/** The Traveller plan's features on the dashboard. */
const TravellerPlanFeatures = ({ isPaid }: { isPaid: boolean }) => (
  <PlanFeaturesCard isPaid={isPaid} planName="Traveller" features={TRAVELLER_PLAN_FEATURES} />
);

export default TravellerPlanFeatures;
