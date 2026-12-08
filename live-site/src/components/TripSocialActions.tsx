import { useState } from "react";
import { Heart, MessageCircle, Share2, Star, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useTripLike, useTripBookmark, useTripComments } from "@/hooks/useTripSocial";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { format } from "date-fns";

interface TripSocialActionsProps {
  tripId: string;
  tripTitle: string;
}

const TripSocialActions = ({ tripId, tripTitle }: TripSocialActionsProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { liked, count: likeCount, toggle: toggleLike, loading: likeLoading } = useTripLike(tripId);
  const { bookmarked, toggle: toggleBookmarkBase, loading: bookmarkLoading } = useTripBookmark(tripId);

  const toggleFavorite = async () => {
    const wasFavorited = bookmarked;
    await toggleBookmarkBase();
    queryClient.invalidateQueries({ queryKey: ["my-favorite-trips"] });
    toast.success(
      wasFavorited
        ? `Removed from favorites · ${tripTitle}`
        : `Added to favorites · ${tripTitle}`,
      { duration: 1800 }
    );
  };
  const { comments, count: commentCount, addComment, deleteComment, loading: commentLoading } = useTripComments(tripId);
  const [commentText, setCommentText] = useState("");
  const [commentsOpen, setCommentsOpen] = useState(false);

  const handleShare = async () => {
    const url = `${window.location.origin}/trip/${tripId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: tripTitle, url });
      } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  const handleSubmitComment = async () => {
    await addComment(commentText);
    setCommentText("");
  };

  return (
    <div className="flex items-center gap-1">
      {/* Like */}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 px-1.5 gap-1 text-xs"
        onClick={toggleLike}
        disabled={likeLoading}
      >
        <Heart className={`h-3.5 w-3.5 ${liked ? "fill-destructive text-destructive" : "text-muted-foreground"}`} />
        {likeCount > 0 && <span className="text-muted-foreground">{likeCount}</span>}
      </Button>

      {/* Comments */}
      <Popover open={commentsOpen} onOpenChange={setCommentsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 px-1.5 gap-1 text-xs">
            <MessageCircle className="h-3.5 w-3.5 text-muted-foreground" />
            {commentCount > 0 && <span className="text-muted-foreground">{commentCount}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-3" align="start" side="top">
          <p className="text-xs font-semibold mb-2">Comments</p>
          <ScrollArea className="max-h-40 mb-2">
            {comments.length === 0 ? (
              <p className="text-xs text-muted-foreground">No comments yet.</p>
            ) : (
              <div className="space-y-2">
                {comments.map((c) => (
                  <div key={c.id} className="text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">{format(new Date(c.created_at), "MMM d, yyyy")}</span>
                      {user?.id === c.user_id && (
                        <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => deleteComment(c.id)}>
                          <Trash2 className="h-3 w-3 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                    <p className="text-foreground">{c.content}</p>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
          {user && (
            <div className="flex gap-1">
              <Input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add a comment..."
                className="h-7 text-xs"
                onKeyDown={(e) => e.key === "Enter" && handleSubmitComment()}
              />
              <Button size="sm" className="h-7 px-2" onClick={handleSubmitComment} disabled={commentLoading || !commentText.trim()}>
                <Send className="h-3 w-3" />
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Share */}
      <Button variant="ghost" size="sm" className="h-7 px-1.5" onClick={handleShare}>
        <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>

      {/* Favorite */}
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-1.5"
              onClick={toggleFavorite}
              disabled={bookmarkLoading}
              aria-label={bookmarked ? "Remove from favorites" : "Add to favorites"}
            >
              <Star
                className={`h-3.5 w-3.5 ${
                  bookmarked ? "fill-accent text-accent" : "text-muted-foreground"
                }`}
              />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top" className="text-xs">
            {bookmarked ? "Remove from favorites" : "Add to favorites"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};

export default TripSocialActions;
