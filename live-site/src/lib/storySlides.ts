import { supabase } from "@/integrations/supabase/client";
import { resizePhoto } from "@/lib/resizePhoto";

/** Slide show rules. The database enforces the same limits (20261229210000_story_slides.sql). */
export const MAX_SLIDES = 20;
export const MIN_SLIDES = 2;
export const MAX_SLIDE_TEXT = 200;
export const MAX_SLIDE_SECONDS = 180;
export const MAX_SHOW_SECONDS = 600;
/** How long a slide without sound stays up. */
const SILENT_SECONDS = 5;

export type SlideLook = "whole" | "cover" | "center" | "side";
export type SlideColor = "navy" | "gold" | "forest" | "cream";

export interface Slide {
  photo: string | null;
  sound: string | null;
  /** Length of the sound. */
  secs: number;
  text: string;
  look: SlideLook;
  color: SlideColor;
}

export const SLIDE_LOOKS: { value: SlideLook; label: string }[] = [
  { value: "cover", label: "Full photo, words below" },
  { value: "center", label: "Full photo, big words" },
  { value: "side", label: "Photo beside words" },
  { value: "whole", label: "Whole picture, uncropped" },
];
export const SLIDE_COLORS: { value: SlideColor; label: string; background: string; text: string }[] = [
  { value: "navy", label: "Navy", background: "#171F4E", text: "#FFFFFF" },
  { value: "gold", label: "Gold", background: "#FFB501", text: "#171F4E" },
  { value: "forest", label: "Forest green", background: "#1F4A3A", text: "#FFFFFF" },
  { value: "cream", label: "Cream", background: "#F6EFE0", text: "#2B2620" },
];

export const newSlide = (patch: Partial<Slide> = {}): Slide => ({ photo: null, sound: null, secs: 0, text: "", look: "cover", color: "navy", ...patch });

export function showSeconds(slides: Slide[]): number {
  return slides.reduce((sum, s) => sum + (s.sound ? s.secs : 0), 0);
}

/** Seconds a silent slide stays: longer when there is more to read. */
export function silentSeconds(slide: Slide): number {
  const words = slide.text.split(/\s+/).filter(Boolean).length;
  return Math.min(20, Math.max(SILENT_SECONDS, Math.round(2 + words / 2.5)));
}

export function formatSeconds(secs: number): string {
  const s = Math.round(secs);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** What still has to be added before the slides can be published. */
export function slidesMissing(slides: Slide[]): string[] {
  const missing: string[] = [];
  if (slides.length < MIN_SLIDES) missing.push(`at least ${MIN_SLIDES} slides`);
  slides.forEach((s, i) => { if (!s.photo && !s.text.trim()) missing.push(`a picture or words on slide ${i + 1}`); });
  if (showSeconds(slides) > MAX_SHOW_SECONDS) missing.push("less sound (at most 10 minutes in total)");
  return missing;
}

export const slideFiles = (slides: Slide[]): string[] => slides.flatMap((s) => [s.photo, s.sound]).filter((f): f is string => !!f);

const bucket = () => supabase.storage.from("story-media");

export function slideFileUrl(path: string | null): string | null {
  return path ? bucket().getPublicUrl(path).data.publicUrl : null;
}

async function store(userId: string, blob: Blob, ext: "jpg" | "mp3"): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await bucket().upload(path, blob, { contentType: ext === "jpg" ? "image/jpeg" : "audio/mpeg", cacheControl: "31536000" });
  if (error) {
    throw new Error(/row-level security/i.test(error.message)
      ? "This couldn't be stored. Each member has 100 MB for slide shows, on a plan or in the free week. Delete an old slide show to make room."
      : "The upload didn't work. Check your connection and try again.");
  }
  return path;
}

export const storeSlidePhoto = async (userId: string, picture: File | Blob) =>
  store(userId, picture instanceof File ? await resizePhoto(picture, 1600) : picture, "jpg");
export const storeSlideSound = (userId: string, mp3: Blob) => store(userId, mp3, "mp3");

/** Frees the space of files no slide uses any more. A failure only leaves a stray file, so it is not shown. */
export async function removeSlideFiles(paths: string[]): Promise<void> {
  if (paths.length) await bucket().remove(paths).catch(() => undefined);
}
