import { useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TouchSelect } from "@/components/TouchPicker";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES_LIST } from "@/lib/countries";
import { errorText, rpc } from "@/lib/rpc";
import { AD_PICTURE, fitPicture, rand, safeUrl, toAdView, type AdContent, type AdFormat, type AdPackage, type MyAd } from "@/lib/ads";
import { AdPreview } from "@/components/ads/AdViews";
import PictureField from "@/components/ads/PictureField";

const EMPTY: AdContent = {
  company_name: "", title: "", body: "", cta_label: "Discover", link_url: "", destination: "", country: "", image_path: null, logo_path: null,
};

interface AdEditorProps {
  packages: AdPackage[];
  ad: MyAd | null;
  startFormat?: AdFormat;
  onClose: () => void;
  onSaved: () => void;
}

/** What still has to be filled in before the ad can be sent for checking. */
export function missingForReview(c: AdContent): string[] {
  const missing: string[] = [];
  if (c.company_name.trim().length < 2) missing.push("your company name");
  if (c.title.trim().length < 5) missing.push("a title of at least 5 letters");
  if (!safeUrl(c.link_url.trim())) missing.push("a link starting with https://");
  if (!c.image_path) missing.push("a picture");
  return missing;
}

const AdEditor = ({ packages, ad, startFormat, onClose, onSaved }: AdEditorProps) => {
  const { user } = useAuth();
  const running = ad?.status === "active" || ad?.status === "paused";
  const [format, setFormat] = useState<AdFormat>(ad?.package_slug ?? startFormat ?? packages[0]?.slug ?? "stamp");
  // An ad that is running shows the version waiting for a check, if there is one.
  const [content, setContent] = useState<AdContent>(() => {
    const from = ad?.pending ?? ad;
    return from ? (Object.fromEntries(Object.keys(EMPTY).map((k) => [k, from[k as keyof AdContent]])) as unknown as AdContent) : EMPTY;
  });
  const [saving, setSaving] = useState<"draft" | "review" | null>(null);
  const set = (patch: Partial<AdContent>) => setContent((c) => ({ ...c, ...patch }));
  const missing = missingForReview(content);

  const upload = async (file: File, key: "image_path" | "logo_path") => {
    const isLogo = key === "logo_path";
    const { width, height } = isLogo ? { width: 400, height: 400 } : AD_PICTURE[format];
    const blob = await fitPicture(file, width, height, isLogo ? "logo" : "fill");
    const path = `${user!.id}/${crypto.randomUUID()}.${isLogo ? "png" : "jpg"}`;
    const { error } = await supabase.storage.from("ad-media").upload(path, blob, { contentType: blob.type });
    if (error) throw error;
    set({ [key]: path });
  };

  const save = async (submit: boolean) => {
    setSaving(submit ? "review" : "draft");
    try {
      await rpc("save_ad", { _id: ad?.id ?? null, _package: format, _content: content, _submit: submit });
      toast({
        title: submit ? "Sent for checking" : "Draft saved",
        description: submit
          ? running
            ? "Your current ad keeps running until we've checked the new version."
            : "We'll let you know here as soon as it's approved. You only pay after that."
          : undefined,
      });
      onSaved();
    } catch (e) {
      toast({ title: "The ad wasn't saved", description: errorText(e), variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  const preview = {
    ...toAdView({ id: "preview", ...content }, format),
    company_name: content.company_name || "Your company",
    title: content.title || "Your title goes here",
    image_url: toAdView({ id: "preview", ...content }, format).image_url ?? "/images/halong.jpg",
    // Trying the preview must never count as a view or a click.
    preview: true,
  };

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" onClick={onClose} className="gap-1.5 px-2"><ArrowLeft className="h-4 w-4" /> Back to my ads</Button>
      {ad?.review_note && (
        <p className="rounded-md border border-accent/40 bg-accent/10 p-3 text-sm"><strong>Note from our team:</strong> {ad.review_note}</p>
      )}
      <div className="grid gap-8 xl:grid-cols-2">
        <div className="space-y-5">
          {!running && (
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Kind of ad</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {packages.map((p) => (
                  <button
                    key={p.slug} type="button" aria-pressed={format === p.slug} onClick={() => setFormat(p.slug)}
                    className={`rounded-md border p-3 text-left ${format === p.slug ? "border-accent bg-accent/10" : "border-border hover:border-accent/50"}`}
                  >
                    <span className="block text-sm font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">from {rand(p.monthly_cents)} a month</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          <div>
            <Label htmlFor="ad-company">Company name</Label>
            <Input id="ad-company" maxLength={80} value={content.company_name} onChange={(e) => set({ company_name: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="ad-title">Title</Label>
            <Input id="ad-title" maxLength={80} value={content.title} onChange={(e) => set({ title: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="ad-body">Text</Label>
            <Textarea id="ad-body" rows={3} maxLength={240} value={content.body} onChange={(e) => set({ body: e.target.value })} />
            <p className="mt-1 text-xs text-muted-foreground">{content.body.length} of 240 characters</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <div>
              <Label htmlFor="ad-link">Link</Label>
              <Input id="ad-link" type="url" inputMode="url" placeholder="https://" maxLength={500} value={content.link_url} onChange={(e) => set({ link_url: e.target.value.trim() })} />
            </div>
            <div>
              <Label htmlFor="ad-cta">Button text</Label>
              <Input id="ad-cta" maxLength={24} value={content.cta_label} onChange={(e) => set({ cta_label: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ad-destination">Place (optional)</Label>
              <Input id="ad-destination" maxLength={80} value={content.destination} onChange={(e) => set({ destination: e.target.value })} />
            </div>
            <div>
              <Label>Country (optional)</Label>
              <TouchSelect
                options={[{ value: "", label: "Any country" }, ...COUNTRIES_LIST.map((c) => ({ value: c, label: c }))]}
                value={content.country} onChange={(country) => set({ country })} title="Choose a country" placeholder="Any country" searchPlaceholder="Search countries…"
              />
            </div>
          </div>
          <PictureField
            label="Picture"
            hint={`Cropped to ${AD_PICTURE[format].width} × ${AD_PICTURE[format].height}. Use a picture you have the right to use.`}
            url={toAdView({ id: "", ...content }, format).image_url}
            onPick={(f) => upload(f, "image_path")}
          />
          <PictureField
            label="Logo (optional)"
            hint="Shown on the stamp. Without one, we use your company's initials."
            url={toAdView({ id: "", ...content }, format).logo_url}
            onPick={(f) => upload(f, "logo_path")}
            onRemove={() => set({ logo_path: null })}
          />
        </div>
        <div className="xl:sticky xl:top-32 xl:self-start">
          <h3 className="mb-3 text-sm font-semibold">Preview</h3>
          <AdPreview ad={preview} />
        </div>
      </div>
      <div className="border-t border-border pt-5">
        {missing.length > 0 && <p className="mb-3 text-sm text-muted-foreground">Still needed before we can check it: {missing.join(", ")}.</p>}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => save(true)} disabled={!!saving || missing.length > 0} className="bg-accent text-accent-foreground hover:bg-gold-dark">
            {saving === "review" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Send for checking
          </Button>
          {!running && (
            <Button variant="outline" onClick={() => save(false)} disabled={!!saving}>
              {saving === "draft" && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save as draft
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdEditor;
