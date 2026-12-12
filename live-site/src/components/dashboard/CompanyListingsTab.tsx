import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Eye, EyeOff, ImagePlus, Loader2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { COUNTRIES_LIST } from "@/lib/countries";
import { getCitiesForCountry } from "@/lib/cities";
import { formatDay } from "@/lib/formatDay";
import {
  EMPTY_DRAFT,
  LISTING_CATEGORIES,
  MAX_DESCRIPTION,
  MAX_OPEN_LISTINGS,
  categoryLabel,
  listingErrorMessage,
  statusInfo,
  toListingRow,
  validateListing,
  type ListingDraft,
} from "@/lib/companyListings";

type ListingRow = {
  id: string;
  name: string;
  category: string;
  country: string;
  city: string;
  description: string;
  address: string | null;
  email: string | null;
  email2: string | null;
  phone: string | null;
  website: string | null;
  image: string | null;
  tier: string;
  status: string;
  review_note: string;
  submitted_at: string | null;
  updated_at: string;
};

const toneClass: Record<string, string> = {
  live: "bg-[#10B981] text-white",
  wait: "bg-accent text-accent-foreground",
  fix: "bg-destructive text-destructive-foreground",
  off: "bg-muted text-muted-foreground",
};

/** Resize a photo in the browser so uploads stay small (longest side 1600px, JPEG). */
async function resizePhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That file isn't a photo we can read."));
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not prepare the photo."))), "image/jpeg", 0.82),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

const rowToDraft = (r: ListingRow): ListingDraft => ({
  name: r.name,
  category: r.category,
  country: r.country,
  city: r.city ?? "",
  description: r.description ?? "",
  address: r.address ?? "",
  email: r.email ?? "",
  email2: r.email2 ?? "",
  phone: r.phone ?? "",
  website: r.website ?? "",
  image: r.image ?? "",
});

