import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, FileText, ImagePlus, Loader2, Mic, Music, Square, Trash2, Type } from "lucide-react";
import SlideShow from "@/components/articles/SlideShow";
import SlideView from "@/components/articles/SlideView";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { pdfToPictures } from "@/lib/pdfSlides";
import { errorText } from "@/lib/rpc";
import { toSlideSound } from "@/lib/slideSound";
import {
  formatSeconds, MAX_SHOW_SECONDS, MAX_SLIDE_SECONDS, MAX_SLIDE_TEXT, MAX_SLIDES, newSlide, showSeconds, SLIDE_COLORS, SLIDE_LOOKS,
  slideFileUrl, storeSlidePhoto, storeSlideSound, type Slide, type SlideLook,
} from "@/lib/storySlides";
import { cn } from "@/lib/utils";

const canRecord = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

/** Record with the microphone, or pick a sound file. */
const SlideSound = ({ slide, onSound, onRemove }: { slide: Slide; onSound: (file: Blob) => Promise<void>; onRemove: () => void }) => {
  const [recorder, setRecorder] = useState<MediaRecorder | null>(null);
  const [secs, setSecs] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const live = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);

  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      live.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!recorder) return;
    const started = Date.now();
    const timer = setInterval(() => {
      const now = (Date.now() - started) / 1000;
      setSecs(now);
      if (now >= MAX_SLIDE_SECONDS && recorder.state === "recording") recorder.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [recorder]);

  const addFile = async (file: Blob) => {
    setBusy(true);
    setError("");
    try {
      await onSound(file);
    } catch (e) {
      setError(errorText(e, "The sound couldn't be added. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  const record = async () => {
    setError("");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("We can't use your microphone. Allow it for this site in your browser, or choose a sound file.");
      return;
    }
    const parts: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      live.current = null;
      if (gone.current) return;
      setRecorder(null);
      void addFile(new Blob(parts, { type: rec.mimeType }));
    };
    live.current = rec;
    rec.start();
    setSecs(0);
    setRecorder(rec);
  };

  return (
    <div>
      {busy ? (
        <p className="flex h-9 items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin text-accent" /> Preparing the sound…</p>
      ) : recorder ? (
        <Button type="button" size="sm" className="bg-red-600 text-white hover:bg-red-700" onClick={() => recorder.stop()}>
          <Square className="fill-current" /> Stop recording ({formatSeconds(secs)})
        </Button>
      ) : slide.sound ? (
        <div className="flex flex-wrap items-center gap-2">
          <audio controls preload="none" src={slideFileUrl(slide.sound)!} className="h-9 w-56 max-w-full" aria-label="Sound on this slide" />
          <span className="text-xs text-muted-foreground">{formatSeconds(slide.secs)}</span>
          <Button type="button" size="sm" variant="ghost" onClick={onRemove}>Remove sound</Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canRecord && <Button type="button" size="sm" variant="outline" onClick={record}><Mic /> Record your voice</Button>}
          <Button asChild size="sm" variant="outline">
            <label className="cursor-pointer focus-within:ring-2 focus-within:ring-ring">
              <Music /> Choose a sound file
              <input type="file" accept="audio/*,.mp3,.m4a,.wav" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addFile(f); }} />
            </label>
          </Button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
};

interface SlidesEditorProps {
  slides: Slide[];
  /** Always a function, because pictures and sound arrive while the author keeps editing. */
  onChange: (change: (slides: Slide[]) => Slide[]) => void;
  /** Called for each stored file, so files that end up unused can be removed. */
  onStored: (path: string) => void;
  /** The first picture, to use as the story's photo when there is none yet. */
  onFirstPicture: (picture: Blob) => void;
  onBusy: (busy: boolean) => void;
  userId: string;
  title: string;
}

/** Build a slide show from pictures, a PDF of a presentation, words and sound. */
const SlidesEditor = ({ slides, onChange, onStored, onFirstPicture, onBusy, userId, title }: SlidesEditorProps) => {
  // Slides have no id of their own; these keys keep each row's state with its slide while the order changes.
  const keys = useRef(new WeakMap<Slide, string>());
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(false);
  const working = useRef(0);

  const keyOf = (s: Slide) => {
    if (!keys.current.has(s)) keys.current.set(s, crypto.randomUUID());
    return keys.current.get(s)!;
  };
  const patch = (key: string, change: Partial<Slide>) =>
    onChange((all) => all.map((s) => {
      if (keyOf(s) !== key) return s;
      const changed = { ...s, ...change };
      keys.current.set(changed, key);
      return changed;
    }));
  const move = (i: number, by: number) =>
    onChange((all) => {
      const next = [...all];
      const [s] = next.splice(i, 1);
      next.splice(i + by, 0, s);
      return next;
    });
  const track = async <T,>(work: () => Promise<T>): Promise<T> => {
    working.current += 1;
    onBusy(true);
    try {
      return await work();
    } finally {
      working.current -= 1;
      if (!working.current) onBusy(false);
    }
  };

  const room = MAX_SLIDES - slides.length;
  const add = (slide: Slide) => onChange((all) => (all.length < MAX_SLIDES ? [...all, slide] : all));
  const start = (work: () => Promise<void>) => {
    setError("");
    setNotice("");
    void track(work).catch((e) => setError(errorText(e, "That didn't work. Please try again."))).finally(() => setProgress(null));
  };
  const addPictures = (files: File[]) => start(async () => {
    // Presentations saved as pictures are named Slide1, Slide2, … Slide10.
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const chosen = sorted.slice(0, room);
    for (const [i, file] of chosen.entries()) {
      setProgress(`Adding picture ${i + 1} of ${chosen.length}`);
      const photo = await storeSlidePhoto(userId, file);
      onStored(photo);
      if (i === 0) onFirstPicture(file);
      add(newSlide({ photo }));
    }
    if (files.length > room) setNotice(`Only the first ${room} pictures fit. A show can have ${MAX_SLIDES} slides.`);
  });
  const addPdf = (file: File) => start(async () => {
    setProgress("Opening your presentation");
    const { pages } = await pdfToPictures(file, room, async (picture, page, count) => {
      setProgress(`Adding slide ${page} of ${count}`);
      const photo = await storeSlidePhoto(userId, picture);
      onStored(photo);
      if (page === 1) onFirstPicture(picture);
      add(newSlide({ photo, look: "whole" }));
    });
    if (pages > room) setNotice(`Your presentation has ${pages} pages. Only the first ${room} fit, because a show can have ${MAX_SLIDES} slides.`);
  });
  const addSound = (key: string) => (file: Blob) => track(async () => {
    const { mp3, secs } = await toSlideSound(file);
    if (showSeconds(slides) + secs > MAX_SHOW_SECONDS) throw new Error("A show can have at most 10 minutes of sound in total.");
    const sound = await storeSlideSound(userId, mp3);
    onStored(sound);
    patch(key, { sound, secs });
  });

  const full = room <= 0;
  const pickButton = "cursor-pointer focus-within:ring-2 focus-within:ring-ring";
  return (
    <div className="space-y-5 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div>
        <h2 className="font-display text-xl font-bold">Your slides</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Up to {MAX_SLIDES} slides. Give each one a picture, a few words and a sound: your voice, or music you may use.
        </p>
      </div>
      <details className="rounded-md border border-border p-3 text-sm">
        <summary className="cursor-pointer font-medium">I already have a PowerPoint</summary>
        <div className="mt-2 space-y-2 text-muted-foreground">
          <p><strong className="text-foreground">To add sound here:</strong> in PowerPoint, save it as a PDF, then press "Add a presentation (PDF)". Each page becomes a slide. Movement and sound inside the file don't come along, so add the sound per slide below. This works for Keynote, Google Slides and Canva too.</p>
          <p><strong className="text-foreground">To keep its own sound and movement:</strong> in PowerPoint, export it as a video and put that on YouTube. Then choose Video at the top of this page and paste the link.</p>
        </div>
      </details>
      <div className="flex flex-wrap gap-2">
        <Button asChild={!full && !progress} type="button" variant="outline" disabled={full || !!progress}>
          <label className={pickButton}>
            <ImagePlus /> Add pictures
            <input type="file" accept="image/*" multiple className="sr-only" disabled={full || !!progress} onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) addPictures(f); }} />
          </label>
        </Button>
        <Button asChild={!full && !progress} type="button" variant="outline" disabled={full || !!progress}>
          <label className={pickButton}>
            <FileText /> Add a presentation (PDF)
            <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={full || !!progress} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) addPdf(f); }} />
          </label>
        </Button>
        <Button type="button" variant="outline" disabled={full || !!progress} onClick={() => add(newSlide())}><Type /> Add a slide with words</Button>
      </div>
      {progress && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin text-accent" /> {progress}…</p>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      {notice && <p role="status" className="text-sm text-accent">{notice}</p>}

      <ol className="space-y-4">
        {slides.map((s, i) => {
          const key = keyOf(s);
          const n = i + 1;
          return (
            <li key={key} className="grid gap-4 border-t border-border pt-4 md:grid-cols-[15rem_minmax(0,1fr)]">
              <div>
                <div className="relative aspect-video w-full overflow-hidden rounded bg-black"><SlideView slide={s} /></div>
                <div className="mt-1 flex items-center">
                  <span className="mr-auto text-sm font-medium">Slide {n}</span>
                  <Button type="button" size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move slide ${n} up`}><ArrowUp /></Button>
                  <Button type="button" size="icon" variant="ghost" disabled={i === slides.length - 1} onClick={() => move(i, 1)} aria-label={`Move slide ${n} down`}><ArrowDown /></Button>
                  <Button type="button" size="icon" variant="ghost" className="text-red-400" onClick={() => onChange((all) => all.filter((x) => keyOf(x) !== key))} aria-label={`Delete slide ${n}`}><Trash2 /></Button>
                </div>
              </div>
              <div className="min-w-0 space-y-3">
                <Textarea
                  rows={2} maxLength={MAX_SLIDE_TEXT} value={s.text} onChange={(e) => patch(key, { text: e.target.value })}
                  placeholder={s.photo ? "Words on this slide (optional)" : "Words on this slide"} aria-label={`Words on slide ${n}`}
                />
                <div className="flex flex-wrap items-center gap-3">
                  {s.photo && (
                    <Select value={s.look} onValueChange={(look) => patch(key, { look: look as SlideLook })}>
                      <SelectTrigger className="w-60" aria-label={`Layout of slide ${n}`}><SelectValue /></SelectTrigger>
                      <SelectContent>{SLIDE_LOOKS.map((l) => <SelectItem key={l.value} value={l.value}>{l.label}</SelectItem>)}</SelectContent>
                    </Select>
                  )}
                  <div role="radiogroup" aria-label={`Colour of slide ${n}`} className="flex gap-1">
                    {SLIDE_COLORS.map((c) => (
                      <button
                        key={c.value} type="button" role="radio" aria-checked={s.color === c.value} aria-label={c.label} title={c.label} onClick={() => patch(key, { color: c.value })}
                        className={cn("h-9 w-9 rounded-full border-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", s.color === c.value ? "border-accent ring-2 ring-accent/40" : "border-border")}
                        style={{ background: c.background }}
                      />
                    ))}
                  </div>
                </div>
                <SlideSound slide={s} onSound={addSound(key)} onRemove={() => patch(key, { sound: null, secs: 0 })} />
              </div>
            </li>
          );
        })}
      </ol>

      {slides.length > 0 && (
        <div className="border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={() => setPlaying(!playing)}>{playing ? "Close the show" : "Watch your show"}</Button>
            <span className="text-xs text-muted-foreground">
              {slides.length} of {MAX_SLIDES} slides, {formatSeconds(showSeconds(slides))} of {formatSeconds(MAX_SHOW_SECONDS)} minutes of sound
            </span>
          </div>
          {playing && <SlideShow slides={slides} title={title || "Your slide show"} />}
        </div>
      )}
    </div>
  );
};

export default SlidesEditor;
