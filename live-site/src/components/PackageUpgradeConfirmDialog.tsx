import { Check, CalendarClock, Zap, RefreshCcw, CreditCard, Clock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useCurrency } from "@/contexts/CurrencyContext";

export interface UpgradeLineItem {
  label: string;
  amount: number;
  detail?: string;
}

interface PackageUpgradeConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Plan being purchased — drives copy for "what changes immediately". */
  planType: "subscription" | "priority" | "bundle" | "business" | "agent";
  /** How long one payment lasts (the monthly Travel Agent plan is "month"). */
  period?: "year" | "month";
  /** Currency the line items are priced in (ZAR for every plan since 22 Dec 2026). */
  amountCurrency?: string;
  /** Human-readable plan name displayed in the header. */
  planName: string;
  /** Currency symbol prefix (the platform charges in EUR by default). */
  currencySymbol?: string;
  /** Itemised lines that compose the total. */
  lineItems: UpgradeLineItem[];
  /** Final amount the buyer will be charged today. */
  total: number;
  /** Date the plan starts (defaults to "today" in the UI). */
  startsAt?: Date;
  /** Date the plan renews / expires. */
  nextBillingDate: Date;
  /** Whether the buyer already has an active sub being upgraded. */
  isUpgrade?: boolean;
  /** Existing subscription expiry — surfaces remaining-time messaging. */
  currentExpiresAt?: Date;
  /** Called when the user confirms — should kick off the PayFast flow. */
  onConfirm: () => void;
  /** Disable the confirm button while the parent is processing. */
  isProcessing?: boolean;
}

const formatDate = (date: Date): string =>
  date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

const daysBetween = (a: Date, b: Date): number =>
  Math.max(0, Math.ceil((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)));

/**
 * Confirmation gate shown before a member is redirected to PayFast.
 * Surfaces the price breakdown, what activates immediately, and what
 * happens at the renewal date — so the member can review the full
 * impact of the upgrade before they pay.
 */
