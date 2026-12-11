import { useState, useEffect } from "react";
import { FileText, Plus, Trash2, Star, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { formatDay } from "@/lib/formatDay";

interface Review {
  id: string;
  trip_id: string;
  title: string;
  content: string;
  rating: number;
  created_at: string;
}

const TripReviewsTab = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tripId, setTripId] = useState("");
  const [rating, setRating] = useState(5);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("trip_reviews")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setReviews((data as any[]) ?? []);
      setLoading(false);
    };
    fetch();
  }, [user]);

  const resetForm = () => {
    setTitle("");
    setContent("");
    setTripId("");
    setRating(5);
    setEditingId(null);
  };

  const handleSubmit = async () => {
    if (!user || !title.trim() || !content.trim()) {
      toast({ title: "Please fill in title and content", variant: "destructive" });
      return;
    }

    if (editingId) {
      const { error } = await (supabase.from("trip_reviews") as any)
        .update({ title: title.trim(), content: content.trim(), rating, trip_id: tripId || "general", updated_at: new Date().toISOString() })
        .eq("id", editingId);
      if (error) { toast({ title: "Update failed", description: error.message, variant: "destructive" }); return; }
      setReviews((prev) => prev.map((r) => r.id === editingId ? { ...r, title: title.trim(), content: content.trim(), rating, trip_id: tripId || "general" } : r));
      toast({ title: "Review updated" });
    } else {
      const { data, error } = await supabase.from("trip_reviews").insert({
        user_id: user.id,
        trip_id: tripId || "general",
        title: title.trim(),
        content: content.trim(),
        rating,
      }).select().single();
      if (error) { toast({ title: "Failed to save", description: error.message, variant: "destructive" }); return; }
      setReviews((prev) => [data as any, ...prev]);
      toast({ title: "Experience report saved" });
    }

    resetForm();
    setDialogOpen(false);
  };

  const handleEdit = (review: Review) => {
    setEditingId(review.id);
    setTitle(review.title);
    setContent(review.content);
    setTripId(review.trip_id);
    setRating(review.rating);
    setDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    await (supabase.from("trip_reviews") as any).delete().eq("id", id);
    setReviews((prev) => prev.filter((r) => r.id !== id));
    toast({ title: "Review deleted" });
  };

  if (loading) {
    return <p className="text-sm text-muted-foreground font-body py-8 text-center">Loading…</p>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <p className="text-xs text-muted-foreground font-body">Share your travel experiences and lessons learned.</p>
        <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) resetForm(); }}>
          <DialogTrigger asChild>
            <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
              <Plus className="h-3 w-3" /> New Report
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="font-display">{editingId ? "Edit" : "New"} Experience Report</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label className="text-xs font-medium">Title *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. My 10-day Japan experience" className="mt-1 font-body" />
              </div>
              <div>
                <Label className="text-xs font-medium">Trip Reference (optional)</Label>
                <Input value={tripId} onChange={(e) => setTripId(e.target.value)} placeholder="Trip ID or name" className="mt-1 font-body" />
              </div>
              <div>
                <Label className="text-xs font-medium">Rating</Label>
                <div className="flex items-center gap-1 mt-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} type="button" onClick={() => setRating(s)}>
                      <Star className={`h-5 w-5 ${s <= rating ? "text-accent fill-accent" : "text-muted-foreground"}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label className="text-xs font-medium">Your Experience *</Label>
                <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Describe your trip experience, highlights, challenges, tips…" className="mt-1 font-body" rows={6} />
              </div>
              <Button onClick={handleSubmit} className="w-full bg-accent text-accent-foreground hover:bg-gold-dark font-body">
                {editingId ? "Update Report" : "Save Report"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {reviews.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-lg">
          <FileText className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground font-body">No experience reports yet.</p>
          <p className="text-xs text-muted-foreground font-body mt-1">Write about your completed trips to share your insights.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((review) => (
            <div key={review.id} className="bg-card border border-border rounded-lg p-5 group">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-foreground">{review.title}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex items-center">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className={`h-3 w-3 ${s <= review.rating ? "text-accent fill-accent" : "text-muted-foreground"}`} />
                      ))}
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {formatDay(review.created_at)}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => handleEdit(review)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(review.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground font-body leading-relaxed whitespace-pre-line">{review.content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TripReviewsTab;
