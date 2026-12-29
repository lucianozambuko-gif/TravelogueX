import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, CalendarX2, ExternalLink, Eye, EyeOff, ImagePlus, Loader2, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ListingDetailsFields from "@/components/dashboard/ListingDetailsFields";
import { saveListingDetails, validateDetails, type ListingDetails } from "@/lib/listingDetails";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { COUNTRIES_LIST } from "@/lib/countries";
import { getCitiesForCountry } from "@/lib/cities";
import { formatDay } from "@/lib/formatDay";
import { resizePhoto } from "@/lib/resizePhoto";
import CompanyPageCard from "@/components/dashboard/CompanyPageCard";
import CompanyEnquiriesCard from "@/components/dashboard/CompanyEnquiriesCard";
import BlockedDatesDialog from "@/components/dashboard/BlockedDatesDialog";
import {
  DIETARY_OPTIONS,
  EMPTY_DRAFT,
  FOOD_CATEGORIES,
  LISTING_CATEGORIES,
  LISTING_GROUP_LABELS,
  type ListingGroup,
  LISTING_CURRENCIES,
  MAX_CANCELLATION,
  MAX_CUISINE,
  MAX_DESCRIPTION,
  MAX_EXTRA_PHOTOS,
  MAX_OFFER_TEXT,
  PRICE_UNITS,
  defaultPriceUnit,
  formatListingPrice,
  isFoodCategory,
  isStayCategory,
  isoToday,
  listingPath,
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
  accepts_enquiries: boolean | null;
  cuisine?: string | null;
  dietary?: string[] | null;
};

const toneClass: Record<string, string> = {
  live: "bg-[#10B981] text-white",
  wait: "bg-accent text-accent-foreground",
  fix: "bg-destructive text-destructive-foreground",
  off: "bg-muted text-muted-foreground",
};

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
  priceFrom: r.price_from == null ? "" : String(Number(r.price_from)),
  priceCurrency: r.price_currency || "ZAR",
  priceUnit: r.price_unit ?? defaultPriceUnit(r.category),
  maxGuests: r.max_guests == null ? "" : String(r.max_guests),
  minNights: r.min_nights == null ? "" : String(r.min_nights),
  durationLabel: r.duration_label ?? "",
  inclusions: (r.inclusions ?? []).join("\n"),
  cancellationPolicy: r.cancellation_policy ?? "",
  photos: r.photos ?? [],
  offerText: r.offer_text ?? "",
  offerEnds: r.offer_ends ?? "",
  acceptsEnquiries: r.accepts_enquiries !== false,
  cuisine: r.cuisine ?? "",
  dietary: r.dietary ?? [],
  // Read with "*", so details are here once migration 20261229110000 has run.
  details: ((r as ListingRow & { details?: ListingDetails | null }).details ?? {}) as ListingDetails,
});

