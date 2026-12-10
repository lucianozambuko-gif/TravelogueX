import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Loader2, Megaphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getProfileCategoryLabel } from "@/lib/profileCategories";

interface BusinessRow {
  member_id: string;
  full_name: string;
  profile_category: string;
  contact_email: string | null;
  expires_at: string;
  verified_at: string | null;
  social_featured_at: string | null;
  notes: string;
}

/** Admin: paid Business plan members and the marketing the team owes each of them. */
const AdminBusinessSection = () => {
  const qc = useQueryClient();
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["admin-business"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_list_business_members");
      if (error) throw error;
      return (data ?? []) as BusinessRow[];
    },
  });
  const save = useMutation({
    mutationFn: async (v: { member: string; verified: boolean; social: boolean; notes: string }) => {
      const { error } = await (supabase.rpc as any)("admin_update_business_profile", {
        _member: v.member,
        _verified: v.verified,
        _social_featured: v.social,
        _notes: v.notes,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-business"] });
      qc.invalidateQueries({ queryKey: ["business-members"] });
      toast({ title: "Saved" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e?.message, variant: "destructive" }),
  });
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (isLoading) return <p className="text-sm text-muted-foreground font-body">Loading…</p>;

  return (
    <div className="space-y-4 font-body">
      <p className="text-sm text-muted-foreground">
        Members on the paid Business plan. Verify each company (turns on the "Verified business" badge), feature them on
        social media and tick it off here. They're already shown first on the homepage.
      </p>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">No Business members yet.</p>}
      {rows.map((r) => {
        const note = notes[r.member_id] ?? r.notes;
        const todo = [!r.verified_at && "verify", !r.social_featured_at && "social post"].filter(Boolean);
        return (
          <Card key={r.member_id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-foreground">{r.full_name}</p>
                <Badge variant="outline" className="text-[10px]">{getProfileCategoryLabel(r.profile_category)}</Badge>
                {todo.length > 0 ? (
                  <Badge className="text-[10px] bg-accent text-accent-foreground">To do: {todo.join(", ")}</Badge>
                ) : (
                  <Badge className="text-[10px] bg-[#10B981] text-white">All done</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {r.contact_email ?? "No email"} · plan until {new Date(r.expires_at).toLocaleDateString()}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={r.verified_at ? "default" : "outline"}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ member: r.member_id, verified: !r.verified_at, social: !!r.social_featured_at, notes: note })}
                >
                  <BadgeCheck className="mr-1 h-4 w-4" />
                  {r.verified_at ? `Verified ${new Date(r.verified_at).toLocaleDateString()}` : "Mark verified"}
                </Button>
                <Button
                  size="sm"
                  variant={r.social_featured_at ? "default" : "outline"}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ member: r.member_id, verified: !!r.verified_at, social: !r.social_featured_at, notes: note })}
                >
                  <Megaphone className="mr-1 h-4 w-4" />
                  {r.social_featured_at ? `Social post ${new Date(r.social_featured_at).toLocaleDateString()}` : "Mark social post done"}
                </Button>
              </div>
              <Textarea
                rows={2}
                value={note}
                onChange={(e) => setNotes((n) => ({ ...n, [r.member_id]: e.target.value }))}
                placeholder="Notes for the team (marketing plan, contact person…)"
              />
              <Button
                size="sm"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => save.mutate({ member: r.member_id, verified: !!r.verified_at, social: !!r.social_featured_at, notes: note })}
              >
                {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save notes
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default AdminBusinessSection;
