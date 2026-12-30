import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, EyeOff, Loader2, MessageSquareWarning } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { getProfileCategoryLabel } from "@/lib/profileCategories";
import { formatDay } from "@/lib/formatDay";
import { categoryLabel, dietaryLabel, formatListingPrice, statusInfo } from "@/lib/companyListings";
import AdminCompanyPagesSection from "@/components/admin/AdminCompanyPagesSection";

interface AdminListing {
  id: string;
  name: string;
  category: string;
  country: string;
  city: string;
  description: string;
  email: string | null;
  email2: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  image: string | null;
  tier: string;
  status: string;
  review_note: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  created_at: string;
  owner_member_id: string | null;
  owner_name: string | null;
  owner_category: string | null;
  owner_email: string | null;
  price_from: number | string | null;
  price_currency: string | null;
  price_unit: string | null;
  max_guests: number | null;
  min_nights: number | null;
  duration_label: string | null;
  inclusions: string[] | null;
  cancellation_policy: string | null;
  photos: string[] | null;
  offer_text: string | null;
  offer_ends: string | null;
  cuisine: string | null;
  dietary: string[] | null;
}

type Filter = "pending" | "changes_requested" | "published" | "archived";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "pending", label: "Waiting for review" },
  { id: "changes_requested", label: "Needs changes" },
  { id: "published", label: "Live" },
  { id: "archived", label: "Hidden" },
];

