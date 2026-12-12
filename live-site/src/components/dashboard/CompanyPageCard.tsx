import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, ExternalLink, ImagePlus, Loader2, Pencil } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { useMyCompanyPage } from "@/hooks/useCompanyPages";
import { COUNTRIES_LIST } from "@/lib/countries";
import { getCitiesForCountry } from "@/lib/cities";
import { resizePhoto } from "@/lib/resizePhoto";
import {
  EMPTY_COMPANY_PAGE,
  MAX_ABOUT,
  MAX_TAGLINE,
  companyPageErrorMessage,
  companyPagePath,
  companyPageState,
  rowToCompanyDraft,
  slugify,
  toCompanyPageRow,
  validateCompanyPage,
  type CompanyPageDraft,
} from "@/lib/companyPages";

/**
 * The company's own public page: create it, edit it, switch it on or off.
 * Shown at the top of the My listings tab.
 */
const CompanyPageCard = ({ userId, liveListings, canCreate }: { userId: string; liveListings: number; canCreate: boolean }) => {
  const { data: page, isLoading } = useMyCompanyPage();
  const [editing, setEditing] = useState<CompanyPageDraft | null>(null);

  if (isLoading) return null;
  if (!page && !canCreate) return null;

  const state = page ? companyPageState({ ...page, live_listings: liveListings }) : null;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-muted text-accent">
          {page?.logo_url ? <img src={page.logo_url} alt="" className="h-full w-full object-cover" /> : <Building2 className="h-6 w-6" />}
        </div>
        <div className="min-w-0 flex-1">
          {page ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-foreground">{page.name}</p>
                <Badge className={`text-[10px] ${state!.live ? "bg-[#10B981] text-white" : "bg-muted text-muted-foreground"}`}>
                  {state!.label}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{state!.text}</p>
              {page.admin_hidden && page.admin_note && (
                <p className="mt-1 text-xs text-destructive">Our team's note: {page.admin_note}</p>
              )}
            </>
          ) : (
            <>
              <p className="font-semibold text-foreground">Your company page</p>
              <p className="mt-1 text-xs text-muted-foreground">
                One public page with your story, contact details and all your live listings. Directory cards link to it.
              </p>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {page && (
            <Button asChild size="sm" variant="outline">
              <Link to={companyPagePath(page.slug)}>
                <ExternalLink className="mr-1 h-4 w-4" /> {state!.live ? "View page" : "Preview"}
              </Link>
            </Button>
          )}
          <Button
            size="sm"
            className="bg-accent text-accent-foreground hover:bg-gold-dark"
            onClick={() => setEditing(page ? rowToCompanyDraft(page) : { ...EMPTY_COMPANY_PAGE })}
          >
            {page ? <Pencil className="mr-1 h-4 w-4" /> : <Building2 className="mr-1 h-4 w-4" />}
            {page ? "Edit page" : "Create your page"}
          </Button>
        </div>
      </CardContent>

      {editing && (
        <CompanyPageDialog
          userId={userId}
          isNew={!page}
          initial={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  );
};

function CompanyPageDialog({
  userId,
  isNew,
  initial,
  onClose,
}: {
  userId: string;
  isNew: boolean;
  initial: CompanyPageDraft;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [d, setD] = useState<CompanyPageDraft>(initial);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyPageDraft, string>>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof CompanyPageDraft) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const cities = d.country ? getCitiesForCountry(d.country) : [];
  const origin = typeof window !== "undefined" ? window.location.origin.replace(/^https?:\/\//, "") : "";

  const onName = (v: string) => setD((x) => ({ ...x, name: v, slug: slugTouched ? x.slug : slugify(v) }));

  const checkSlug = async () => {
    const slug = d.slug.trim().toLowerCase();
    if (!slug || validateCompanyPage(d).slug) return;
    const { data, error } = await (supabase.rpc as any)("company_page_slug_available", { _slug: slug });
    if (!error && data === false) {
      setErrors((e) => ({ ...e, slug: "Another company already uses that address. Please pick another." }));
    }
  };

  const onPhoto = async (kind: "logo" | "cover", file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please pick a photo", variant: "destructive" });
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      toast({ title: "That photo is over 15 MB", description: "Please pick a smaller one.", variant: "destructive" });
      return;
    }
    setUploading(kind);
    try {
      const blob = await resizePhoto(file, kind === "logo" ? 600 : 1800);
      const path = `${userId}/company/${kind}-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("trip-gallery").upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      const { data } = supabase.storage.from("trip-gallery").getPublicUrl(path);
      setD((x) => ({ ...x, [kind === "logo" ? "logoUrl" : "coverUrl"]: data.publicUrl }));
    } catch (e: any) {
      toast({ title: "Photo upload failed", description: e?.message, variant: "destructive" });
    } finally {
      setUploading(null);
    }
  };

  const save = async () => {
    const errs = validateCompanyPage(d);
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setSaving(true);
    const row = toCompanyPageRow(d);
    const { error } = isNew
      ? await (supabase.from("company_pages") as any).insert({ ...row, owner_id: userId })
      : await (supabase.from("company_pages") as any).update(row).eq("owner_id", userId);
    setSaving(false);
    if (error) {
      const msg = companyPageErrorMessage(error.message);
      if (/company_pages_slug_key/.test(error.message ?? "")) setErrors((e) => ({ ...e, slug: msg }));
      toast({ title: "Could not save your page", description: msg, variant: "destructive" });
      return;
    }
    qc.invalidateQueries({ queryKey: ["my-company-page"] });
    qc.invalidateQueries({ queryKey: ["company-page"] });
    qc.invalidateQueries({ queryKey: ["company-page-links"] });
    toast({ title: isNew ? "Company page created" : "Company page saved" });
    onClose();
  };

  const err = (k: keyof CompanyPageDraft) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;

  const photoField = (kind: "logo" | "cover", label: string, hint: string) => {
    const url = kind === "logo" ? d.logoUrl : d.coverUrl;
    const ref = kind === "logo" ? logoRef : coverRef;
    return (
      <div>
        <Label>{label}</Label>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          {url ? (
            <img src={url} alt="" className={`${kind === "logo" ? "h-16 w-16" : "h-16 w-28"} rounded-md object-cover`} />
          ) : (
            <div className={`${kind === "logo" ? "h-16 w-16" : "h-16 w-28"} grid place-items-center rounded-md border border-dashed border-border text-muted-foreground`}>
              <ImagePlus className="h-5 w-5" />
            </div>
          )}
          <input
            ref={ref}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onPhoto(kind, e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button type="button" variant="outline" size="sm" disabled={!!uploading} onClick={() => ref.current?.click()}>
            {uploading === kind && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {url ? "Change" : "Upload"}
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" onClick={() => set(kind === "logo" ? "logoUrl" : "coverUrl")("")}>
              Remove
            </Button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </div>
    );
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl font-body">
        <DialogHeader>
          <DialogTitle>{isNew ? "Create your company page" : "Edit your company page"}</DialogTitle>
          <DialogDescription>
            Everything you fill in here shows on your public page. Leave a contact field empty to keep it private. Your page
            goes public once our team approves at least one of your listings.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="cp-name">Company name</Label>
            <Input id="cp-name" value={d.name} maxLength={120} onChange={(e) => onName(e.target.value)} />
            {err("name")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cp-slug">Page address</Label>
            <div className="mt-1 flex items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
              <span className="truncate pl-3 text-xs text-muted-foreground">{origin}/company/</span>
              <input
                id="cp-slug"
                value={d.slug}
                maxLength={60}
                onChange={(e) => {
                  setSlugTouched(true);
                  setErrors((x) => ({ ...x, slug: undefined }));
                  set("slug")(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
                onBlur={checkSlug}
                className="h-10 min-w-0 flex-1 bg-transparent pr-3 text-sm outline-none"
              />
            </div>
            {errors.slug ? err("slug") : <p className="mt-1 text-xs text-muted-foreground">Changing it later breaks links people have saved.</p>}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cp-tagline">Short line under your name (optional)</Label>
            <Input
              id="cp-tagline"
              value={d.tagline}
              maxLength={MAX_TAGLINE}
              placeholder="Community-run walks and homestays in the Kalahari"
              onChange={(e) => set("tagline")(e.target.value)}
            />
            {err("tagline")}
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="cp-about">About your company (optional)</Label>
            <Textarea
              id="cp-about"
              rows={5}
              value={d.about}
              maxLength={MAX_ABOUT}
              placeholder="Who you are, how long you've been running, and how travellers' money helps the community."
              onChange={(e) => set("about")(e.target.value)}
            />
            {err("about")}
          </div>
          <div>
            <Label htmlFor="cp-country">Country (optional)</Label>
            <select
              id="cp-country"
              value={d.country}
              onChange={(e) => set("country")(e.target.value)}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Not shown</option>
              {d.country && !(COUNTRIES_LIST as readonly string[]).includes(d.country) && (
                <option value={d.country}>{d.country}</option>
              )}
              {COUNTRIES_LIST.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="cp-city">Town or area (optional)</Label>
            <Input id="cp-city" list="cp-city-options" value={d.city} maxLength={80} onChange={(e) => set("city")(e.target.value)} />
            <datalist id="cp-city-options">
              {cities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {err("city")}
          </div>
          <div>
            <Label htmlFor="cp-web">Website (shown publicly, optional)</Label>
            <Input id="cp-web" value={d.website} maxLength={300} onChange={(e) => set("website")(e.target.value)} />
            {err("website")}
          </div>
          <div>
            <Label htmlFor="cp-email">Email (shown publicly, optional)</Label>
            <Input id="cp-email" type="email" value={d.publicEmail} maxLength={200} onChange={(e) => set("publicEmail")(e.target.value)} />
            {err("publicEmail")}
          </div>
          <div>
            <Label htmlFor="cp-phone">Phone or WhatsApp (shown publicly, optional)</Label>
            <Input id="cp-phone" type="tel" value={d.publicPhone} maxLength={40} onChange={(e) => set("publicPhone")(e.target.value)} />
            {err("publicPhone")}
          </div>
          <div className="sm:col-span-2 grid gap-4 sm:grid-cols-2">
            {photoField("logo", "Logo (optional)", "A square image works best.")}
            {photoField("cover", "Cover photo (optional)", "A wide photo you took or have permission to use.")}
          </div>
          <div className="sm:col-span-2 flex items-start justify-between gap-4 rounded-md border border-border p-3">
            <div>
              <Label htmlFor="cp-public">Show my page to travellers</Label>
              <p className="text-xs text-muted-foreground">Switch it off to keep it private while you work on it.</p>
            </div>
            <Switch id="cp-public" checked={d.isPublic} onCheckedChange={(v) => setD((x) => ({ ...x, isPublic: v }))} />
          </div>
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button className="bg-accent text-accent-foreground hover:bg-gold-dark" onClick={save} disabled={saving || !!uploading}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            {isNew ? "Create page" : "Save page"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default CompanyPageCard;
