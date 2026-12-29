import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Bold, Crown, Heading2, Italic, Link2, List, Loader2 } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TouchSelect } from "@/components/TouchPicker";
import PictureField from "@/components/ads/PictureField";
import SlidesEditor from "@/components/articles/SlidesEditor";
import { MagazineHero, StoryText } from "@/components/articles/StoryLooks";
import VideoPlayer from "@/components/articles/VideoPlayer";
import SwitchRow from "@/components/share/SwitchRow";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useArticle, useArticleCategories, useArticleText, useStorySlides } from "@/hooks/useArticles";
import { useMyMember } from "@/hooks/useConnections";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { supabase } from "@/integrations/supabase/client";
import { articlePhotoUrl, countWords, MAX_WORDS, MIN_VIDEO_WORDS, MIN_WORDS, TEXT_LOOKS, type StoryLook } from "@/lib/articles";
import { COUNTRIES_LIST } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { resizePhoto } from "@/lib/resizePhoto";
import { errorText, rpc } from "@/lib/rpc";
import { removeSlideFiles, slideFiles, slidesMissing, type Slide } from "@/lib/storySlides";
import { parseVideoLink, toLocalInput, VIDEO_PLATFORMS, videoLinkProblem } from "@/lib/videoLinks";

type Kind = "text" | "slides" | "video" | "live";

export interface ArticleDraft {
  kind: Kind;
  /** The link as the author pasted it. */
  video: string;
  /** Start of a live stream, in the author's own time zone, as the date field gives it. */
  liveAt: string;
  /** The look of a written story. */
  look: Exclude<StoryLook, "slides">;
  slides: Slide[];
  title: string;
  body: string;
  destination: string;
  country: string;
  category: string;
  tags: string;
  cover: string | null;
  likes: boolean;
  comments: boolean;
  sharing: boolean;
}

const EMPTY: ArticleDraft = {
  kind: "text", video: "", liveAt: "", look: "classic", slides: [],
  title: "", body: "", destination: "", country: "", category: "", tags: "", cover: null, likes: false, comments: false, sharing: false,
};

const isVideo = (kind: Kind) => kind === "video" || kind === "live";

/** What still has to be added before an article can be published. */
export function missingToPublish(d: ArticleDraft): string[] {
  const words = countWords(d.body);
  const min = d.kind === "text" ? MIN_WORDS : MIN_VIDEO_WORDS;
  const missing: string[] = [];
  if (d.kind === "slides") missing.push(...slidesMissing(d.slides));
  if (isVideo(d.kind) && !parseVideoLink(d.video)) missing.push(d.kind === "live" ? "the link to your live stream" : "the link to your video");
  if (d.kind === "live" && !d.liveAt) missing.push("when the live stream starts");
  if (d.title.trim().length < 5) missing.push("a title");
  if (!d.destination.trim()) missing.push("the place");
  if (!d.country) missing.push("the country");
  if (!d.category) missing.push("a category");
  if (!d.cover) missing.push("a photo");
  if (words < min) missing.push(`at least ${min} words`);
  if (words > MAX_WORDS) missing.push(`fewer words (at most ${MAX_WORDS.toLocaleString("en-ZA")})`);
  return missing;
}

const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "text", label: "Written story", hint: "Words and a photo" },
  { value: "slides", label: "Slide show", hint: "Pictures, words and sound" },
  { value: "video", label: "Video", hint: "A video you have online" },
  { value: "live", label: "Live stream", hint: "Now or at a set time" },
];

const TOOLS = [
  { icon: Bold, label: "Bold", before: "**", after: "**", sample: "bold text" },
  { icon: Italic, label: "Italic", before: "*", after: "*", sample: "slanted text" },
  { icon: Heading2, label: "Heading", before: "\n\n## ", after: "\n\n", sample: "Heading" },
  { icon: List, label: "List", before: "\n\n- ", after: "\n", sample: "First point" },
  { icon: Link2, label: "Link", before: "[", after: "](https://)", sample: "link text" },
];

