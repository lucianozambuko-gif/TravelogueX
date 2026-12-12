import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, ExternalLink } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { formatDay } from "@/lib/formatDay";
import { companyPagePath, companyPageState } from "@/lib/companyPages";

interface AdminCompanyPage {
  owner_id: string;
  slug: string;
  name: string;
  tagline: string;
  is_public: boolean;
  admin_hidden: boolean;
  admin_note: string;
  updated_at: string;
  live_listings: number;
  is_visible: boolean;
  owner_member_id: string | null;
  owner_name: string | null;
}

/** Admin: see every company page and take one down (or put it back). */
const AdminCompanyPagesSection = () => {
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["admin-company-pages"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_list_company_pages");
      if (error) throw error;
      return (data ?? []) as AdminCompanyPage[];
    },
  });

  const setHidden = useMutation({
    mutationFn: async (v: { owner: string; hidden: boolean; note: string }) => {
      const { error } = await (supabase.rpc as any)("admin_set_company_page_hidden", {
        _owner: v.owner,
        _hidden: v.hidden,
        _note: v.note,
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["admin-company-pages"] });
      qc.invalidateQueries({ queryKey: ["company-page-links"] });
      toast({ title: v.hidden ? "Company page hidden" : "Company page can show again" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e?.message, variant: "destructive" }),
  });

  return (
    <div className="space-y-3 font-body">
      <div>
        <h3 className="font-semibold text-foreground">Company pages</h3>
        <p className="text-sm text-muted-foreground">
          A company's page goes public on its own once the company switches it on and you've approved at least one of its
          listings. Edits to the page don't come here for review, so hide a page if something on it isn't right.
        </p>
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {error && <p className="text-sm text-destructive">Could not load company pages: {(error as Error).message}</p>}
      {!isLoading && !error && rows.length === 0 && <p className="text-sm text-muted-foreground">No company pages yet.</p>}

      {rows.map((r) => {
        const state = companyPageState(r);
        const note = notes[r.owner_id] ?? "";
        return (
          <Card key={r.owner_id}>
            <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{r.name}</p>
                  <Badge variant="outline" className="text-[10px]">{state.label}</Badge>
                </div>
                {r.tagline && <p className="text-xs text-muted-foreground">{r.tagline}</p>}
                <p className="text-xs text-muted-foreground">
                  /company/{r.slug} · {r.live_listings} live listing{r.live_listings === 1 ? "" : "s"} · from{" "}
                  {r.owner_member_id ? (
                    <Link to={`/member/${r.owner_member_id}`} className="hover:underline">
                      {r.owner_name ?? "member"}
                    </Link>
                  ) : (
                    r.owner_name ?? "unknown member"
                  )}{" "}
                  · updated {formatDay(r.updated_at)}
                </p>
                {r.admin_hidden && r.admin_note && <p className="text-xs text-muted-foreground">Your note: {r.admin_note}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button asChild size="sm" variant="outline">
                  <Link to={companyPagePath(r.slug)}>
                    <ExternalLink className="mr-1 h-4 w-4" /> Open
                  </Link>
                </Button>
                {r.admin_hidden ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={setHidden.isPending}
                    onClick={() => setHidden.mutate({ owner: r.owner_id, hidden: false, note: "" })}
                  >
                    <Eye className="mr-1 h-4 w-4" /> Allow again
                  </Button>
                ) : (
                  <>
                    <Input
                      value={note}
                      maxLength={1000}
                      onChange={(e) => setNotes((n) => ({ ...n, [r.owner_id]: e.target.value }))}
                      placeholder="Why (the company sees this)"
                      className="h-9 w-56"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={setHidden.isPending}
                      onClick={() => setHidden.mutate({ owner: r.owner_id, hidden: true, note })}
                    >
                      <EyeOff className="mr-1 h-4 w-4" /> Hide page
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default AdminCompanyPagesSection;
