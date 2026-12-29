import type { ReactNode } from "react";
import type { StoryLook } from "@/lib/articles";
import { cn } from "@/lib/utils";

const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(part);
    if (link) {
      return (
        <a key={i} href={link[2]} target="_blank" rel="noopener noreferrer nofollow ugc" className="text-accent underline underline-offset-2">
          {link[1]}
        </a>
      );
    }
    return part;
  });
}

/** Shows an article's simple formatting (headings, bold, italics, links, lists) as safe elements, never as raw HTML. */
const ArticleBody = ({ text, look = "classic" }: { text: string; look?: StoryLook }) => {
  const blocks = text.replace(/\r/g, "").split(/\n[ \t]*\n+/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={cn("space-y-5 text-base leading-8 text-foreground/90 md:text-lg md:leading-9", look === "magazine" && "story-magazine", look === "diary" && "story-diary")}>
      {blocks.map((block, i) => {
        const heading = /^(#{1,3})\s+(.*)$/.exec(block);
        if (heading && !block.includes("\n")) {
          return heading[1].length === 3 ? (
            <h3 key={i} className="pt-2 font-display text-xl font-bold text-foreground">{inline(heading[2])}</h3>
          ) : (
            <h2 key={i} className="pt-3 font-display text-2xl font-bold text-foreground">{inline(heading[2])}</h2>
          );
        }
        const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
        if (lines.every((l) => /^[-*]\s+/.test(l))) {
          return <ul key={i} className="list-disc space-y-1.5 pl-6">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^[-*]\s+/, ""))}</li>)}</ul>;
        }
        if (lines.every((l) => /^\d+\.\s+/.test(l))) {
          return <ol key={i} className="list-decimal space-y-1.5 pl-6">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\d+\.\s+/, ""))}</li>)}</ol>;
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
};

export default ArticleBody;
