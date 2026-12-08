import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import TripCard from "@/components/TripCard";
import { useMyFavoriteTrips } from "@/hooks/useFavoriteTrips";
import { dbTripToDisplay } from "@/lib/dataConverters";

const FavoriteTripsTab = () => {
  const { data: trips, isLoading } = useMyFavoriteTrips();

  if (isLoading) {
    return (
      <p className="text-sm text-muted-foreground font-body py-8 text-center">
        Loading favorites…
      </p>
    );
  }

  if (!trips || trips.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <Heart className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <p className="text-sm text-muted-foreground font-body mb-3">
          No favorite trips yet.
        </p>
        <p className="text-xs text-muted-foreground font-body mb-4">
          Tap the heart icon on any trip to save it here.
        </p>
        <Link to="/results">
          <Button variant="outline" className="font-body text-sm">
            Browse Trips
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2 mb-4">
        <Heart className="h-4 w-4 text-accent fill-accent" />
        <h2 className="font-display text-lg font-semibold text-foreground">
          Your Favorite Trips ({trips.length})
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {trips.map((trip, i) => (
          <TripCard key={trip.id} trip={dbTripToDisplay(trip)} index={i} />
        ))}
      </div>
    </div>
  );
};

export default FavoriteTripsTab;
