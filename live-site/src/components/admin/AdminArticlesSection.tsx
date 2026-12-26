import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import ConfirmDelete from "@/components/ConfirmDelete";
import { toast } from "@/hooks/use-toast";
import { REPORT_REASONS } from "@/lib/articles";
import { formatDay } from "@/lib/formatDay";
import { errorText, rpc } from "@/lib/rpc";

interface AdminArticle {
  id: string; slug: string; title: string; author_id: string; author_name: string; country: string; status: "draft" | "published";
  hidden: boolean; featured: boolean; views_count: number; likes_count: number; comments_count: number; shares_count: number;
  admin_note: string; published_at: string | null; updated_at: string;
}
interface Report {
  id: string; article_id: string; slug: string; title: string; reporter_name: string; reason: string; details: string; status: string; created_at: string;
}

/** Admin: reports, picked articles, and hiding what breaks the rules. */
const AdminArticlesSection = () => {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const articles = useQuery({ queryKey: ["admin-articles"], queryFn: async () => (await rpc<AdminArticle[] | null>("admin_list_articles")) ?? [] });
  const reports = useQuery({ queryKey: ["admin-articles", "reports"], queryFn: async () => (await rpc<Report[] | null>("admin_list_article_reports")) ?? [] });

  const run = async (name: string, args: Record<string, unknown>) => {
    try {
      await rpc(name, args);
      toast({ title: "Saved" });
      qc.invalidateQueries({ queryKey: ["admin-articles"] });
      qc.invalidateQueries({ queryKey: ["articles"] });
    } catch (e) {
      toast({ title: "Not saved", description: errorText(e), variant: "destructive" });
    }
  };
  const moderate = (a: AdminArticle, patch: { featured?: boolean; hidden?: boolean }) =>
    run("admin_moderate_article", { _id: a.id, _featured: patch.featured ?? a.featured, _hidden: patch.hidden ?? a.hidden, _note: notes[a.id] ?? a.admin_note });

  if (articles.isLoading) return <Loader2 className="h-6 w-6 animate-spin text-accent" />;
  if (articles.error) return <p className="text-sm text-red-400">{errorText(articles.error)}</p>;

  const open = (reports.data ?? []).filter((r) => r.status === "open");
  const term = search.trim().toLowerCase();
  const list = (articles.data ?? []).filter((a) => !term || `${a.title} ${a.author_name} ${a.country}`.toLowerCase().includes(term));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Travel Articles</h2>
        <p className="text-sm text-muted-foreground">Members publish straight away. Here you handle reports, pick favourites for the top of the page, and hide articles that break the rules.</p>
      </div>

      <section className="space-y-3">
        <h3 className="font-semibold">Reports to look at ({open.length})</h3>
        {open.length === 0 && <p className="text-sm text-muted-foreground">No open reports.</p>}
        {open.map((r) => (
          <Card key={r.id}>
            <CardContent className="space-y-2 p-4 text-sm">
              <p><a href={`/travel-articles/${r.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-accent">{r.title}</a></p>
              <p className="text-muted-foreground">{REPORT_REASONS.find((x) => x.value === r.reason)?.label} · from {r.reporter_name} · {formatDay(r.created_at)}</p>
              {r.details && <p className="whitespace-pre-line">{r.details}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => run("admin_resolve_article_report", { _id: r.id, _status: "dismissed" })}>Nothing wrong</Button>
                <Button size="sm" onClick={() => run("admin_resolve_article_report", { _id: r.id, _status: "actioned" })}>Dealt with</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold">All articles ({articles.data?.length ?? 0})</h3>
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, author or country" aria-label="Search articles" className="w-full sm:w-72" />
        </div>
        {list.length === 0 && <p className="text-sm text-muted-foreground">Nothing here.</p>}
        {list.map((a) => (
          <Card key={a.id}>
            <CardContent className="space-y-3 p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <a href={`/travel-articles/${a.slug}`} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-accent">{a.title || "Untitled draft"}</a>
                <Badge variant="secondary">{a.hidden ? "Hidden" : a.status === "published" ? "Live" : "Draft"}</Badge>
                {a.featured && <Badge className="bg-accent text-accent-foreground">Picked</Badge>}
              </div>
              <p className="text-muted-foreground">
                {a.author_name}{a.country && ` · ${a.country}`} · {formatDay(a.published_at ?? a.updated_at)} · {a.views_count} views · {a.likes_count} likes · {a.comments_count} comments
              </p>
              <Input
                value={notes[a.id] ?? a.admin_note} onChange={(e) => setNotes((n) => ({ ...n, [a.id]: e.target.value }))}
                maxLength={500} placeholder="Note to the author, shown when you hide the article" aria-label="Note to the author"
              />
              <div className="flex flex-wrap gap-2">
                {a.status === "published" && !a.hidden && (
                  <Button size="sm" variant="outline" onClick={() => moderate(a, { featured: !a.featured })}>{a.featured ? "Remove from picks" : "Pick for the top"}</Button>
                )}
                <Button size="sm" variant="outline" onClick={() => moderate(a, { hidden: !a.hidden })}>{a.hidden ? "Show again" : "Hide"}</Button>
                <ConfirmDelete title="Delete this article?" text="It is removed for good, with its likes and comments. Hiding it can be undone." onConfirm={() => run("delete_article", { _id: a.id })}>
                  <Button size="sm" variant="ghost" className="text-red-400 hover:text-red-300">Delete</Button>
                </ConfirmDelete>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>
    </div>
  );
};

export default AdminArticlesSection;
