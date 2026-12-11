import { Link } from "react-router-dom";
import { Plus, Ticket } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTripBookings } from "@/hooks/useBookings";
import { BookingRow } from "@/components/dashboard/MyBookingsTab";

/**
 * The owner's bookings for one trip. Render it only for the trip's owner; the database also
 * returns nothing to anyone else (bookings are private to their owner).
 */
const TripBookingsPanel = ({ tripId, aiTripId }: { tripId?: string; aiTripId?: string }) => {
  const { data: bookings = [] } = useTripBookings({ tripId, aiTripId });
  const add = tripId ? `trip:${tripId}` : `ai:${aiTripId}`;
  return (
    <Card className="font-body">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-foreground flex items-center gap-2">
            <Ticket className="h-4 w-4 text-accent" /> Your bookings for this trip
          </p>
          <Button asChild variant="outline" size="sm">
            <Link to={`/dashboard?section=bookings&add=${add}`}><Plus className="h-3.5 w-3.5 mr-1" /> Add</Link>
          </Button>
        </div>
        {bookings.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Keep your tickets and confirmations with this trip. Only you can see them.
          </p>
        ) : (
          <div className="space-y-2">
            {bookings.map((b) => <BookingRow key={b.id} b={b} />)}
          </div>
        )}
        <p className="text-[11px] text-muted-foreground">
          Only you see this. Manage everything in <Link to="/dashboard?section=bookings" className="text-accent underline">My bookings</Link>.
        </p>
      </CardContent>
    </Card>
  );
};

export default TripBookingsPanel;
