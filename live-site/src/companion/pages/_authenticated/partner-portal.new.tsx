import { createFileRoute, useNavigate } from "@/companion/router";
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CreditCard, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell } from "@/companion/components/ads/PortalShell";
import { AdvertiserProfileForm } from "@/companion/components/ads/AdvertiserProfileForm";
import { PostcardView } from "@/companion/components/ads/LiveAds";
import { useMyAdvertiser, usePackages, useSessionUser } from "@/companion/components/ads/usePortal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  billingLabels,
  formatSizes,
  MIN_CPC_CLICKS,
  money,
  priceCents,
  resizeImage,
  safeUrl,
  type BillingModel,
} from "@/companion/lib/ads";

export const Route = createFileRoute("/_authenticated/partner-portal/new")({
  validateSearch: (
    s: Record<string, unknown>,
  ): { pkg?: string | undefined; billing?: string | undefined } => ({
    pkg: typeof s["pkg"] === "string" ? (s["pkg"] as string) : undefined,
    billing: typeof s["billing"] === "string" ? (s["billing"] as string) : undefined,
  }),
  head: () => ({ meta: [{ title: "Create an ad — TravelogueX Partner Portal" }] }),
  component: NewAd,
});

const models = Object.keys(billingLabels) as BillingModel[];

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card p-5 md:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Step {n}</p>
      <h2 className="mt-1 text-2xl">{title}</h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function NewAd() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useSessionUser();
  const { data: adv, refetch } = useMyAdvertiser(me?.id);
  const { data: cat } = usePackages();
  const packages = (cat?.packages ?? []).filter((p) => p.active);
  const [pkgSlug, setPkgSlug] = useState(search.pkg ?? "postcard");
  const [model, setModel] = useState<BillingModel>(
    models.includes(search.billing as BillingModel) ? (search.billing as BillingModel) : "monthly",
  );
  const [weeks, setWeeks] = useState(4);
  const [clicks, setClicks] = useState(500);
  const pkg = packages.find((p) => p.slug === pkgSlug) ?? packages[0];
  const placementOptions = (cat?.placements ?? []).filter(
    (pl) => pl.active && pkg?.placements.includes(pl.key),
  );
  const [placement, setPlacement] = useState<string>("");
  useEffect(() => {
    if (pkg && !pkg.placements.includes(placement)) setPlacement(pkg.placements[0] ?? "");
  }, [pkg, placement]);
  const [ad, setAd] = useState({
    title: "",
    body: "",
    cta_label: "Discover",
    link_url: "",
    destination: "",
  });
  const [image, setImage] = useState<string | null>(null);
  const [autoRenew, setAutoRenew] = useState(true);
  const [busy, setBusy] = useState(false);
  const size = formatSizes[pkg?.format ?? "postcard"] ?? {
    w: 1200,
    h: 800,
    label: "Landscape 1200×800",
  };
  const total = pkg ? priceCents(pkg, model, weeks, clicks) : 0;
  const link = safeUrl(ad.link_url);
  const ready = Boolean(
    adv &&
    pkg &&
    placement &&
    ad.title.trim() &&
    link &&
    (model !== "cpc" || clicks >= MIN_CPC_CLICKS),
  );

  const preview = useMemo(
    () => ({
      id: "preview",
      title: ad.title || "Your headline",
      body: ad.body || "Your short promotional text appears here.",
      cta_label: ad.cta_label || "Discover",
      link_url: link ?? "",
      image_url: image,
      destination: ad.destination,
      company_name: adv?.company_name ?? "Your company",
      logo_url: adv?.logo_url ?? null,
      category: adv?.category ?? "",
      format: pkg?.format ?? "postcard",
      placement_key: placement,
      tier: pkg?.tier ?? "",
    }),
    [ad, image, adv, pkg, placement, link],
  );

  async function payAndPublish() {
    if (!ready || !adv || !pkg || !me) return;
    setBusy(true);
    const { data: c, error } = await supabase
      .from("campaigns")
      .insert({
        user_id: me.id,
        advertiser_id: adv.id,
        package_id: pkg.id,
        placement_key: placement,
        title: ad.title.trim(),
        body: ad.body.trim(),
        cta_label: ad.cta_label.trim() || "Discover",
        link_url: link!,
        destination: ad.destination.trim(),
        image_url: image,
        billing_model: model,
        weeks,
        auto_renew: model === "campaign" || model === "cpc" ? false : autoRenew,
      })
      .select("id")
      .single();
    if (error || !c) {
      setBusy(false);
      toast.error(error?.message ?? "Could not save the ad");
      return;
    }
    const { error: payErr } = await supabase.rpc("checkout_campaign", {
      p_campaign: c.id,
      p_kind: "initial",
      p_clicks: model === "cpc" ? clicks : 0,
    });
    setBusy(false);
    await qc.invalidateQueries();
    if (payErr) {
      toast.error(`Ad saved, payment not completed: ${payErr.message}`);
      navigate({ to: "/partner-portal" });
      return;
    }
    toast.success("Payment confirmed. Your ad is live!");
    navigate({ to: "/partner-portal" });
  }

  return (
    <PortalShell>
      <h1 className="text-3xl font-bold">Create your ad</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Four short steps. Your ad goes live as soon as payment is confirmed.
      </p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          <Step n={1} title="Company profile">
            {me &&
              (adv ? (
                <p className="text-sm">
                  Advertising as <strong>{adv.company_name}</strong> · {adv.category}. You can edit
                  this from your dashboard.
                </p>
              ) : (
                <AdvertiserProfileForm
                  userId={me.id}
                  onSaved={() => {
                    void refetch();
                    toast.success("Profile saved");
                  }}
                />
              ))}
          </Step>

          <Step n={2} title="Format, placement and payment option">
            <div className="grid gap-3 sm:grid-cols-2">
              {packages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPkgSlug(p.slug)}
                  aria-pressed={pkg?.id === p.id}
                  className={`rounded-lg border p-4 text-left transition ${pkg?.id === p.id ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"}`}
                >
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
                    {p.tier}
                  </span>
                  <span className="block font-serif text-lg">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {money(p.monthly_cents)}/month · {money(p.cpc_cents)}/click
                  </span>
                </button>
              ))}
            </div>
            <Label className="mt-5 block" htmlFor="placement">
              Where it appears
            </Label>
            <select
              id="placement"
              value={placement}
              onChange={(e) => setPlacement(e.target.value)}
              className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {placementOptions.map((pl) => (
                <option key={pl.key} value={pl.key}>
                  {pl.name}: {pl.sections.join(", ")} pages
                </option>
              ))}
            </select>
            <div
              className="mt-5 grid gap-2 sm:grid-cols-2"
              role="radiogroup"
              aria-label="Payment option"
            >
              {models.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={model === m}
                  onClick={() => setModel(m)}
                  className={`rounded-md border p-3 text-left text-sm ${model === m ? "border-primary bg-primary/10" : "border-border"}`}
                >
                  <strong className="block">{billingLabels[m].label}</strong>
                  <span className="text-xs text-muted-foreground">{billingLabels[m].hint}</span>
                </button>
              ))}
            </div>
            {model === "campaign" && (
              <div className="mt-4">
                <Label htmlFor="weeks">Campaign length (weeks)</Label>
                <Input
                  id="weeks"
                  type="number"
                  min={1}
                  max={52}
                  value={weeks}
                  onChange={(e) => setWeeks(Math.max(1, Math.min(52, Number(e.target.value) || 1)))}
                />
              </div>
            )}
            {model === "cpc" && (
              <div className="mt-4">
                <Label htmlFor="clicks">Prepaid clicks (min {MIN_CPC_CLICKS})</Label>
                <Input
                  id="clicks"
                  type="number"
                  min={MIN_CPC_CLICKS}
                  step={100}
                  value={clicks}
                  onChange={(e) => setClicks(Number(e.target.value) || 0)}
                />
              </div>
            )}
            {(model === "monthly" || model === "annual") && (
              <label className="mt-4 flex items-center gap-3 text-sm">
                <Switch checked={autoRenew} onCheckedChange={setAutoRenew} /> Renew automatically
              </label>
            )}
          </Step>

          <Step n={3} title="Design your ad">
            <div className="grid gap-4">
              <div>
                <Label htmlFor="title">Headline</Label>
                <Input
                  id="title"
                  maxLength={80}
                  value={ad.title}
                  onChange={(e) => setAd({ ...ad, title: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="body">Promotional text</Label>
                <Textarea
                  id="body"
                  maxLength={220}
                  value={ad.body}
                  onChange={(e) => setAd({ ...ad, body: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="link">Link (your website, product or destination page)</Label>
                  <Input
                    id="link"
                    type="url"
                    placeholder="https://"
                    value={ad.link_url}
                    onChange={(e) => setAd({ ...ad, link_url: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="cta">Button text</Label>
                  <Input
                    id="cta"
                    maxLength={24}
                    value={ad.cta_label}
                    onChange={(e) => setAd({ ...ad, cta_label: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="dest">Destination or theme (optional)</Label>
                <Input
                  id="dest"
                  maxLength={60}
                  placeholder="e.g. Lisbon, Portugal"
                  value={ad.destination}
                  onChange={(e) => setAd({ ...ad, destination: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="image">Ad image</Label>
                <Input
                  id="image"
                  type="file"
                  accept="image/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      try {
                        setImage(await resizeImage(f, size.w, size.h));
                      } catch (x) {
                        toast.error((x as Error).message);
                      }
                    }
                  }}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Cropped and resized automatically to {size.label} for this format. Please use
                  images without recognisable faces unless you hold consent.
                </p>
              </div>
            </div>
          </Step>
        </div>

        <aside className="grid gap-5 lg:sticky lg:top-40">
          <div>
            <p className="mb-2 text-xs text-muted-foreground">Live preview</p>
            <PostcardView ad={preview} />
          </div>
          <div className="rounded-lg border border-primary/40 bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
              Step 4 · Checkout
            </p>
            <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-y-1 text-sm">
              <dt className="text-muted-foreground">Package</dt>
              <dd>{pkg?.name}</dd>
              <dt className="text-muted-foreground">Payment option</dt>
              <dd>{billingLabels[model].label}</dd>
              {model === "campaign" && (
                <>
                  <dt className="text-muted-foreground">Length</dt>
                  <dd>{weeks} weeks</dd>
                </>
              )}
              {model === "cpc" && (
                <>
                  <dt className="text-muted-foreground">Clicks</dt>
                  <dd>{clicks}</dd>
                </>
              )}
            </dl>
            <p className="mt-4 flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-sm">Total</span>
              <strong className="text-2xl">{money(total)}</strong>
            </p>
            <Button className="mt-4 w-full" disabled={!ready || busy} onClick={payAndPublish}>
              <CreditCard /> {busy ? "Processing…" : `Pay ${money(total)} and publish`}
            </Button>
            {!ready && (
              <p className="mt-2 text-xs text-muted-foreground">
                Complete your profile, headline and a valid link to continue.
              </p>
            )}
            <p className="mt-3 flex gap-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0" /> Test mode: no card is charged until a
              payment provider is connected. The payment, invoice and activation are recorded
              exactly as they will be live.
            </p>
          </div>
        </aside>
      </div>
    </PortalShell>
  );
}