/** Admin: approve, send back or hide company listings before they show in the directory. */
const AdminListingsSection = () => {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("pending");
  const [tiers, setTiers] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["admin-company-listings"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_list_company_listings");
      if (error) throw error;
      return (data ?? []) as AdminListing[];
    },
  });

  const review = useMutation({
    mutationFn: async (v: { id: string; decision: "publish" | "changes" | "hide"; tier?: string; note?: string }) => {
      const { error } = await (supabase.rpc as any)("admin_review_listing", {
        _listing: v.id,
        _decision: v.decision,
        _tier: v.tier ?? null,
        _note: v.note ?? "",
      });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["admin-company-listings"] });
      qc.invalidateQueries({ queryKey: ["admin-pending-listings"] });
      toast({ title: v.decision === "publish" ? "Listing is live" : v.decision === "changes" ? "Sent back to the company" : "Listing hidden" });
    },
    onError: (e: any) => toast({ title: "Could not save", description: e?.message, variant: "destructive" }),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground font-body">Loading…</p>;
  if (error) return <p className="text-sm text-destructive font-body">Could not load listings: {(error as Error).message}</p>;

  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, rows.filter((r) => r.status === f.id).length]));
  const shown = rows.filter((r) => r.status === filter);

  return (
    <div className="space-y-4 font-body">
      <p className="text-sm text-muted-foreground">
        Members of every portal add listings from their dashboard. Nothing shows in the community tourism directory or on the
        food tourism pages until you approve it here, and any edit comes back here too. Check that the project is real and the photo is theirs to use.
      </p>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.id} size="sm" variant={filter === f.id ? "default" : "outline"} onClick={() => setFilter(f.id)}>
            {f.label} ({counts[f.id] ?? 0})
          </Button>
        ))}
      </div>

      {shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing here.</p>}

      {shown.map((r) => {
        const tier = tiers[r.id] ?? r.tier;
        const note = notes[r.id] ?? (r.status === "changes_requested" ? r.review_note : "");
        return (
          <Card key={r.id}>
            <CardContent className="grid gap-4 p-4 md:grid-cols-[200px_1fr]">
              {r.image ? (
                <a href={r.image} target="_blank" rel="noopener noreferrer">
                  <img src={r.image} alt="" className="aspect-[4/3] w-full rounded-md object-cover" loading="lazy" />
                </a>
              ) : (
                <div className="grid aspect-[4/3] w-full place-items-center rounded-md bg-muted text-xs text-muted-foreground">No photo</div>
              )}
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-foreground">{r.name}</p>
                  <Badge variant="outline" className="text-[10px]">{categoryLabel(r.category)}</Badge>
                  <Badge variant="outline" className="text-[10px]">{statusInfo(r.status).label}</Badge>
                  {r.tier !== "free" && <Badge className="text-[10px] capitalize">{r.tier}</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">
                  {r.city ? `${r.city}, ` : ""}
                  {r.country}
                  {r.address ? ` · ${r.address}` : ""}
                </p>
                <p className="whitespace-pre-line text-sm text-foreground/90">{r.description}</p>
                {(r.price_from != null || r.max_guests || r.min_nights || r.duration_label) && (
                  <p className="text-xs text-foreground">
                    {[
                      r.price_from != null ? formatListingPrice(Number(r.price_from), r.price_currency, r.price_unit) : "",
                      r.max_guests ? `up to ${r.max_guests} guests` : "",
                      r.min_nights ? `at least ${r.min_nights} nights` : "",
                      r.duration_label ?? "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {(r.cuisine || (r.dietary ?? []).length > 0) && (
                  <p className="text-xs text-muted-foreground">
                    Food: {[r.cuisine, ...(r.dietary ?? []).map(dietaryLabel)].filter(Boolean).join(", ")}
                  </p>
                )}
                {(r.inclusions ?? []).length > 0 && (
                  <p className="text-xs text-muted-foreground">Included: {(r.inclusions ?? []).join(", ")}</p>
                )}
                {r.cancellation_policy && (
                  <p className="whitespace-pre-line text-xs text-muted-foreground">Cancellation: {r.cancellation_policy}</p>
                )}
                {r.offer_text && (
                  <p className="text-xs text-muted-foreground">
                    Offer: {r.offer_text}
                    {r.offer_ends ? ` (until ${r.offer_ends})` : ""}
                  </p>
                )}
                {(r.photos ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {(r.photos ?? []).map((src) => (
                      <a key={src} href={src} target="_blank" rel="noopener noreferrer">
                        <img src={src} alt="" className="h-14 w-20 rounded object-cover" loading="lazy" />
                      </a>
                    ))}
                  </div>
                )}
                <p className="text-xs text-muted-foreground break-words">
                  {[r.email, r.email2, r.phone, r.website].filter(Boolean).join(" · ") || "No contact details"}
                </p>
                <p className="text-xs text-muted-foreground">
                  From {r.owner_name ?? "unknown member"}
                  {r.owner_category ? ` (${getProfileCategoryLabel(r.owner_category)})` : ""}
                  {r.owner_email ? ` · ${r.owner_email}` : ""}
                  {r.submitted_at ? ` · sent ${formatDay(r.submitted_at)}` : ""}
                  {r.reviewed_at ? ` · last reviewed ${formatDay(r.reviewed_at)}` : ""}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <select
                    aria-label="Directory tier"
                    value={tier}
                    onChange={(e) => setTiers((t) => ({ ...t, [r.id]: e.target.value }))}
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                  >
                    <option value="free">Community (free)</option>
                    <option value="featured">Featured</option>
                    <option value="premium">Top pick</option>
                  </select>
                  <Button
                    size="sm"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ id: r.id, decision: "publish", tier })}
                  >
                    {review.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Check className="mr-1 h-4 w-4" />}
                    {r.status === "published" ? "Save tier" : "Approve"}
                  </Button>
                  {r.status !== "archived" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={review.isPending}
                      onClick={() => review.mutate({ id: r.id, decision: "hide", note })}
                    >
                      <EyeOff className="mr-1 h-4 w-4" /> Hide
                    </Button>
                  )}
                </div>
                {r.status !== "archived" && (
                  <div className="space-y-2 pt-1">
                    <Textarea
                      rows={2}
                      value={note}
                      maxLength={1000}
                      onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))}
                      placeholder="What should the company change? They see this on their listing."
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={review.isPending || note.trim().length < 5}
                      onClick={() => review.mutate({ id: r.id, decision: "changes", note })}
                    >
                      <MessageSquareWarning className="mr-1 h-4 w-4" /> Ask for changes
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <div className="border-t border-border pt-6">
        <AdminCompanyPagesSection />
      </div>
    </div>
  );
};

export default AdminListingsSection;
