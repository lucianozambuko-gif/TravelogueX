import { useState, useEffect } from "react";
import { Lock, Star, User } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatDay } from "@/lib/formatDay";

interface CommunityReview {
  id: string;
  trip_id: string;
  title: string;
  content: string;
  rating: number;
  created_at: string;
  user_id: string;
  author_name?: string;
}

interface CommunityReviewsTabProps {
  isPaidUser: boolean;
}

const CommunityReviewsTab = ({ isPaidUser }: CommunityReviewsTabProps) => {
  const [reviews, setReviews] = useState<CommunityReview[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isPaidUser) {
      setLoading(false);
      return;
    }
    const fetchAll = async () => {
      const { data } = await supabase
        .from("trip_reviews")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);

      if (data && data.length > 0) {
        // Fetch author names
        const userIds = [...new Set(data.map((r: any) => r.user_id))];
        const { data: members } = await supabase
          .from("members")
          .select("user_id, full_name")
          .in("user_id", userIds);

        const nameMap: Record<string, string> = {};
        members?.forEach((m: any) => {
          nameMap[m.user_id] = m.full_name;
        });

        setReviews(
          data.map((r: any) => ({
            ...r,
            author_name: nameMap[r.user_id] || "Anonymous",
          }))
        );
      }
      setLoading(false);
    };
    fetchAll();
  }, [isPaidUser]);

  if (!isPaidUser) {
    return (
      <div className="bg-secondary/50 border border-border rounded-lg p-8 text-center">
        <Lock className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
        <h4 className="font-display text-sm font-semibold text-foreground mb-1">
          Subscriber Access Required
        </h4>
        <p className="text-xs text-muted-foreground mb-4 max-w-sm mx-auto">
          Access community trip experience reports from other travellers. Upgrade to a premium subscription to unlock this feature.
        </p>
        <Link to="/subscription">
          <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs">
            Upgrade to Access
          </Button>
        </Link>
      </div>
    );
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading community posts…</p>;
  }

  if (reviews.length === 0) {
    return (
      <div className="text-center py-12 bg-card border border-border rounded-lg">
        <User className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground font-body">No community experience reports yet.</p>
        <p className="text-xs text-muted-foreground font-body mt-1">Be the first to share — go to the Experience Reports tab!</p>
      </div>
    );
  }

  return (
    <div>
      <p className="text-xs text-muted-foreground font-body mb-4">
        Browse trip experience reports shared by the community.
      </p>
      <div className="space-y-3">
        {reviews.map((review) => (
          <div key={review.id} className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div>
                <h3 className="font-display text-sm font-semibold text-foreground">{review.title}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex items-center">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className={`h-3 w-3 ${s <= review.rating ? "text-accent fill-accent" : "text-muted-foreground"}`} />
                    ))}
                  </div>
                  <span className="text-[10px] text-muted-foreground font-body">
                    by {review.author_name}
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    {formatDay(review.created_at)}
                  </span>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground font-body leading-relaxed whitespace-pre-line">{review.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CommunityReviewsTab;
