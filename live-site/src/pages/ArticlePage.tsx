import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Crown, Flag, Heart, Lock, Pencil, Share2, Star } from "lucide-react";
import { toast } from "sonner";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PostcardSlot } from "@/components/ads/AdSlots";
import SlideShow from "@/components/articles/SlideShow";
import { MagazineHero, StoryText } from "@/components/articles/StoryLooks";
import VideoPlayer from "@/components/articles/VideoPlayer";
import { ArticleGrid } from "@/components/articles/ArticleCard";
import CommentList from "@/components/share/CommentList";
import ShareDialog from "@/components/share/ShareDialog";
import SocialButton from "@/components/share/SocialButton";
import { useAuth } from "@/contexts/AuthContext";
import { useArticle, useArticleActions, useArticleCategories, useArticleComments, useArticleSearch, useArticleText, useStorySlides } from "@/hooks/useArticles";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { articlePhotoUrl, FREE_PERCENT, MIN_WORDS, readingMinutes, REPORT_REASONS } from "@/lib/articles";
import { formatDay } from "@/lib/formatDay";
import { errorText, rpc } from "@/lib/rpc";
import { cn } from "@/lib/utils";
import { parseVideoLink } from "@/lib/videoLinks";

const recordEvent = (id: string, kind: "view" | "share") => rpc("record_article_event", { _id: id, _kind: kind }).catch(() => undefined);

const ReportDialog = ({ articleId, onClose }: { articleId: string; onClose: () => void }) => {
  const [reason, setReason] = useState<string>(REPORT_REASONS[0].value);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await rpc("report_article", { _id: articleId, _reason: reason, _details: details });
      toast.success("Thank you. Our team will look at it.");
      onClose();
    } catch (e) {
      toast.error(errorText(e));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Report this story</DialogTitle>
          <DialogDescription>Only our team sees your report. The author isn't told who sent it.</DialogDescription>
        </DialogHeader>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger aria-label="What's wrong?"><SelectValue /></SelectTrigger>
          <SelectContent>{REPORT_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
        <Textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Tell us more (optional)" aria-label="Details" />
        <Button onClick={send} disabled={busy}>Send report</Button>
      </DialogContent>
    </Dialog>
  );
};