/** /travel-stories/write and /travel-stories/write?id=… */
const ArticleEditorPage = () => {
  const [params, setParams] = useSearchParams();
  const id = params.get("id");
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const { data: me, isLoading: meLoading } = useMyMember();
  const { isPaid, loading: planLoading } = useIsViewerPaid();
  const { data: categories = [] } = useArticleCategories();
  const { data: article, isLoading: articleLoading } = useArticle("id", id);
  const text = useArticleText(article?.id, isPaid);
  const slides = useStorySlides(article?.look === "slides" ? article.id : undefined, isPaid);
  const ready = !!text.data && (article?.look !== "slides" || !!slides.data);
  const [draft, setDraft] = useState<ArticleDraft>(() => {
    const type = params.get("type");
    return { ...EMPTY, kind: type === "slides" || type === "video" || type === "live" ? type : "text" };
  });
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState<"draft" | "publish" | null>(null);
  const [uploading, setUploading] = useState(false);
  /** Every slide file this page knows of; the ones no longer used are removed after saving. */
  const files = useRef(new Set<string>());
  const area = useRef<HTMLTextAreaElement>(null);

  const set = (patch: Partial<ArticleDraft>) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true); };

  // Fill the form once, when an existing article and its text have arrived.
  useEffect(() => {
    if (!article || !text.data || !ready || loadedId === article.id) return;
    const own = article.look === "slides" ? slides.data!.slides : [];
    files.current = new Set(slideFiles(own));
    setDraft({
      look: article.look === "slides" ? "classic" : article.look, slides: own,
      kind: article.look === "slides" ? "slides" : !article.video_url ? "text" : article.live_at ? "live" : "video", video: article.video_url ?? "", liveAt: toLocalInput(article.live_at),
      title: article.title, body: text.data.content, destination: article.destination, country: article.country,
      category: article.category_id ?? "", tags: article.tags.join(", "), cover: article.cover_path,
      likes: article.allow_likes, comments: article.allow_comments, sharing: article.allow_sharing,
    });
    setLoadedId(article.id);
    setDirty(false);
  }, [article, text.data, slides.data, ready, loadedId]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const format = (tool: (typeof TOOLS)[number]) => {
    const el = area.current!;
    const { selectionStart: a, selectionEnd: b, value } = el;
    const chosen = value.slice(a, b) || tool.sample;
    set({ body: value.slice(0, a) + tool.before + chosen + tool.after + value.slice(b) });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + tool.before.length, a + tool.before.length + chosen.length);
    });
  };

  const upload = async (file: File, onlyIfEmpty = false) => {
    const blob = await resizePhoto(file, 1600);
    const path = `${user!.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("article-photos").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    setDraft((d) => (onlyIfEmpty && d.cover ? d : { ...d, cover: path }));
    setDirty(true);
  };

  const video = !isVideo(draft.kind) ? null : parseVideoLink(draft.video);
  const videoProblem = !isVideo(draft.kind) ? null : videoLinkProblem(draft.video);

  const save = async (publish: boolean) => {
    setSaving(publish ? "publish" : "draft");
    try {
      const rows = await rpc<{ id: string; slug: string; status: string }[]>("save_article", {
        _id: id, _title: draft.title, _body: draft.body, _destination: draft.destination, _country: draft.country,
        _category: draft.category || null, _tags: draft.tags.split(",").map((t) => t.trim()).filter(Boolean), _cover: draft.cover,
        _likes: draft.likes, _comments: draft.comments, _sharing: draft.sharing, _publish: publish,
        _video: video?.url ?? null, _live_at: video && draft.kind === "live" && draft.liveAt ? new Date(draft.liveAt).toISOString() : null,
        _look: draft.kind === "slides" ? "slides" : draft.kind === "text" ? draft.look : "classic", _slides: draft.kind === "slides" ? draft.slides : null,
      });
      setDirty(false);
      const used = new Set(draft.kind === "slides" ? slideFiles(draft.slides) : []);
      void removeSlideFiles([...files.current].filter((f) => !used.has(f)));
      files.current = used;
      const saved = rows[0];
      setLoadedId(saved.id);
      await qc.invalidateQueries({ queryKey: ["articles"] });
      if (saved.status === "published") {
        toast({ title: article?.status === "published" ? "Changes published" : "Your story is live" });
        navigate(`/travel-stories/${saved.slug}`);
      } else {
        toast({ title: "Draft saved", description: "Only you can see it. Find it under My stories in your dashboard." });
        if (!id) setParams({ id: saved.id }, { replace: true });
      }
    } catch (e) {
      toast({ title: "The story wasn't saved", description: errorText(e), variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const page = (content: React.ReactNode) => (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="container max-w-3xl flex-1 py-8">
        <Link to="/dashboard?section=articles" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-accent">
          <ArrowLeft className="h-3.5 w-3.5" /> My stories
        </Link>
        {content}
      </main>
      <SiteFooter />
    </div>
  );
  const notice = (title: string, body: string, to: string, action: string) => page(
    <div className="rounded-lg border border-border bg-card p-8 text-center">
      <Crown className="mx-auto h-6 w-6 text-accent" />
      <h1 className="mt-3 font-display text-2xl font-bold">{title}</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{body}</p>
      <Button asChild className="mt-5 bg-accent text-accent-foreground hover:bg-gold-dark"><Link to={to}>{action}</Link></Button>
    </div>,
  );

  // Once the form is filled, saving a draft must not swap it for a loading screen.
  const filled = !!id && loadedId === id;
  if (meLoading || planLoading || (id && !filled && (articleLoading || (article && !ready && (text.isLoading || slides.isLoading))))) {
    return page(<div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>);
  }
  if (!me) return notice("Finish your profile first", "Your name and photo show next to everything you write.", "/complete-profile", "Complete my profile");
  if (!isPaid) return notice("Posting comes with every plan", "Choose a plan to post stories, slide shows, videos and live streams, and to read every story in full. New members can post during their free week.", "/subscription", "See the plans");
  if (id && !filled && (!article || article.author_id !== me.id || !ready)) {
    return notice("This story can't be opened", "It may have been deleted, or it belongs to another member.", "/dashboard?section=articles", "Go to my stories");
  }

  const words = countWords(draft.body);
  const missing = missingToPublish(draft);
  const live = article?.status === "published";

  return page(
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">{id ? "Edit your story" : draft.kind === "text" ? "Write a story" : draft.kind === "slides" ? "Make a slide show" : "Share a video or live stream"}</h1>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What are you posting?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {KINDS.map((k) => (
            <label key={k.value} className={cn("cursor-pointer rounded-md border p-3 focus-within:ring-2 focus-within:ring-ring", draft.kind === k.value ? "border-accent bg-accent/10" : "border-border hover:border-accent/50")}>
              <input type="radio" name="article-kind" value={k.value} checked={draft.kind === k.value} onChange={() => set({ kind: k.value })} className="sr-only" />
              <span className="block text-sm font-semibold">{k.label}</span>
              <span className="block text-xs text-muted-foreground">{k.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {draft.kind === "slides" && (
        <SlidesEditor
          slides={draft.slides} title={draft.title} userId={user!.id} onBusy={setUploading}
          onChange={(change) => { setDraft((d) => ({ ...d, slides: change(d.slides) })); setDirty(true); }}
          onStored={(path) => files.current.add(path)}
          onFirstPicture={(picture) => { if (!draft.cover) void upload(picture as File, true).catch(() => undefined); }}
        />
      )}
      {draft.kind === "text" && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium">How should it look?</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {TEXT_LOOKS.map((l) => (
              <label key={l.value} className={cn("cursor-pointer rounded-md border p-3 focus-within:ring-2 focus-within:ring-ring", draft.look === l.value ? "border-accent bg-accent/10" : "border-border hover:border-accent/50")}>
                <input type="radio" name="article-look" value={l.value} checked={draft.look === l.value} onChange={() => set({ look: l.value })} className="sr-only" />
                <span className="block text-sm font-semibold">{l.label}</span>
                <span className="block text-xs text-muted-foreground">{l.hint}</span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Press Preview above the text to see it.</p>
        </fieldset>
      )}
      {isVideo(draft.kind) && (
        <div className="space-y-4 rounded-lg border border-border bg-card p-5">
          <div>
            <Label htmlFor="article-video">{draft.kind === "live" ? "Link to your live stream" : "Link to your video"}</Label>
            <Input
              id="article-video" type="url" inputMode="url" maxLength={500} placeholder="https://www.youtube.com/watch?v=…" value={draft.video}
              onChange={(e) => set({ video: e.target.value })} aria-describedby="article-video-hint" aria-invalid={!!videoProblem}
            />
            <p id="article-video-hint" className={cn("mt-1 text-xs", videoProblem ? "text-red-400" : "text-muted-foreground")}>
              {videoProblem ?? (draft.kind === "live"
                ? "Start or schedule the stream on YouTube, Facebook or Twitch, then paste its link here. It plays on your page."
                : `Put the video on ${VIDEO_PLATFORMS}, then paste its link here. Use your own video, and make sure it is public.`)}
            </p>
          </div>
          {draft.kind === "live" && (
            <div>
              <Label htmlFor="article-live">When does it start?</Label>
              <Input id="article-live" type="datetime-local" value={draft.liveAt} onChange={(e) => set({ liveAt: e.target.value })} className="sm:w-64" />
              <p className="mt-1 text-xs text-muted-foreground">Your own time. Readers see it in theirs.</p>
            </div>
          )}
          {video && (
            <VideoPlayer
              key={video.url} url={video.url} poster={articlePhotoUrl(draft.cover)} title={draft.title || "Your video"}
              liveAt={draft.kind === "live" && draft.liveAt ? new Date(draft.liveAt).toISOString() : null}
            />
          )}
        </div>
      )}
      <div>
        <Label htmlFor="article-title">Title</Label>
        <Input id="article-title" maxLength={140} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="article-place">Place</Label>
          <Input id="article-place" maxLength={80} placeholder="A city, region or island" value={draft.destination} onChange={(e) => set({ destination: e.target.value })} />
        </div>
        <div>
          <Label>Country</Label>
          <TouchSelect
            options={COUNTRIES_LIST.map((c) => ({ value: c, label: c }))} value={draft.country} onChange={(country) => set({ country })}
            title="Choose a country" placeholder="Choose a country" searchPlaceholder="Search countries…"
          />
        </div>
        <div>
          <Label htmlFor="article-category">Category</Label>
          <Select value={draft.category} onValueChange={(category) => set({ category })}>
            <SelectTrigger id="article-category"><SelectValue placeholder="Choose a category" /></SelectTrigger>
            <SelectContent>
              {categories.filter((c) => c.active || c.id === draft.category).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="article-tags">Keywords (optional)</Label>
          <Input id="article-tags" placeholder="hiking, seafood, family" value={draft.tags} onChange={(e) => set({ tags: e.target.value })} />
        </div>
      </div>
      <PictureField label="Photo" hint={`${draft.kind === "slides" ? "Your first picture, unless you choose another. " : ""}Shown at the top and wherever the story is shared. Use your own photo.`} url={articlePhotoUrl(draft.cover)} onPick={(file) => upload(file)} />
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="article-body">{draft.kind === "text" ? "Text" : draft.kind === "slides" ? "About this slide show" : "About this video"}</Label>
          <div className="flex gap-1">
            {!preview && TOOLS.map((t) => (
              <Button key={t.label} type="button" variant="ghost" size="icon" className="h-9 w-9" onClick={() => format(t)} aria-label={t.label} title={t.label}>
                <t.icon className="h-4 w-4" />
              </Button>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setPreview(!preview)}>{preview ? "Keep writing" : "Preview"}</Button>
          </div>
        </div>
        {preview ? (
          <div className="min-h-64 rounded-md border border-border p-5">
            {draft.kind === "text" && draft.look === "magazine" && draft.cover && <div className="mb-8"><MagazineHero photo={articlePhotoUrl(draft.cover)!} title={draft.title || "Your title"} /></div>}
            {draft.body.trim() ? (
              <StoryText look={draft.kind === "text" ? draft.look : "classic"} text={draft.body} photo={articlePhotoUrl(draft.cover)} place={[draft.destination, draft.country].filter(Boolean).join(", ")} />
            ) : <p className="text-sm text-muted-foreground">Nothing written yet.</p>}
          </div>
        ) : (
          <Textarea id="article-body" ref={area} rows={draft.kind === "text" ? 18 : 6} maxLength={40000} value={draft.body} onChange={(e) => set({ body: e.target.value })} className="text-base leading-7" />
        )}
        <p className={`mt-1 text-xs ${words > MAX_WORDS ? "text-red-400" : "text-muted-foreground"}`}>
          {draft.kind !== "text" && `Tell people what it is about, in at least ${MIN_VIDEO_WORDS} words. `}
          {words.toLocaleString("en-ZA")} of at most {MAX_WORDS.toLocaleString("en-ZA")} words. Leave an empty line between paragraphs.
        </p>
      </div>
      <fieldset className="space-y-4 rounded-lg border border-border bg-card p-5">
        <legend className="px-1 text-sm font-semibold">What readers can do</legend>
        <SwitchRow label="Likes" hint="Members can like this story." checked={draft.likes} onChange={(likes) => set({ likes })} />
        <SwitchRow label="Comments" hint="Members can comment. You can delete any comment." checked={draft.comments} onChange={(comments) => set({ comments })} />
        <SwitchRow label="Sharing" hint="Shows a Share button for WhatsApp, Facebook and more." checked={draft.sharing} onChange={(sharing) => set({ sharing })} />
      </fieldset>
      <div className="border-t border-border pt-5">
        {missing.length > 0 && <p className="mb-3 text-sm text-muted-foreground">Still needed before you can publish: {missing.join(", ")}.</p>}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => save(true)} disabled={!!saving || uploading || missing.length > 0} className="bg-accent text-accent-foreground hover:bg-gold-dark">
            {saving === "publish" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {live ? "Publish changes" : "Publish"}
          </Button>
          {!live && (
            <Button variant="outline" onClick={() => save(false)} disabled={!!saving || uploading}>
              {saving === "draft" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save as draft
            </Button>
          )}
        </div>
      </div>
    </div>,
  );
};

export default ArticleEditorPage;
