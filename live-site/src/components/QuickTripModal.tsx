import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles, Lock, MapPin, Calendar, Sun, Mountain, AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { useFreeTrips } from "@/hooks/useFreeTrips";
import { getEdgeFunctionErrorMessage } from "@/lib/edgeFunctionError";

export interface QuickTripTeaser {
  title: string;
  summary: string;
  countries: string[];
  suggestedDays: number;
  bestSeason: string;
  highlights: string[];
  difficulty: "Easy" | "Moderate" | "Challenging";
}

interface QuickTripModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onTeaserReady?: (query: string, teaser: QuickTripTeaser) => void;
}

const QuickTripModal = ({ open, onOpenChange, query, onTeaserReady }: QuickTripModalProps) => {
  const { user } = useAuth();
  const { isPaid } = useIsViewerPaid();
  const { remaining } = useFreeTrips();
  // Members get 2 full plans free; after that the full plan needs premium.
  const canBuild = isPaid || (!!user && remaining > 0);
  const upgradeHref = canBuild ? "/ai-trip-builder" : user ? "/subscription?plan=subscription" : "/register";
  const upgradeLabel = isPaid
    ? "Build the full plan"
    : user
    ? remaining > 0
      ? `Build it free (${remaining} left)`
      : "Upgrade to unlock"
    : "Get 2 full plans free";
  const [teaser, setTeaser] = useState<QuickTripTeaser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const cancelledRef = useRef(false);

  const fetchTeaser = useCallback(async () => {
    if (!query) return;
    cancelledRef.current = false;
    setLoading(true);
    setError(null);
    setTeaser(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke("ai-quick-trip", {
        body: { query },
      });
      if (cancelledRef.current) return;
      if (fnErr) throw fnErr;
      if (data?.error) throw new Error(data.error);
      if (!data?.teaser) throw new Error("The AI didn't return a preview this time. Please tap Generate again.");
      const t = data.teaser as QuickTripTeaser;
      setTeaser(t);
      onTeaserReady?.(query, t);
    } catch (e: any) {
      if (cancelledRef.current) return;
      // supabase-js hides the function's own message behind "Edge Function
      // returned a non-2xx status code"; read the real reason instead.
      const message = await getEdgeFunctionErrorMessage(e, "Could not generate a teaser. Please try again.");
      if (cancelledRef.current) return;
      setError(message);
    } finally {
      if (!cancelledRef.current) setLoading(false);
    }
  }, [query, onTeaserReady]);

  useEffect(() => {
    if (!open || !query) return;
    void fetchTeaser();
    return () => {
      cancelledRef.current = true;
    };
    // attempt is included so retrying re-runs the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query, attempt]);

  const handleOpenChange = (next: boolean) => {
    // Prevent closing the dialog while a request is in flight so users
    // don't accidentally dismiss the loading state on mobile.
    if (!next && loading) return;
    if (!next) {
      // reset on close so reopening starts fresh
      setTeaser(null);
      setError(null);
      setAttempt(0);
    }
    onOpenChange(next);
  };

  const handleRetry = () => {
    setAttempt((a) => a + 1);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="w-[calc(100%-2rem)] max-w-lg max-h-[85vh] overflow-y-auto rounded-lg p-4 sm:p-6"
        onInteractOutside={(e) => {
          if (loading) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (loading) e.preventDefault();
        }}
      >
        <DialogHeader>
          <div className="flex items-center gap-2 mb-1">
            <Sparkles className="h-4 w-4 text-accent" />
            <span className="text-[10px] font-body font-semibold uppercase tracking-[0.2em] text-accent">
              AI Trip Teaser · Free Preview
            </span>
          </div>
          <DialogTitle className="font-display text-xl text-foreground text-left">
            {loading ? "Generating your trip preview…" : error ? "We couldn't draft this trip yet" : teaser?.title || "Trip preview"}
          </DialogTitle>
        </DialogHeader>

        {loading && (
          <div className="space-y-3 py-2" role="status" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-body text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" />
              <span>Drafting your trip — this usually takes 5–15 seconds…</span>
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
            <div className="grid grid-cols-3 gap-2 pt-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        )}

        {error && !loading && (
          <div className="space-y-3">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs font-body">{error}</AlertDescription>
            </Alert>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button
                onClick={handleRetry}
                size="sm"
                className="bg-accent text-accent-foreground hover:bg-gold-dark font-body"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                Generate again
              </Button>
              <Button
                onClick={() => handleOpenChange(false)}
                size="sm"
                variant="outline"
                className="font-body"
              >
                Close
              </Button>
            </div>
          </div>
        )}

        {teaser && !loading && !error && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground font-body leading-relaxed">
              {teaser.summary}
            </p>

            {/* Quick stats */}
            <div className="grid grid-cols-3 gap-2">
              <Stat icon={Calendar} label="Suggested" value={`${teaser.suggestedDays} days`} />
              <Stat icon={Sun} label="Best season" value={teaser.bestSeason} />
              <Stat icon={Mountain} label="Difficulty" value={teaser.difficulty} />
            </div>

            {/* Countries */}
            <div>
              <h3 className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                <MapPin className="inline h-3 w-3 mr-1 -mt-0.5" />
                Countries covered
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {teaser.countries.map((c) => (
                  <Badge key={c} variant="secondary" className="font-body">
                    {c}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Highlights */}
            <div>
              <h3 className="text-xs font-body font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Highlights
              </h3>
              <ul className="space-y-1.5">
                {teaser.highlights.map((h, i) => (
                  <li key={i} className="text-sm font-body text-foreground flex items-start gap-2">
                    <span className="text-accent mt-1.5 inline-block h-1 w-1 rounded-full bg-accent shrink-0" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Full plan: open for premium members, locked for everyone else */}
            <div className="rounded-lg border border-border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center shrink-0">
                  {canBuild ? <Sparkles className="h-4 w-4 text-accent" /> : <Lock className="h-4 w-4 text-accent" />}
                </div>
                <div className="flex-1">
                  <h4 className="font-display text-sm font-bold text-foreground">
                    {canBuild ? "Ready for the full plan?" : "Want the full plan?"}
                  </h4>
                  <p className="text-xs text-muted-foreground font-body mt-1 leading-relaxed">
                    {isPaid
                      ? "As a premium member you can build a day-by-day itinerary with costs, transport bookings, accommodation picks and food recommendations in the AI Trip Builder."
                      : user && remaining > 0
                      ? "Your free trial includes full plans: day-by-day itinerary, costs, bookings, stays and food tips."
                      : user
                      ? "You've used your 2 free plans. Upgrade to premium to unlock a day-by-day itinerary, costs, transport bookings, accommodation picks, and food recommendations with the AI Trip Builder."
                      : "Sign up with just your email and phone. Your first 2 full plans are free, no card needed."}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 mt-3">
                    <Button asChild size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                      <Link to={upgradeHref}>{upgradeLabel}</Link>
                    </Button>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="font-body"
                    >
                      <Link to="/search">Browse documented trips</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

const Stat = ({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) => (
  <div className="bg-muted/40 border border-border rounded-md p-2.5 text-center">
    <Icon className="h-3.5 w-3.5 text-accent mx-auto mb-1" />
    <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-body">
      {label}
    </div>
    <div className="text-sm font-display font-semibold text-foreground mt-0.5">{value}</div>
  </div>
);

export default QuickTripModal;