/** /travel-stories/:slug */
const ArticlePage = () => {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isPaid } = useIsViewerPaid();
  const { data: article, isLoading, error } = useArticle("slug", slug);
  const text = useArticleText(article?.id, isPaid);
  const isShow = article?.look === "slides";
  const slides = useStorySlides(isShow ? article?.id : undefined, isPaid);
  const { data: categories = [] } = useArticleCategories();
  const { me, mine, like, save, comment, uncomment } = useArticleActions(article?.id);
  const comments = useArticleComments(article?.id, !!article?.allow_comments);
  const related = useArticleSearch({ country: article?.country, limit: 4 }, !!article);
  const [sharing, setSharing] = useState(false);
  const [reporting, setReporting] = useState(false);

  const id = article?.id;
  const title = article?.title;
  const published = article?.status === "published";
  useEffect(() => {
    if (!title) return;
    const before = document.title;
    document.title = `${title} | TravelogueX`;
    return () => { document.title = before; };
  }, [title]);
  useEffect(() => {
    if (id && published) recordEvent(id, "view");
  }, [id, published]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <div className="container max-w-3xl flex-1 space-y-4 py-10"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-80 w-full" /></div>
        <SiteFooter />
      </div>
    );
  }
  if (error || !article) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <div className="container flex-1 py-20 text-center">
          <h1 className="font-display text-2xl font-bold">{error ? "The story couldn't be loaded" : "This story isn't available"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error ? "Please try again in a minute." : "The author may have taken it down."}</p>
          <Button asChild variant="outline" className="mt-5"><Link to="/travel-stories">See all stories</Link></Button>
        </div>
        <SiteFooter />
      </div>
    );
  }

  const isAuthor = !!me && me.id === article.author_id;
  const signIn = () => navigate("/login", { state: { from: `/travel-stories/${article.slug}` } });
  const needsMember = (action: () => void) => () => {
    if (!user) signIn();
    else if (!me) navigate("/complete-profile");
    else action();
  };
  const photo = articlePhotoUrl(article.cover_path);
  const place = [article.destination, article.country].filter(Boolean).join(", ");
  const authorName = article.author?.full_name || "A member";
  const category = categories.find((c) => c.id === article.category_id);
  const hasVideo = !!article.video_url && !!parseVideoLink(article.video_url);
  // The few words next to a video or slide show are open to everyone, so there is nothing to unlock.
  const shortText = (hasVideo || isShow) && article.word_count < MIN_WORDS;
  const others = (related.data ?? []).filter((a) => a.id !== article.id).slice(0, 3);

  const magazine = article.look === "magazine" && !!photo;
  const byline = (color: string, strong: string) => (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-sm", color)}>
      <span>By <Link to={`/member/${article.author_id}`} className={cn("font-medium hover:text-accent", strong)}>{authorName}</Link></span>
      {article.published_at && <span>· {formatDay(article.published_at)}</span>}
      {place && <span>· {place}</span>}
      {!shortText && <span>· {readingMinutes(article.word_count)} min read</span>}
    </p>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex-1">
        <article className="container max-w-3xl py-8">
          <nav aria-label="Where you are" className="text-sm text-muted-foreground">
            <Link to="/travel-stories" className="hover:text-accent">Travel Stories</Link>
            {category && <> / <Link to={`/travel-stories?category=${category.id}`} className="hover:text-accent">{category.name}</Link></>}
          </nav>
          {(!published || article.hidden) && (
            <p className="mt-4 rounded-md border border-accent/40 bg-accent/10 p-3 text-sm">
              {article.hidden ? "Our team has hidden this story. Only you and our team can see it." : "This is a draft. Only you can see it."}
            </p>
          )}
          {magazine ? (
            <MagazineHero photo={photo!} title={article.title || "Untitled"}>{byline("mt-4 text-white/85", "text-white")}</MagazineHero>
          ) : (
            <>
              <h1 className="mt-4 font-display text-3xl font-bold leading-tight md:text-5xl">{article.title || "Untitled"}</h1>
              {byline("mt-4 text-muted-foreground", "text-foreground")}
            </>
          )}
          {magazine || (article.look === "diary" && !hasVideo) ? null : isShow ? (
            slides.data?.slides.length ? (
              <SlideShow
                key={`${article.id}-${slides.data.access}`} slides={slides.data.slides} total={slides.data.total} title={article.title}
                ending={slides.data.access === "full" || slides.data.slides.length === slides.data.total ? undefined : (
                  <div>
                    <Crown className="mx-auto h-6 w-6 text-accent" />
                    <h2 className="mt-2 font-display text-lg font-bold md:text-2xl">{user ? "The rest comes with a plan" : "See the rest of this show"}</h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                      {user ? "Every plan opens all stories in full and lets you make your own." : "Join and your first week opens every story and slide show in full."}
                    </p>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                      <Button asChild size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark"><Link to={user ? "/subscription" : "/register"}>{user ? "See the plans" : "Join"}</Link></Button>
                      {!user && <Button size="sm" variant="outline" onClick={signIn}>Sign in</Button>}
                    </div>
                  </div>
                )}
              />
            ) : slides.isLoading ? <Skeleton className="mt-6 aspect-video w-full rounded-lg" /> : (
              <p className="mt-6 text-sm text-muted-foreground">{slides.error ? "The slides couldn't be loaded. Please try again in a minute." : "This slide show has no slides yet."}</p>
            )
          ) : hasVideo ? (
            <VideoPlayer url={article.video_url!} liveAt={article.live_at} poster={photo} title={article.title} />
          ) : photo && <img src={photo} alt={place ? `Photo of ${place}` : ""} className="mt-6 max-h-[32rem] w-full rounded-lg object-cover" />}

          <div className="mt-5 flex flex-wrap items-center gap-2 border-y border-border py-3">
            {article.allow_likes && (
              <SocialButton
                icon={Heart} label={mine.liked ? "Liked" : "Like"} count={article.likes_count} active={mine.liked} activeClass="fill-destructive text-destructive"
                size="page" disabled={isAuthor || like.isPending} onClick={needsMember(() => like.mutate(!mine.liked))}
              />
            )}
            {article.allow_sharing && published && (
              <SocialButton icon={Share2} label="Share" count={article.shares_count} size="page" onClick={() => setSharing(true)} />
            )}
            <SocialButton
              icon={Star} label={mine.saved ? "Saved" : "Save"} active={mine.saved} size="page"
              disabled={save.isPending} onClick={needsMember(() => save.mutate(!mine.saved))}
            />
            {isAuthor && (
              <Button asChild size="sm" variant="outline" className="ml-auto gap-1.5">
                <Link to={`/travel-stories/write?id=${article.id}`}><Pencil className="h-4 w-4" /> Edit</Link>
              </Button>
            )}
          </div>

          <div className="mt-8">
            {user ? (
              text.isLoading ? (
                <div className="space-y-3">{[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-5 w-full" />)}</div>
              ) : text.data ? (
                <StoryText look={article.look} text={text.data.content} photo={photo} place={place} />
              ) : (
                <p className="text-sm text-muted-foreground">The text couldn't be loaded. Please try again in a minute.</p>
              )
            ) : (
              <StoryText look={article.look} text={article.excerpt} photo={photo} place={place} />
            )}
            {!user && !shortText && (
              <aside className="mt-8 rounded-lg border border-border bg-card p-6 text-center">
                <Lock className="mx-auto h-6 w-6 text-accent" />
                <h2 className="mt-3 font-display text-xl font-bold">Keep reading with a free account</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  Free members read the first {FREE_PERCENT}% of every story. Any plan, and your free week, opens the whole text.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-3">
                  <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark"><Link to="/register">Register free</Link></Button>
                  <Button variant="outline" onClick={signIn}>Sign in</Button>
                </div>
              </aside>
            )}
            {text.data?.access === "preview" && !shortText && (
              <aside className="mt-8 rounded-lg border border-accent/50 bg-card p-6 text-center">
                <Crown className="mx-auto h-6 w-6 text-accent" />
                <h2 className="mt-3 font-display text-xl font-bold">The rest comes with a plan</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">You've read the free {FREE_PERCENT}% of this story. Every plan opens all stories in full and lets you write your own.</p>
                <Button asChild className="mt-4 bg-accent text-accent-foreground hover:bg-gold-dark"><Link to="/subscription">See the plans</Link></Button>
              </aside>
            )}
          </div>

          {article.tags.length > 0 && (
            <ul aria-label="Keywords" className="mt-8 flex flex-wrap gap-2">
              {article.tags.map((t) => (
                <li key={t}><Link to={`/travel-stories?q=${encodeURIComponent(t)}`} className="rounded-full border border-border px-3 py-1 text-xs hover:border-accent hover:text-accent">{t}</Link></li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
            <Link to={`/travel-stories?author=${article.author_id}`} className="text-accent hover:underline">More stories by {authorName}</Link>
            {!isAuthor && (
              <button type="button" onClick={needsMember(() => setReporting(true))} className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground">
                <Flag className="h-3.5 w-3.5" /> Report this story
              </button>
            )}
          </div>

          <PostcardSlot section="article" country={article.country} />

          {article.allow_comments && published && (
            <section className="mt-10">
              <h2 className="mb-4 font-display text-xl font-bold">Comments{article.comments_count > 0 && ` (${article.comments_count})`}</h2>
              <CommentList
                comments={comments.data ?? []}
                canPost={!!me}
                busy={comment.isPending}
                onPost={(t) => comment.mutateAsync(t).then(() => true, () => false)}
                onDelete={(c) => uncomment.mutate(c)}
              />
            </section>
          )}
        </article>

        {others.length > 0 && (
          <section className="border-t border-border">
            <div className="container py-10">
              <h2 className="mb-4 font-display text-2xl font-bold">More about {article.country}</h2>
              <ArticleGrid articles={others} />
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
      <ShareDialog
        open={sharing}
        onOpenChange={setSharing}
        url={`${window.location.origin}/travel-stories/${article.slug}`}
        title={article.title}
        message={`"${article.title}"${place ? `, about ${place},` : ""} by ${authorName} on TravelogueX`}
        onShared={() => recordEvent(article.id, "share")}
      />
      {reporting && <ReportDialog articleId={article.id} onClose={() => setReporting(false)} />}
    </div>
  );
};

export default ArticlePage;
