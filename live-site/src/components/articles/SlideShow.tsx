import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight, Maximize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import SlideView from "@/components/articles/SlideView";
import { formatSeconds, showSeconds, silentSeconds, slideFileUrl, type Slide } from "@/lib/storySlides";
import { cn } from "@/lib/utils";

interface SlideShowProps {
  slides: Slide[];
  title: string;
  /** All slides in the show, when the viewer gets only the first few. */
  total?: number;
  /** Shown after the last slide the viewer may see. */
  ending?: ReactNode;
}

/** Plays a slide show: each slide stays until its sound ends. Sound starts only after a press. */
const SlideShow = ({ slides, title, total = slides.length, ending }: SlideShowProps) => {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  // One audio element for the whole show: phones only allow sound from an element the viewer started.
  const audio = useRef<HTMLAudioElement>(null);
  const touchX = useRef<number | null>(null);

  const last = slides.length - 1 + (ending ? 1 : 0);
  const slide: Slide | undefined = slides[at];
  const sound = slideFileUrl(slide?.sound ?? null);
  const secs = showSeconds(slides);

  const go = useCallback((to: number) => { setEnded(false); setAt(Math.max(0, Math.min(last, to))); }, [last]);
  const next = useCallback(() => {
    if (at < last) go(at + 1);
    else { setPlaying(false); setEnded(true); }
  }, [at, last, go]);
  // The panel after the last free slide has nothing to play.
  useEffect(() => { if (!slide && playing) { setPlaying(false); setEnded(true); } }, [slide, playing]);

  // Slides can be removed in the editor while the show is open.
  useEffect(() => { if (at > last) setAt(Math.max(0, last)); }, [at, last]);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    setSoundError(false);
    if (sound) {
      if (el.src !== sound) el.src = sound;
    } else {
      el.pause();
      el.removeAttribute("src");
    }
  }, [sound, at]);

  useEffect(() => {
    const el = audio.current;
    if (!el || !sound || soundError) return;
    if (playing) el.play().catch((e: Error) => { if (e.name === "NotAllowedError") setPlaying(false); });
    else el.pause();
  }, [playing, sound, soundError, at]);

  // Without sound, or when it can't be played, the slide moves on by itself.
  useEffect(() => {
    if (!playing || !slide || (sound && !soundError)) return;
    const timer = setTimeout(next, silentSeconds(slide) * 1000);
    return () => clearTimeout(timer);
  }, [playing, slide, sound, soundError, next]);

  // Fetch the next picture early, so there is no empty moment between slides.
  const upcoming = slideFileUrl(slides[at + 1]?.photo ?? null);
  useEffect(() => { if (upcoming && playing) new Image().src = upcoming; }, [upcoming, playing]);

  if (!slides.length) return null;

  const start = () => {
    if (ended || !slide) go(0);
    setPlaying(true);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else return;
    e.preventDefault();
  };
  const onTouchEnd = (e: TouchEvent) => {
    const moved = touchX.current === null ? 0 : e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(moved) > 45) { if (moved < 0) go(at + 1); else go(at - 1); }
  };
  const control = "flex h-11 w-11 items-center justify-center rounded text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-30";

  return (
    <section
      ref={frame} aria-roledescription="slide show" aria-label={`Slide show: ${title}`} onKeyDown={onKey}
      className="mt-6 flex flex-col overflow-hidden rounded-lg bg-black [&:fullscreen]:rounded-none"
    >
      <div
        className="relative aspect-[4/3] w-full flex-1 overflow-hidden sm:aspect-video [:fullscreen_&]:aspect-auto"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}
      >
        {slide ? (
          <div key={at} className="absolute inset-0 motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500"><SlideView slide={slide} alt={`Slide ${at + 1}`} /></div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center overflow-auto bg-card p-5 text-center">{ending}</div>
        )}
        {at === 0 && !playing && (
          <button type="button" onClick={start} className="group absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/25" aria-label={`Play: ${title}`}>
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg transition-transform group-hover:scale-105">
              <Play className="ml-1 h-7 w-7 fill-current" />
            </span>
            <span className="rounded bg-black/75 px-2.5 py-1 text-xs font-semibold text-white">
              {total} slides{secs > 0 && (slides.length === total ? `, ${formatSeconds(secs)} of sound` : ", with sound")}
            </span>
          </button>
        )}
      </div>
      <div className="h-1 bg-white/20"><div className="h-full bg-accent transition-[width] duration-300" style={{ width: `${(Math.min(at + 1, total) / total) * 100}%` }} /></div>
      <div className="flex items-center gap-1 px-2 py-1">
        <button type="button" className={control} onClick={() => (playing ? setPlaying(false) : start())} aria-label={playing ? "Pause" : ended ? "Play again" : "Play"}>
          {playing ? <Pause className="h-5 w-5" /> : ended ? <RotateCcw className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button type="button" className={control} onClick={() => go(at - 1)} disabled={at === 0} aria-label="Previous slide"><ChevronLeft className="h-6 w-6" /></button>
        <button type="button" className={control} onClick={() => go(at + 1)} disabled={at === last} aria-label="Next slide"><ChevronRight className="h-6 w-6" /></button>
        <span className="px-1 text-sm tabular-nums text-white" aria-live="polite">{slide ? `${at + 1} / ${total}` : `${slides.length} of ${total} shown`}</span>
        {soundError && <span className="text-xs text-white/80">The sound couldn't be played</span>}
        <span className="flex-1" />
        {secs > 0 && (
          <button type="button" className={control} onClick={() => setMuted(!muted)} aria-label={muted ? "Turn sound on" : "Turn sound off"}>
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        )}
        {document.fullscreenEnabled && (
          <button
            type="button" className={cn(control, "hidden sm:flex")} aria-label="Full screen"
            onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : frame.current?.requestFullscreen())?.catch(() => undefined)}
          >
            <Maximize className="h-5 w-5" />
          </button>
        )}
      </div>
      <audio ref={audio} muted={muted} preload="none" onEnded={next} onError={() => { if (sound) setSoundError(true); }} />
    </section>
  );
};

export default SlideShow;