/** Tourism companies: add, edit and hide their community tourism listings. Admins approve each one. */
const CompanyListingsTab = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<{ id: string | null; draft: ListingDraft } | null>(null);

  const { data: canList, isLoading: accessLoading } = useQuery({
    queryKey: ["company-listing-access", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("my_company_listing_access");
      if (error) throw error;
      return !!data;
    },
  });

  const { data: listings = [], isLoading } = useQuery({
    queryKey: ["my-company-listings", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase.from("cbt_listings") as any)
        .select("*")
        .eq("owner_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as ListingRow[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["my-company-listings"] });
  };

  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: "archived" | "pending" }) => {
      const { error } = await (supabase.from("cbt_listings") as any).update({ status: v.status }).eq("id", v.id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      refresh();
      toast({
        title: v.status === "archived" ? "Listing hidden" : "Sent for review",
        description: v.status === "archived" ? "It no longer shows in the directory." : "We'll show it again once our team has checked it.",
      });
    },
    onError: (e: any) => toast({ title: "Could not change it", description: listingErrorMessage(e?.message), variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.from("cbt_listings") as any).delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast({ title: "Listing deleted" });
    },
    onError: (e: any) => toast({ title: "Could not delete it", description: listingErrorMessage(e?.message), variant: "destructive" }),
  });

  if (!user || accessLoading || isLoading) {
    return <p className="text-sm text-muted-foreground font-body">Loading…</p>;
  }

  const open = listings.filter((l) => l.status !== "archived").length;
  const atLimit = open >= MAX_OPEN_LISTINGS;

  if (!canList && listings.length === 0) {
    return (
      <Card className="font-body">
        <CardContent className="p-6">
          <Building2 className="h-6 w-6 text-accent" />
          <p className="mt-2 font-semibold text-foreground">Listings are for tourism companies</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Tour operators, community projects, guesthouses and local hosts list here. You can add listings with a Tourism
            Company account or the Business plan. If your account type is wrong, ask our team to change it.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/subscription?plan=business">
              <Button className="bg-accent text-accent-foreground hover:bg-gold-dark">See the Business plan</Button>
            </Link>
            <Link to="/dashboard?section=support">
              <Button variant="outline">Contact support</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 font-body">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Your projects in the{" "}
          <Link to="/community-tourism" className="font-semibold text-accent hover:underline">
            community tourism directory
          </Link>
          . Our team checks every new listing and every edit before travellers see it.
        </p>
        {canList && (
          <Button
            className="bg-accent text-accent-foreground hover:bg-gold-dark"
            disabled={atLimit}
            onClick={() => setEditing({ id: null, draft: { ...EMPTY_DRAFT } })}
          >
            <Plus className="mr-1 h-4 w-4" /> Add a listing
          </Button>
        )}
      </div>
      {atLimit && (
        <p className="text-xs text-muted-foreground">
          You have {MAX_OPEN_LISTINGS} listings. Hide or delete one to add another.
        </p>
      )}

      {listings.length === 0 && (
        <Card>
          <CardContent className="p-6 text-center">
            <MapPin className="mx-auto h-6 w-6 text-accent" />
            <p className="mt-2 font-semibold text-foreground">No listings yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Add your homestay, tour, lodge or community project so travellers can find and contact you.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {listings.map((l) => {
          const info = statusInfo(l.status);
          return (
            <Card key={l.id} className="overflow-hidden">
              {l.image && <img src={l.image} alt="" className="aspect-[16/9] w-full object-cover" loading="lazy" />}
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={`text-[10px] ${toneClass[info.tone]}`}>{info.label}</Badge>
                  <Badge variant="outline" className="text-[10px]">{categoryLabel(l.category)}</Badge>
                  {l.tier !== "free" && (
                    <Badge variant="outline" className="text-[10px] capitalize">{l.tier}</Badge>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-foreground">{l.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {l.city ? `${l.city}, ` : ""}
                    {l.country}
                    {l.submitted_at ? ` · sent ${formatDay(l.submitted_at)}` : ""}
                  </p>
                </div>
                <p className="text-xs text-muted-foreground">{info.text}</p>
                {l.status === "changes_requested" && l.review_note && (
                  <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
                    <p className="text-xs font-semibold text-foreground">What to change</p>
                    <p className="mt-1 whitespace-pre-line text-muted-foreground">{l.review_note}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing({ id: l.id, draft: rowToDraft(l) })}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                  </Button>
                  {l.status === "archived" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={setStatus.isPending || atLimit}
                      onClick={() => setStatus.mutate({ id: l.id, status: "pending" })}
                    >
                      <Eye className="mr-1 h-4 w-4" /> Show again
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={setStatus.isPending}
                      onClick={() => setStatus.mutate({ id: l.id, status: "archived" })}
                    >
                      <EyeOff className="mr-1 h-4 w-4" /> Hide
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={remove.isPending}
                    onClick={() => {
                      if (window.confirm(`Delete "${l.name}"? This can't be undone.`)) remove.mutate(l.id);
                    }}
                  >
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {editing && (
        <ListingFormDialog
          userId={user.id}
          listingId={editing.id}
          initial={editing.draft}
          wasLive={listings.find((l) => l.id === editing.id)?.status === "published"}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </div>
  );
};

type FormProps = {
  userId: string;
  listingId: string | null;
  initial: ListingDraft;
  wasLive: boolean;
  onClose: () => void;
  onSaved: () => void;
};

function ListingFormDialog({ userId, listingId, initial, wasLive, onClose, onSaved }: FormProps) {
  const [d, setD] = useState<ListingDraft>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof ListingDraft, string>>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof ListingDraft) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const cities = d.country ? getCitiesForCountry(d.country) : [];

  const onPhoto = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please pick a photo", variant: "destructive" });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast({ title: "That photo is over 15 MB", description: "Please pick a smaller one.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const blob = await resizePhoto(file);
      const path = `${userId}/listings/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("trip-gallery").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from("trip-gallery").getPublicUrl(path);
      setD((x) => ({ ...x, image: data.publicUrl }));
    } catch (e: any) {
      toast({ title: "Photo upload failed", description: e?.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const errs = validateListing(d);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    const row = toListingRow(d);
    const { error } = listingId
      ? await (supabase.from("cbt_listings") as any).update(row).eq("id", listingId)
      : await (supabase.from("cbt_listings") as any).insert({ ...row, owner_id: userId });
    setSaving(false);
    if (error) {
      toast({ title: "Could not save your listing", description: listingErrorMessage(error.message), variant: "destructive" });
      return;
    }
    toast({
      title: listingId ? "Changes sent for review" : "Listing sent for review",
      description: "Our team checks it, usually within 2 working days. You'll see the status here.",
    });
    onSaved();
  };

  const err = (k: keyof ListingDraft) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl font-body">
        <DialogHeader>
          <DialogTitle>{listingId ? "Edit listing" : "Add a listing"}</DialogTitle>
          <DialogDescription>
            Everything here, including your contact details, shows on your public listing once our team approves it.
            {wasLive && " While we check your changes, the listing is taken out of the directory."}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="cl-name">Name of your project or business</Label>
            <Input id="cl-name" value={d.name} maxLength={120} onChange={(e) => set("name")(e.target.value)} />
            {err("name")}
          </div>
          <div>
            <Label htmlFor="cl-cat">Type</Label>
            <select
              id="cl-cat"
              value={d.category}
              onChange={(e) => set("category")(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {LISTING_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            {err("category")}
          </div>
          <div>
            <Label htmlFor="cl-country">Country</Label>
            <select
              id="cl-country"
              value={d.country}
              onChange={(e) => setD((x) => ({ ...x, country: e.target.value }))}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pick a country</option>
              {d.country && !(COUNTRIES_LIST as readonly string[]).includes(d.country) && (
                <option value={d.country}>{d.country}</option>
              )}
              {COUNTRIES_LIST.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            {err("country")}
          </div>
          <div>
            <Label htmlFor="cl-city">Town or area</Label>
            <Input
              id="cl-city"
              list="cl-city-options"
              value={d.city}
              maxLength={80}
              onChange={(e) => set("city")(e.target.value)}
            />
            <datalist id="cl-city-options">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {err("city")}
          </div>
          <div>
            <Label htmlFor="cl-address">Address or directions (optional)</Label>
            <Input id="cl-address" value={d.address} maxLength={300} onChange={(e) => set("address")(e.target.value)} />
            {err("address")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cl-desc">What travellers can do with you</Label>
            <Textarea
              id="cl-desc"
              rows={5}
              value={d.description}
              maxLength={MAX_DESCRIPTION}
              onChange={(e) => set("description")(e.target.value)}
              placeholder="What you offer, who runs it, and how the money helps your community."
            />
            <p className="mt-1 text-xs text-muted-foreground">{d.description.trim().length} characters, at least 60.</p>
            {err("description")}
          </div>
          <div>
            <Label htmlFor="cl-email">Booking email</Label>
            <Input id="cl-email" type="email" value={d.email} maxLength={200} onChange={(e) => set("email")(e.target.value)} />
            {err("email")}
          </div>
          <div>
            <Label htmlFor="cl-phone">Phone or WhatsApp</Label>
            <Input id="cl-phone" type="tel" value={d.phone} maxLength={40} onChange={(e) => set("phone")(e.target.value)} />
            {err("phone")}
          </div>
          <div>
            <Label htmlFor="cl-email2">Second email (optional)</Label>
            <Input id="cl-email2" type="email" value={d.email2} maxLength={200} onChange={(e) => set("email2")(e.target.value)} />
            {err("email2")}
          </div>
          <div>
            <Label htmlFor="cl-web">Website (optional)</Label>
            <Input id="cl-web" value={d.website} maxLength={300} onChange={(e) => set("website")(e.target.value)} />
            {err("website")}
          </div>
          <div className="sm:col-span-2">
            <Label>Main photo</Label>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              {d.image ? (
                <img src={d.image} alt="" className="h-20 w-32 rounded-md object-cover" />
              ) : (
                <div className="grid h-20 w-32 place-items-center rounded-md border border-dashed border-border text-muted-foreground">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  onPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                {d.image ? "Change photo" : "Upload a photo"}
              </Button>
              {d.image && (
                <Button type="button" variant="ghost" size="sm" onClick={() => set("image")("")}>
                  Remove
                </Button>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">Use a photo you took or have permission to use.</p>
          </div>
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button className="bg-accent text-accent-foreground hover:bg-gold-dark" onClick={save} disabled={saving || uploading}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Send for review
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default CompanyListingsTab;
