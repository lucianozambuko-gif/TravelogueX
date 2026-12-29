import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { NamedComment } from "@/components/share/CommentList";
import { useAuth } from "@/contexts/AuthContext";
import { useMyMember } from "@/hooks/useConnections";
import { supabase } from "@/integrations/supabase/client";
import { ARTICLE_COLUMNS, type Article, type ArticleSummary } from "@/lib/articles";
import { errorText, rpc } from "@/lib/rpc";
import type { Slide } from "@/lib/storySlides";

// The article tables are newer than the generated types file.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const from = (table: string) => (supabase as any).from(table);

export interface ArticleFilters {
  q?: string;
  country?: string;
  author?: string;
  category?: string;
  featured?: boolean;
  kind?: "text" | "slides" | "video" | "live";
  sort?: "recent" | "oldest" | "popular" | "alpha";
  limit?: number;
  offset?: number;
}

export function useArticleSearch(f: ArticleFilters, enabled = true) {
  return useQuery({
    queryKey: ["articles", "search", f],
    enabled,
    queryFn: async () =>
      (await rpc<ArticleSummary[] | null>("search_articles", {
        _q: f.q ?? "",
        _country: f.country ?? null,
        _author: f.author ?? null,
        _category: f.category ?? null,
        _featured: f.featured ?? null,
        _sort: f.sort ?? "recent",
        _limit: f.limit ?? 12,
        _offset: f.offset ?? 0,
        _kind: f.kind ?? null,
      })) ?? [],
  });
}

export function useArticleCategories() {
  return useQuery({
    queryKey: ["articles", "categories"],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await from("article_categories").select("id, name, active").order("sort");
      if (error) throw error;
      return data as { id: string; name: string; active: boolean }[];
    },
  });
}

export function useArticleCountries() {
  return useQuery({
    queryKey: ["articles", "countries"],
    queryFn: async () => (await rpc<{ country: string; articles: number }[] | null>("article_countries")) ?? [],
  });
}

/** One article with its author, by web address or by id. */
export function useArticle(by: "slug" | "id", value: string | null | undefined) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["articles", "one", by, value, user?.id ?? null],
    enabled: !!value,
    queryFn: async () => {
      const { data, error } = await from("articles").select(ARTICLE_COLUMNS).eq(by, value).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { data: author } = await supabase.from("members").select("id, full_name, avatar_url").eq("id", data.author_id).maybeSingle();
      return { ...(data as Article), author };
    },
  });
}

/** The article's text: nothing for visitors, the first 40% for free members, all of it with a plan. */
export function useArticleText(id: string | undefined, plan: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["articles", "text", id, user?.id ?? null, plan],
    enabled: !!user && !!id,
    queryFn: async () =>
      (await rpc<{ access: "full" | "preview"; content: string }[] | null>("get_article_text", { _id: id }))?.[0] ?? null,
  });
}

/** The slides of a slide show: all of them with a plan, the first 40% for everyone else. */
export function useStorySlides(id: string | undefined, plan: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["articles", "slides", id, user?.id ?? null, plan],
    enabled: !!id,
    queryFn: async () =>
      (await rpc<{ access: "full" | "preview"; total: number; slides: Slide[] }[] | null>("get_story_slides", { _id: id }))?.[0] ?? null,
  });
}

/** Everything a signed-in reader can do with an article. */
export function useArticleActions(id: string | undefined) {
  const { data: me } = useMyMember();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["articles"] });
  const onError = (e: unknown) => { toast.error(errorText(e)); };

  const { data: mine = { liked: false, saved: false } } = useQuery({
    queryKey: ["articles", "mine", id, me?.id],
    enabled: !!id && !!me,
    queryFn: async () => {
      const [like, save] = await Promise.all(
        ["article_likes", "article_saves"].map((t) => from(t).select("article_id").eq("article_id", id).eq("member_id", me!.id).maybeSingle()),
      );
      return { liked: !!like.data, saved: !!save.data };
    },
  });
  const like = useMutation({ mutationFn: (on: boolean) => rpc("set_article_like", { _id: id, _on: on }), onSuccess: refresh, onError });
  const save = useMutation({ mutationFn: (on: boolean) => rpc("set_article_saved", { _id: id, _on: on }), onSuccess: refresh, onError });
  const comment = useMutation({ mutationFn: (text: string) => rpc("add_article_comment", { _id: id, _content: text }), onSuccess: refresh, onError });
  const uncomment = useMutation({ mutationFn: (c: string) => rpc("delete_article_comment", { _comment: c }), onSuccess: refresh, onError });
  return { me, mine, like, save, comment, uncomment };
}

export function useArticleComments(id: string | undefined, enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["articles", "comments", id, user?.id ?? null],
    enabled: !!id && enabled,
    queryFn: async () => (await rpc<NamedComment[] | null>("list_article_comments", { _id: id })) ?? [],
  });
}

export function useMyArticles() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["articles", "my", user?.id],
    enabled: !!user,
    queryFn: async () => (await rpc<(Article & { admin_note: string })[] | null>("my_articles")) ?? [],
  });
}

/** Articles this member saved with the star, newest first. */
export function useSavedArticles() {
  const { data: me } = useMyMember();
  return useQuery({
    queryKey: ["articles", "saved", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await from("article_saves")
        .select("created_at, article:articles(id, slug, title, excerpt, destination, country, cover_path, video_url, live_at, look, slide_count, published_at, word_count)")
        .eq("member_id", me!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      // An article that was taken down since comes back empty.
      return (data as { article: ArticleCardData | null }[]).map((r) => r.article).filter((a): a is ArticleCardData => !!a);
    },
  });
}

export type ArticleCardData = Pick<
  ArticleSummary, "id" | "slug" | "title" | "excerpt" | "destination" | "country" | "cover_path" | "video_url" | "live_at" | "look" | "slide_count" | "published_at" | "word_count"
> & Partial<Pick<ArticleSummary, "author_name" | "category_name" | "allow_likes" | "likes_count">>;
