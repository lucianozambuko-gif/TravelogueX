import { Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

type UpgradePlan = "subscription" | "priority" | "both";

interface SubscriberGateProps {
  feature: string;
  /**
   * Pre-select a plan tab on the /subscription page when a member clicks
   * the upgrade CTA. Defaults to "subscription" (Premium Membership).
   */
  plan?: UpgradePlan;
}

const SubscriberGate = ({ feature, plan = "subscription" }: SubscriberGateProps) => {
  const { user } = useAuth();
  const targetPath = user ? `/subscription?plan=${plan}` : "/register";
  const ctaLabel = user ? "Upgrade Package" : "Upgrade to Access";

  return (
    <div className="bg-secondary/50 border border-border rounded-lg p-6 text-center">
      <Lock className="h-5 w-5 text-muted-foreground mx-auto mb-3" />
      <h4 className="font-display text-sm font-semibold text-foreground mb-1">
        Subscriber Access Required
      </h4>
      <p className="text-xs text-muted-foreground mb-4 max-w-xs mx-auto">
        {feature} is available exclusively to premium subscribers.
      </p>
      <Link to={targetPath}>
        <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">
          {ctaLabel}
        </Button>
      </Link>
    </div>
  );
};

export default SubscriberGate;
