import { Link } from "react-router-dom";
import { Eye, EyeOff, Heart, Loader2, MessageCircle, Pencil, PenLine, Play, Presentation, Share2, Trash2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ConfirmDelete from "@/components/ConfirmDelete";
import { toast } from "@/hooks/use-toast";
import { useMyArticles } from "@/hooks/useArticles";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { articlePhotoUrl } from "@/lib/articles";
import { formatDay } from "@/lib/formatDay";
import { errorText, rpc } from "@/lib/rpc";
import { removeSlideFiles, slideFiles, type Slide } from "@/lib/storySlides";
import { videoLabel } from "@/lib/videoLinks";

/** Dashboard section: the member's own articles, drafts and results. */
const MyArticlesTab = () => {
  const { data: articles = [], isLoading, error } = useMyArticles();
  const { isPaid } = useIsViewerPaid();
  const qc = useQueryClient();

  const run = async (name: "unpublish_article" | "delete_article", id: string, done: string) => {
    try {
      // The files of a slide show are listed with the story, so look them up before it is gone.
      const shows = name === "delete_article" ? await rpc<{ slides: Slide[] }[] | null>("get_story_slides", { _id: id }) : null;
      await rpc(name, { _id: id });
      if (shows?.[0]) void removeSlideFiles(slideFiles(shows[0].slides));
      toast({ title: done });
      qc.invalidateQueries({ queryKey: ["articles"] });
    } catch (e) {
      toast({ title: "That didn't work", description: errorText(e), variant: "destructive" });
    }
  };

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>;
  if (error) return <p className="py-8 text-center text-sm text-muted-foreground">Your stories couldn't be loaded. Please try again in a minute.</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Write about places you know, up to 1,500 words, make a slide show with sound, or share your own videos and live streams. Your name links to your profile. <Link to="/travel-stories" className="text-accent hover:underline">Read other stories</Link>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark">
            <Link to="/travel-stories/write"><PenLine className="h-4 w-4" /> Write a story</Link>
          </Button>
          <Button asChild variant="outline" className="gap-1.5">
            <Link to="/travel-stories/write?type=slides"><Presentation className="h-4 w-4" /> Make a slide show</Link>
          </Button>
          <Button asChild variant="outline" className="gap-1.5">
            <Link to="/travel-stories/write?type=video"><Play className="h-4 w-4" /> Share a video or live stream</Link>
          </Button>
        </div>
      </div>
      {!isPaid && (
        <p className="rounded-md border border-border bg-card p-3 text-sm text-muted-foreground">
          Posting comes with every plan. <Link to="/subscription" className="text-accent hover:underline">See the plans</Link>
        </p>
      )}
      {articles.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground">You haven't posted a story, slide show, video or live stream yet.</div>
      ) : (
        <ul className="space-y-3">
          {articles.map((a) => {
            const live = a.status === "published";
            const video = videoLabel(a);
            const photo = articlePhotoUrl(a.cover_path);
            return (
              <li key={a.id} className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4 sm:flex-row">
                {photo && <img src={photo} alt="" className="h-28 w-full rounded object-cover sm:h-24 sm:w-36" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/travel-stories/${a.slug}`} className="font-display text-base font-semibold hover:text-accent">{a.title || "Untitled draft"}</Link>
                    <Badge variant="secondary">{a.hidden ? "Hidden by our team" : live ? "Published" : "Draft"}</Badge>
                    {video && <Badge variant="outline">{video}</Badge>}
                    {a.featured && live && <Badge className="bg-accent text-accent-foreground">Picked by our team</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[a.destination, a.country].filter(Boolean).join(", ")}{a.country && " · "}{live ? `Published ${formatDay(a.published_at!)}` : `Changed ${formatDay(a.updated_at)}`}
                  </p>
                  {a.hidden && a.admin_note && <p className="mt-2 text-sm text-accent">From our team: {a.admin_note}</p>}
                  {live && (
                    <p className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {a.views_count} views</span>
                      <span className="flex items-center gap-1"><Heart className="h-3.5 w-3.5" /> {a.likes_count} likes</span>
                      <span className="flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> {a.comments_count} comments</span>
                      <span className="flex items-center gap-1"><Share2 className="h-3.5 w-3.5" /> {a.shares_count} shares</span>
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline" className="gap-1.5"><Link to={`/travel-stories/write?id=${a.id}`}><Pencil className="h-3.5 w-3.5" /> Edit</Link></Button>
                    {live && (
                      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => run("unpublish_article", a.id, "Taken down. It's a draft again.")}>
                        <EyeOff className="h-3.5 w-3.5" /> Take down
                      </Button>
                    )}
                    <ConfirmDelete title="Delete this story?" text="The text, its likes and its comments are removed for good." onConfirm={() => run("delete_article", a.id, "Story deleted")}>
                      <Button size="sm" variant="ghost" className="gap-1.5 text-red-400 hover:text-red-300"><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                    </ConfirmDelete>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default MyArticlesTab;
