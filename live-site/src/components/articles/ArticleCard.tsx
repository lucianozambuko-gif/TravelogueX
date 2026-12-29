import { Heart, Play } from "lucide-react";
import { Link } from "react-router-dom";
import type { ArticleCardData } from "@/hooks/useArticles";
import { articlePhotoUrl, MIN_WORDS, readingMinutes } from "@/lib/articles";
import { formatDay } from "@/lib/formatDay";
import { videoLabel } from "@/lib/videoLinks";

export const ArticleCard = ({ article: a }: { article: ArticleCardData }) => {
  const photo = articlePhotoUrl(a.cover_path);
  const video = videoLabel(a);
  return (
    <Link to={`/travel-stories/${a.slug}`} className="group flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-accent/50">
      <div className="relative aspect-[3/2] overflow-hidden bg-muted">
        {photo && <img src={photo} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        {video && (
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded bg-black/75 px-2 py-1 text-xs font-semibold text-white">
            <Play className="h-3 w-3 fill-current" /> {video}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-accent">{[a.destination, a.country].filter(Boolean).join(", ")}</p>
        <h3 className="mt-1 font-display text-lg font-semibold leading-snug text-foreground group-hover:text-accent">{a.title}</h3>
        <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{a.excerpt}</p>
        <p className="mt-auto flex flex-wrap items-center gap-x-2 pt-3 text-xs text-muted-foreground">
          {a.author_name && <span className="text-foreground/80">{a.author_name}</span>}
          {a.published_at && <span>{formatDay(a.published_at)}</span>}
          {(!video || a.word_count >= MIN_WORDS) && <span>{readingMinutes(a.word_count)} min read</span>}
          {a.allow_likes && !!a.likes_count && <span className="flex items-center gap-1"><Heart className="h-3 w-3" /> {a.likes_count}</span>}
        </p>
      </div>
    </Link>
  );
};

export const ArticleGrid = ({ articles }: { articles: ArticleCardData[] }) => (
  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {articles.map((a) => <ArticleCard key={a.id} article={a} />)}
  </div>
);
