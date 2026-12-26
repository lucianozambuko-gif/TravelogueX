import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck, BadgePercent, Building2, Home, LifeBuoy, Megaphone, Star, Store } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTrialStatus } from "@/hooks/usePlan";
import type { DashboardSection } from "@/components/dashboard/DashboardSidebar";
import { formatDay } from "@/lib/formatDay";
import PrioritySlotsCard from "@/components/dashboard/PrioritySlotsCard";

type Props = { goTo: (s: DashboardSection) => void };

const Row = ({ icon: Icon, title, text, done }: { icon: typeof Star; title: string; text: string; done?: boolean }) => (
  <div className="flex items-start gap-3 rounded-lg border border-border p-3">
    <Icon className={`h-5 w-5 shrink-0 ${done ? "text-[#10B981]" : "text-accent"}`} />
    <div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      <p className="text-xs text-muted-foreground">{text}</p>
    </div>
  </div>
);

/** Plan 3 Business: what the plan gives and where each part stands. */
const BusinessTab = ({ goTo }: Props) => {
  const { user } = useAuth();
  const { data: trial } = useTrialStatus();
  const { data: subPlan } = useQuery({
    queryKey: ["my-paid-plan", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await (supabase.from("member_subscriptions") as any)
        .select("plan, expires_at")
        .eq("user_id", user!.id)
        .eq("status", "active")
        .gte("expires_at", new Date().toISOString())
        .order("expires_at", { ascending: false });
      return ((data ?? []) as { plan: string | null; expires_at: string }[]).find((r) => r.plan === "business") ?? null;
    },
  });
  const { data: profile } = useQuery({
    queryKey: ["my-business-profile", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await (supabase.rpc as any)("my_business_profile");
      return (data?.[0] ?? null) as { verified_at: string | null; social_featured_at: string | null } | null;
    },
  });

  const paidBusiness = !!subPlan;

  return (
    <div className="space-y-6 font-body">
      {!paidBusiness && (
        <Card className="border-accent/40">
          <CardContent className="p-6">
            <Building2 className="h-6 w-6 text-accent" />
            <p className="mt-2 font-semibold text-foreground">
              {trial?.in_trial ? "You're trying Business tools this week" : "Business tools come with Plan 3: Business"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              The verified badge, homepage spotlight, social media features and priority support start once you're on
              the paid Business plan.
            </p>
            <Link to="/subscription?plan=business">
              <Button className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark">See the Business plan</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {paidBusiness && (
        <p className="text-sm text-muted-foreground">
          Your Business plan runs until {formatDay(subPlan!.expires_at)}.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Row
          icon={BadgeCheck}
          title={profile?.verified_at ? "Verified business" : "Verified business badge"}
          text={
            profile?.verified_at
              ? "Your badge shows on your profile, member card and company page."
              : "Our team checks your company and turns on the badge, usually within 2 working days."
          }
          done={!!profile?.verified_at}
        />
        <Row
          icon={Home}
          title="Homepage spotlight"
          text={paidBusiness ? "You're shown first in Featured Trip Authors on the homepage." : "Business members are shown first on the homepage."}
          done={paidBusiness}
        />
        <Row
          icon={Megaphone}
          title="Social media feature"
          text={
            profile?.social_featured_at
              ? `Featured on TravelogueX social media on ${formatDay(profile.social_featured_at)}.`
              : "Our team features your company on TravelogueX social media. We'll contact you to plan it."
          }
          done={!!profile?.social_featured_at}
        />
        <Row icon={Star} title="3 priority listing slots" text={paidBusiness ? "Included with your plan. Pick their countries and trip types below." : "Your trips at the top of search for up to 6 countries and 6 trip types."} />
        <button type="button" onClick={() => goTo("listings")} className="text-left">
          <Row
            icon={Store}
            title="Your listings"
            text="Free for every member. Add up to 10 projects; our team checks each one before it goes live."
          />
        </button>
        <button type="button" onClick={() => goTo("advertising")} className="text-left">
          <Row icon={BadgePercent} title="Advertising" text="Run a labelled ad on the home page, Community-Based Tourism or articles. Paid separately, for as long as you choose." />
        </button>
        <Row icon={LifeBuoy} title="Priority support" text="Your questions go to the top of our queue." done={paidBusiness} />
      </div>

      {paidBusiness && <PrioritySlotsCard />}

      <Button variant="outline" onClick={() => goTo("support")}>Contact support</Button>
    </div>
  );
};

export default BusinessTab;