/** Any member: add, edit and hide their community tourism listings. Admins approve each one. */
const CompanyListingsTab = () => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<{ id: string | null; draft: ListingDraft } | null>(null);
  const [datesFor, setDatesFor] = useState<ListingRow | null>(null);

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
          <p className="mt-2 font-semibold text-foreground">Finish your profile to add listings</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Every member can list stays, tours and offers here for free, once their member profile is set up. If you think
            this is a mistake, ask our team.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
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
          Your stays, tours and community projects in the{" "}
          <Link to="/community-tourism" className="font-semibold text-accent hover:underline">
            community tourism directory
          </Link>
          , and your restaurants and food experiences under{" "}
          <Link to="/food-tourism" className="font-semibold text-accent hover:underline">
            Food tourism
          </Link>
          . Our team checks every new listing and every edit before travellers see it.
        </p>
        {canList && (
          <Button
            className="bg-accent text-accent-foreground hover:bg-gold-dark"
            disabled={atLimit}
            onClick={() => setEditing({ id: null, draft: { ...EMPTY_DRAFT, priceUnit: defaultPriceUnit(EMPTY_DRAFT.category) } })}
          >
            <Plus className="mr-1 h-4 w-4" /> Add a listing
          </Button>
        )}
      </div>
      <CompanyEnquiriesCard />
      <CompanyPageCard
        userId={user.id}
        canCreate={!!canList}
        liveListings={listings.filter((l) => l.status === "published").length}
      />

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
              Add your homestay, tour, restaurant, food experience or community project so travellers can find and contact you.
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
                {l.price_from != null && (
                  <p className="text-sm font-medium text-foreground">
                    {formatListingPrice(Number(l.price_from), l.price_currency, l.price_unit)}
                  </p>
                )}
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
                  <Button size="sm" variant="outline" onClick={() => setDatesFor(l)}>
                    <CalendarX2 className="mr-1 h-4 w-4" /> Dates you're full
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <Link to={listingPath(l.id)}>
                      <ExternalLink className="mr-1 h-4 w-4" /> {l.status === "published" ? "View" : "Preview"}
                    </Link>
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

      {datesFor && (
        <BlockedDatesDialog
          listingId={datesFor.id}
          listingName={datesFor.name}
          stay={isStayCategory(datesFor.category)}
          onClose={() => setDatesFor(null)}
        />
      )}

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
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof ListingDraft) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const cities = d.country ? getCitiesForCountry(d.country) : [];

  const extraRef = useRef<HTMLInputElement>(null);
  const stay = isStayCategory(d.category);
  const food = isFoodCategory(d.category);

  const uploadPhoto = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please pick a photo", variant: "destructive" });
      return null;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast({ title: "That photo is over 15 MB", description: "Please pick a smaller one.", variant: "destructive" });
      return null;
    }
    const blob = await resizePhoto(file);
    const path = `${userId}/listings/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error } = await supabase.storage.from("trip-gallery").upload(path, blob, { contentType: "image/jpeg" });
    if (error) throw error;
    return supabase.storage.from("trip-gallery").getPublicUrl(path).data.publicUrl;
  };

  const onExtraPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = MAX_EXTRA_PHOTOS - d.photos.length;
    if (room <= 0) {
      toast({ title: `You can add up to ${MAX_EXTRA_PHOTOS} extra photos`, variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const added: string[] = [];
      for (const f of Array.from(files).slice(0, room)) {
        const url = await uploadPhoto(f);
        if (url) added.push(url);
      }
      setD((x) => ({ ...x, photos: [...x.photos, ...added].slice(0, MAX_EXTRA_PHOTOS) }));
      if (files.length > room) {
        toast({ title: `Only ${room} more photo${room === 1 ? "" : "s"} fit`, description: `Listings take up to ${MAX_EXTRA_PHOTOS} extra photos.` });
      }
    } catch (e: any) {
      toast({ title: "Photo upload failed", description: e?.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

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
    const dErrs = validateDetails(d.category, d.details);
    setDetailErrors(dErrs);
    if (Object.keys(errs).length > 0 || Object.keys(dErrs).length > 0) return;
    setSaving(true);
    const row = toListingRow(d);
    const { data: saved, error } = listingId
      ? await (supabase.from("cbt_listings") as any).update(row).eq("id", listingId).select("id").maybeSingle()
      : await (supabase.from("cbt_listings") as any).insert({ ...row, owner_id: userId }).select("id").single();
    if (error) {
      setSaving(false);
      toast({ title: "Could not save your listing", description: listingErrorMessage(error.message), variant: "destructive" });
      return;
    }
    // The extra details are saved on their own, so the listing still saves before their migration has run.
    const savedId: string | undefined = listingId ?? saved?.id;
    const detailsSave = savedId ? await saveListingDetails(savedId, d.category, d.details) : { error: null };
    setSaving(false);
    if (detailsSave.error) {
      toast({ title: "Your listing was saved, but not its extra details", description: listingErrorMessage(detailsSave.error), variant: "destructive" });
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
            {wasLive &&
              " While we check changes to text or photos, the listing is taken out of the directory. Price, guests, the offer end date and taking enquiries change straight away."}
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
              onChange={(e) => {
                const c = e.target.value;
                setD((x) => ({ ...x, category: c, priceUnit: x.priceFrom.trim() ? x.priceUnit : defaultPriceUnit(c) }));
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {(Object.keys(LISTING_GROUP_LABELS) as ListingGroup[]).map((g) => (
                <optgroup key={g} label={LISTING_GROUP_LABELS[g]}>
                  {LISTING_CATEGORIES.filter((c) => c.group === g).map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Food and drink">
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </optgroup>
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
          <ListingDetailsFields
            category={d.category}
            value={d.details}
            onChange={(details) => setD((x) => ({ ...x, details }))}
            errors={detailErrors}
          />
          {food && (
            <>
              <div className="sm:col-span-2">
                <Label htmlFor="cl-cuisine">Cuisine or speciality (optional)</Label>
                <Input
                  id="cl-cuisine"
                  value={d.cuisine}
                  maxLength={MAX_CUISINE}
                  placeholder="Cape Malay, street food, wine tasting"
                  onChange={(e) => set("cuisine")(e.target.value)}
                />
                {err("cuisine")}
              </div>
              <fieldset className="sm:col-span-2">
                <legend className="text-sm font-medium">Diets you cater for (optional)</legend>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {DIETARY_OPTIONS.map((o) => (
                    <label key={o.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={d.dietary.includes(o.id)}
                        onChange={(e) =>
                          setD((x) => ({
                            ...x,
                            dietary: e.target.checked ? [...x.dietary, o.id] : x.dietary.filter((id) => id !== o.id),
                          }))
                        }
                      />
                      {o.label}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">Only tick what you can serve every day.</p>
              </fieldset>
            </>
          )}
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
          <div className="sm:col-span-2 border-t border-border pt-4">
            <p className="font-semibold text-foreground">Price and details</p>
            <p className="text-xs text-muted-foreground">Leave the price empty if travellers should ask you for one.</p>
          </div>
          <div>
            <Label htmlFor="cl-price">Price from</Label>
            <div className="flex gap-2">
              <select
                aria-label="Currency"
                value={d.priceCurrency}
                onChange={(e) => set("priceCurrency")(e.target.value)}
                className="h-10 w-24 rounded-md border border-input bg-background px-2 text-sm"
              >
                {LISTING_CURRENCIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <Input
                id="cl-price"
                inputMode="decimal"
                value={d.priceFrom}
                maxLength={12}
                placeholder="650"
                onChange={(e) => set("priceFrom")(e.target.value)}
              />
            </div>
            {err("priceFrom")}
            {err("priceCurrency")}
          </div>
          <div>
            <Label htmlFor="cl-unit">The price is</Label>
            <select
              id="cl-unit"
              value={d.priceUnit}
              onChange={(e) => set("priceUnit")(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Pick one</option>
              {PRICE_UNITS.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </select>
            {err("priceUnit")}
          </div>
          <div>
            <Label htmlFor="cl-guests">Most guests at once (optional)</Label>
            <Input id="cl-guests" inputMode="numeric" value={d.maxGuests} maxLength={3} onChange={(e) => set("maxGuests")(e.target.value)} />
            {err("maxGuests")}
          </div>
          {stay ? (
            <div>
              <Label htmlFor="cl-nights">Fewest nights (optional)</Label>
              <Input id="cl-nights" inputMode="numeric" value={d.minNights} maxLength={2} onChange={(e) => set("minNights")(e.target.value)} />
              {err("minNights")}
            </div>
          ) : (
            <div>
              <Label htmlFor="cl-duration">How long it takes (optional)</Label>
              <Input
                id="cl-duration"
                value={d.durationLabel}
                maxLength={60}
                placeholder="3 hours"
                onChange={(e) => set("durationLabel")(e.target.value)}
              />
              {err("durationLabel")}
            </div>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="cl-inc">What's included (optional, one per line)</Label>
            <Textarea
              id="cl-inc"
              rows={3}
              value={d.inclusions}
              onChange={(e) => set("inclusions")(e.target.value)}
              placeholder={stay ? "Breakfast\nWi-Fi\nAirport pick-up" : food ? "Welcome drink\nTastings\nRecipe card" : "Local guide\nLunch\nEntry fees"}
            />
            {err("inclusions")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cl-cancel">Cancellation policy (optional)</Label>
            <Textarea
              id="cl-cancel"
              rows={2}
              maxLength={MAX_CANCELLATION}
              value={d.cancellationPolicy}
              onChange={(e) => set("cancellationPolicy")(e.target.value)}
              placeholder="Free cancellation up to 7 days before arrival."
            />
            {err("cancellationPolicy")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cl-offer">Special offer (optional)</Label>
            <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
              <Input
                id="cl-offer"
                value={d.offerText}
                maxLength={MAX_OFFER_TEXT}
                placeholder="10% off stays of 5 nights or more"
                onChange={(e) => set("offerText")(e.target.value)}
              />
              <Input
                type="date"
                aria-label="Offer ends"
                min={isoToday()}
                value={d.offerEnds}
                onChange={(e) => set("offerEnds")(e.target.value)}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">The date is the last day of the offer. Leave it empty if it doesn't end.</p>
            {err("offerText")}
            {err("offerEnds")}
          </div>
          <label className="sm:col-span-2 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={d.acceptsEnquiries}
              onChange={(e) => setD((x) => ({ ...x, acceptsEnquiries: e.target.checked }))}
            />
            <span>
              Take enquiries through TravelogueX
              <span className="block text-xs text-muted-foreground">
                Travellers send their dates from your listing. You see them here and reply in Messages.
              </span>
            </span>
          </label>

          <div className="sm:col-span-2 border-t border-border pt-4">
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
          <div className="sm:col-span-2">
            <Label>More photos (up to {MAX_EXTRA_PHOTOS})</Label>
            <div className="mt-1 flex flex-wrap gap-2">
              {d.photos.map((src, i) => (
                <div key={src + i} className="relative">
                  <img src={src} alt="" className="h-20 w-28 rounded-md object-cover" />
                  <button
                    type="button"
                    aria-label={`Remove photo ${i + 1}`}
                    onClick={() => setD((x) => ({ ...x, photos: x.photos.filter((_, j) => j !== i) }))}
                    className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-background/90 text-foreground shadow"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {d.photos.length < MAX_EXTRA_PHOTOS && (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => extraRef.current?.click()}
                  className="grid h-20 w-28 place-items-center rounded-md border border-dashed border-border text-muted-foreground hover:text-foreground"
                  aria-label="Add photos"
                >
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
                </button>
              )}
            </div>
            <input
              ref={extraRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                onExtraPhotos(e.target.files);
                e.target.value = "";
              }}
            />
            {err("photos")}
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
