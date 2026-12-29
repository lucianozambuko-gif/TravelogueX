import { supabase } from "@/integrations/supabase/client";

/** Travel Articles rules. The database enforces the same limits; these drive the editor and labels. */
export const MAX_WORDS = 1500;
export const MIN_WORDS = 50;
/** A video needs only a few words with it, and those are open to everyone. */
export const MIN_VIDEO_WORDS = 10;
export const FREE_PERCENT = 40;

/** How a story is shown. "slides" is a slide show; the others are written stories. */
export type StoryLook = "classic" | "magazine" | "diary" | "slides";
export const TEXT_LOOKS: { value: Exclude<StoryLook, "slides">; label: string; hint: string }[] = [
  { value: "classic", label: "Classic", hint: "Calm and easy to read" },
  { value: "magazine", label: "Magazine", hint: "Title on a large photo" },
  { value: "diary", label: "Travel diary", hint: "Cream paper, stuck-in photo" },
];

/** Same count as public.article_word_count: link addresses aren't words. */
export function countWords(body: string): number {
  return body.replace(/\]\([^)]*\)/g, " ").match(/\S*[\p{L}\p{N}]\S*/gu)?.length ?? 0;
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 200));
}

export const REPORT_REASONS = [
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "abuse", label: "Abuse or harassment" },
  { value: "copyright", label: "Copied from somewhere else" },
  { value: "misleading", label: "Misleading information" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
] as const;

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  destination: string;
  country: string;
  category_name: string;
  author_id: string;
  author_name: string;
  cover_path: string | null;
  published_at: string | null;
  word_count: number;
  featured: boolean;
  allow_likes: boolean;
  allow_comments: boolean;
  allow_sharing: boolean;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  video_url: string | null;
  live_at: string | null;
  look: StoryLook;
  slide_count: number;
  total: number;
}

export interface Article {
  id: string;
  author_id: string;
  slug: string;
  title: string;
  destination: string;
  country: string;
  category_id: string | null;
  tags: string[];
  cover_path: string | null;
  excerpt: string;
  video_url: string | null;
  live_at: string | null;
  look: StoryLook;
  slide_count: number;
  word_count: number;
  status: "draft" | "published";
  hidden: boolean;
  featured: boolean;
  allow_likes: boolean;
  allow_comments: boolean;
  allow_sharing: boolean;
  views_count: number;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** The columns visitors may read. admin_note is left out on purpose, so "select *" is refused. */
export const ARTICLE_COLUMNS =
  "id, author_id, slug, title, destination, country, category_id, tags, cover_path, excerpt, video_url, live_at, look, slide_count, word_count, status, hidden, featured, " +
  "allow_likes, allow_comments, allow_sharing, views_count, likes_count, comments_count, shares_count, published_at, created_at, updated_at";

export function articlePhotoUrl(path: string | null): string | null {
  return path ? supabase.storage.from("article-photos").getPublicUrl(path).data.publicUrl : null;
}
