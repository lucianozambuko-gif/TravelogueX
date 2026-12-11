import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMyAiTripById } from "@/hooks/useAiTrips";
import { TripPlanResult } from "@/pages/AITripBuilder";
import { formatDay } from "@/lib/formatDay";
import { BookingTripContext } from "@/components/trips/BookingTripContext";
import TripBookingsPanel from "@/components/trips/TripBookingsPanel";

const AITripDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: trip, isLoading } = useMyAiTripById(id);

  const currency = (trip?.form_inputs?.currency as string) || "EUR";
  const transportType = (trip?.form_inputs?.transportType as string) || "—";

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />

      <div className="container py-8 flex-1 max-w-4xl">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-accent transition-colors mb-6 font-body"
        >
          <ArrowLeft className="h-3 w-3" /> Back
        </button>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !trip ? (
          <div className="text-center py-16">
            <Sparkles className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
            <h1 className="font-display text-xl font-bold text-foreground mb-2">AI trip not found</h1>
            <p className="text-sm text-muted-foreground font-body mb-4">
              This AI-built trip does not exist, or it belongs to another member.
            </p>
            <Link to="/dashboard">
              <Button variant="outline" className="font-body text-sm">Back to dashboard</Button>
            </Link>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground font-body mb-4">
              Generated {formatDay(trip.created_at)} — visible only to you.
            </p>
            <div className="mb-6">
              <TripBookingsPanel aiTripId={trip.id} />
            </div>
            <BookingTripContext.Provider value={trip.id}>
              <TripPlanResult
                plan={trip.trip_data}
                currency={currency}
                transportType={transportType}
                onReset={() => navigate("/dashboard")}
              />
            </BookingTripContext.Provider>
          </>
        )}
      </div>

      <SiteFooter />
    </div>
  );
};

export default AITripDetail;