export const PackageUpgradeConfirmDialog = ({
  open,
  onOpenChange,
  planType,
  planName,
  currencySymbol = "€",
  lineItems,
  total,
  startsAt,
  nextBillingDate,
  isUpgrade = false,
  currentExpiresAt,
  onConfirm,
  isProcessing = false,
  period = "year",
  amountCurrency = "ZAR",
}: PackageUpgradeConfirmDialogProps) => {
  const { convert, format } = useCurrency();
  // Line item amounts arrive in EUR (the platform's base currency) or the
  // package's own currency; render them in the visitor's active currency.
  const showEur = (amount: number) => format(convert(amount, amountCurrency));
  const monthly = period === "month";
  const term = monthly ? "month" : "full year";
  const today = startsAt ?? new Date();
  const remainingDays = currentExpiresAt ? daysBetween(today, currentExpiresAt) : 0;

  const immediateChanges: { label: string; description: string }[] = [];
  if (planType === "subscription" || planType === "bundle" || planType === "business" || planType === "agent") {
    immediateChanges.push({
      label: "Premium membership unlocked",
      description:
        "Full access to member profiles, contact details, complete itineraries, travel maps and private messaging — available the moment payment clears.",
    });
  }
  if (planType === "priority" || planType === "bundle" || planType === "business") {
    immediateChanges.push({
      label: "Priority listing activated",
      description:
        "Your trips matching the selected countries and classifications are boosted to the top of search results immediately after payment confirmation.",
    });
  }
  if (planType === "business") {
    immediateChanges.push({
      label: "Business support starts",
      description:
        "Our team contacts you to plan your homepage and social media features. You can add your company listings from your dashboard straight away.",
    });
  }
  if (planType === "agent") {
    immediateChanges.push({
      label: "Travel agent tools on",
      description:
        "Organised trips, enquiries, quotes and your own booking links work for the month you pay for. If you pay before your current month ends, the new month starts when it ends.",
    });
  }
  if (monthly && (planType === "bundle" || planType === "business")) {
    immediateChanges.push({
      label: "One month per payment",
      description:
        "Your plan runs for the month you pay for. If you pay before your current month ends, the new month starts when it ends.",
    });
  }

  // Items that DO NOT change today — they're queued for the next renewal cycle.
  const renewalChanges: { label: string; description: string }[] = [
    {
      label: "No automatic renewal",
      description: `On ${formatDate(nextBillingDate)} this plan will expire. We do not auto-charge — you'll be invited to renew manually if you'd like to continue.`,
    },
    {
      label: "Price subject to change at renewal",
      description:
        `Your renewal price will reflect the prevailing rates at that time. Today's checkout locks in the current price for the ${term}.`,
    },
    {
      label: "Plan changes apply only at renewal",
      description:
        "Switching tiers, adding more priority slots, or changing countries/classifications at renewal time will only take effect when you renew — your current entitlements stay locked in until then.",
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            Confirm your {planName}
          </DialogTitle>
          <DialogDescription className="font-body text-sm">
            Review what changes today and what happens at renewal before you
            continue to PayFast.
          </DialogDescription>
        </DialogHeader>

        {/* Upgrade context — only when buyer already holds an active plan */}
        {isUpgrade && currentExpiresAt && remainingDays > 0 && (
          <section
            className="rounded-lg border border-accent/40 bg-accent/10 p-3 flex items-start gap-2"
            aria-label="Existing subscription notice"
          >
            <Clock className="h-4 w-4 text-accent mt-0.5 shrink-0" />
            <div className="font-body text-xs text-foreground leading-relaxed">
              <p className="font-semibold mb-0.5">
                You have {remainingDays} day{remainingDays === 1 ? "" : "s"} left
                on your current plan.
              </p>
              <p className="text-muted-foreground">
                The new entitlements activate immediately and stack on top of
                what you already have. Your renewal date resets to{" "}
                <span className="text-foreground font-medium">
                  {formatDate(nextBillingDate)}
                </span>{" "}
                — the unused days from your current plan are not lost; they're
                effectively rolled into the new {monthly ? "month" : "12-month term"}.
              </p>
            </div>
          </section>
        )}

        {/* Price breakdown */}
        <section
          className="rounded-lg border border-border bg-card p-4"
          aria-label="Price breakdown"
        >
          <h3 className="font-display text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-accent" />
            Price breakdown
          </h3>
          <ul className="space-y-2 font-body text-sm">
            {lineItems.map((item, i) => (
              <li
                key={`${item.label}-${i}`}
                className="flex items-start justify-between gap-3 text-muted-foreground"
              >
                <div className="min-w-0">
                  <p className="text-foreground">{item.label}</p>
                  {item.detail && (
                    <p className="text-xs text-muted-foreground">
                      {item.detail}
                    </p>
                  )}
                </div>
                <span className="text-foreground tabular-nums">
                  {showEur(item.amount)}
                </span>
              </li>
            ))}
          </ul>
          <Separator className="my-3" />
          <div className="flex items-center justify-between font-display">
            <span className="text-sm font-semibold text-foreground">
              Total today
            </span>
            <span className="text-xl font-bold text-foreground tabular-nums">
              {showEur(total)}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground font-body mt-2">
            One-time charge processed securely by PayFast. No recurring
            payments.
          </p>
        </section>

        {/* Immediate changes */}
        <section
          className="rounded-lg border border-accent/30 bg-accent/5 p-4"
          aria-label="What changes immediately"
        >
          <h3 className="font-display text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
            <Zap className="h-4 w-4 text-accent" />
            Activates immediately
            <Badge variant="secondary" className="text-[10px]">
              {formatDate(today)}
            </Badge>
          </h3>
          <ul className="space-y-2.5">
            {immediateChanges.map((change) => (
              <li key={change.label} className="flex items-start gap-2">
                <Check className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <p className="font-body text-sm font-medium text-foreground">
                    {change.label}
                  </p>
                  <p className="font-body text-xs text-muted-foreground leading-relaxed">
                    {change.description}
                  </p>
                </div>
              </li>
            ))}
            {isUpgrade && (
              <li className="flex items-start gap-2">
                <Check className="h-4 w-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <p className="font-body text-sm font-medium text-foreground">
                    Existing benefits remain in effect
                  </p>
                  <p className="font-body text-xs text-muted-foreground leading-relaxed">
                    The new plan is layered on top of your current entitlements
                    — nothing you already have is removed or shortened.
                  </p>
                </div>
              </li>
            )}
          </ul>
        </section>

        {/* Renewal */}
        <section
          className="rounded-lg border border-border bg-secondary/30 p-4"
          aria-label="What happens at renewal"
        >
          <h3 className="font-display text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-accent" />
            Next billing date
          </h3>
          <p className="font-body text-sm text-foreground mb-3">
            <span className="font-semibold">{formatDate(nextBillingDate)}</span>{" "}
            <span className="text-muted-foreground">
              ({monthly ? "one month from today" : "12 months from today"})
            </span>
          </p>

          <h4 className="font-display text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-2">
            <RefreshCcw className="h-3 w-3" />
            What happens then
          </h4>
          <ul className="space-y-2">
            {renewalChanges.map((change) => (
              <li key={change.label} className="flex items-start gap-2">
                <span className="font-body text-muted-foreground min-w-[6px]">
                  •
                </span>
                <div>
                  <p className="font-body text-sm font-medium text-foreground">
                    {change.label}
                  </p>
                  <p className="font-body text-xs text-muted-foreground leading-relaxed">
                    {change.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <DialogFooter className="flex-col-reverse sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isProcessing}
            className="font-body"
          >
            Cancel
          </Button>
          <Button
            onClick={onConfirm}
            disabled={isProcessing}
            className="bg-accent text-accent-foreground hover:bg-gold-dark font-body"
          >
            {isProcessing ? (
              "Redirecting to PayFast..."
            ) : (
              <>
                <CreditCard className="h-4 w-4 mr-2" />
                Confirm &amp; pay {showEur(total)}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default PackageUpgradeConfirmDialog;
