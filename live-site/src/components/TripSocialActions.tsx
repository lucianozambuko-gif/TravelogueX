import { useState } from "react";
import { Heart, MessageCircle, Share2, Star } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { recordTripShare, useTripBookmark, useTripComments, useTripLike, useTripSwitches } from "@/hooks/useTripSocial";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import CommentList from "@/components/share/CommentList";
import ShareDialog from "@/components/share/ShareDialog";
import SocialButton from "@/components/share/SocialButton";

interface TripSocialActionsProps {
  tripId: string;
  tripTitle: string;
  /** "card" on trip cards, "page" on the trip's own page. */
  size?: "card" | "page";
}

/** Like, comment, share and save for a trip. The author can switch the first three off. */
const TripSocialActions = ({ tripId, tripTitle, size = "card" }: TripSocialActionsProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { switches } = useTripSwitches(tripId);
  const { liked, count: likeCount, toggle: toggleLike, loading: likeLoading } = useTripLike(tripId);
  const { bookmarked, toggle: toggleBookmark, loading: bookmarkLoading } = useTripBookmark(tripId);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const { comments, count: commentCount, busy, addComment, deleteComment } = useTripComments(tripId, commentsOpen);

  const toggleFavorite = async () => {
    const wasFavorited = bookmarked;
    if (!(await toggleBookmark())) return;
    queryClient.invalidateQueries({ queryKey: ["my-favorite-trips"] });
    toast.success(`${wasFavorited ? "Removed from" : "Added to"} favourites · ${tripTitle}`, { duration: 1800 });
  };

  return (
    <div className={`flex flex-wrap items-center ${size === "page" ? "gap-2" : "gap-1"}`}>
      {switches.allow_likes && (
        <SocialButton
          icon={Heart}
          label={liked ? "Liked" : "Like"}
          count={likeCount}
          active={liked}
          activeClass="fill-destructive text-destructive"
          disabled={likeLoading}
          size={size}
          onClick={toggleLike}
        />
      )}
      {switches.allow_comments && (
        <SocialButton icon={MessageCircle} label="Comments" count={commentCount} size={size} onClick={() => setCommentsOpen(true)} />
      )}
      {switches.allow_sharing && (
        <SocialButton icon={Share2} label="Share" count={switches.shares_count} size={size} onClick={() => setShareOpen(true)} />
      )}
      <SocialButton
        icon={Star}
        label={bookmarked ? "Saved" : "Save"}
        active={bookmarked}
        disabled={bookmarkLoading}
        size={size}
        onClick={toggleFavorite}
      />

      <Dialog open={commentsOpen} onOpenChange={setCommentsOpen}>
        <DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-6 text-left font-display">Comments on {tripTitle}</DialogTitle>
          </DialogHeader>
          <CommentList comments={comments} canPost={!!user} busy={busy} onPost={addComment} onDelete={deleteComment} />
        </DialogContent>
      </Dialog>
      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        url={`${window.location.origin}/trip/${tripId}`}
        title={tripTitle}
        message={`Have a look at this trip on TravelogueX: ${tripTitle}`}
        onShared={() => recordTripShare(tripId)}
      />
    </div>
  );
};

export default TripSocialActions;
