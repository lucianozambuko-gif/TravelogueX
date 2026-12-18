import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Trophy } from "lucide-react";
import { earnsTrophy, type RatingSummary } from "@/lib/leaderboard";
import { getClassificationLabel } from "@/lib/mockData";
import type { DisplayTrip } from "@/components/TripCard";

interface LeaderboardListProps {
  trips: (DisplayTrip & { rating?: RatingSummary })[];
}

const LeaderboardList = ({ trips }: LeaderboardListProps) => {
  if (trips.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground font-body">No public trips here yet. Share one and it will show up for members to rate.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {trips.map((trip, index) => {
        const rank = index + 1;
        const isTop3 = earnsTrophy(rank, trip.rating);
        const medalColors = [
          "text-accent bg-accent/10 border-accent/30",
          "text-muted-foreground bg-secondary border-border",
          "text-orange-700 bg-orange-50 border-orange-200",
        ];

        return (
          <Link key={trip.id} to={`/trip/${trip.id}`} className="block group">
            <Card className={`transition-all duration-200 hover:shadow-md ${isTop3 ? "border-accent/20" : ""}`}>
              <CardContent className="flex items-center gap-4 p-4">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full border text-sm font-display font-bold shrink-0 ${
                    isTop3 ? medalColors[rank - 1] : "text-muted-foreground bg-secondary/50 border-border"
                  }`}
                >
                  {isTop3 ? <Trophy className="h-4 w-4" /> : rank}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-display font-semibold text-sm text-foreground truncate group-hover:text-accent transition-colors">
                    {trip.title}
                  </h3>
                  <p className="text-xs text-muted-foreground font-body mt-0.5">by {trip.memberName}</p>
                  <div className="flex gap-1.5 mt-1.5 flex-wrap">
                    {trip.countries.map((c) => (
                      <Badge key={c} variant="outline" className="text-[10px] px-1.5 py-0">
                        {c}
                      </Badge>
                    ))}
                    {trip.classifications.slice(0, 2).map((c) => (
                      <Badge key={c} variant="secondary" className="text-[10px] px-1.5 py-0">
                        {getClassificationLabel(c)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 text-muted-foreground shrink-0">
                  {trip.rating ? (
                    <span className="flex items-center gap-1 text-foreground" aria-label={`Rated ${trip.rating.avg.toFixed(1)} out of 5 by ${trip.rating.count} members`}>
                      <Star className="h-3.5 w-3.5 fill-accent text-accent" />
                      <span className="font-display font-semibold text-sm">{trip.rating.avg.toFixed(1)}</span>
                      <span className="text-[10px] text-muted-foreground">({trip.rating.count})</span>
                    </span>
                  ) : (
                    <span className="text-[10px]">Not rated yet</span>
                  )}
                  <span className="font-display font-semibold text-xs">{trip.totalDays}d</span>
                </div>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
};

export default LeaderboardList;
