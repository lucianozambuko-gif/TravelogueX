import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { AdPreview } from "@/components/ads/AdViews";
import { BillingPicker, BillingTotal, DEFAULT_BILLING } from "@/components/ads/BillingPicker";
import { useAdPackages } from "@/hooks/useAds";
import { supabase } from "@/integrations/supabase/client";
import { adStatusLabel, rand, toAdView, type AdPackage, type MyAd } from "@/lib/ads";
import { formatDay } from "@/lib/formatDay";
import { errorText, rpc } from "@/lib/rpc";

interface AdminAd { ad: MyAd; member_name: string; running: boolean; paid_cents: number }

const FILTERS = {
  check: { label: "Waiting for a check", test: (r: AdminAd) => r.ad.status === "review" || !!r.ad.pending },
  approved: { label: "Waiting for payment", test: (r: AdminAd) => r.ad.status === "approved" || r.ad.status === "changes" },
  running: { label: "Running", test: (r: AdminAd) => r.running },
  past: { label: "Ended or stopped", test: (r: AdminAd) => ["active", "paused", "stopped", "cancelled"].includes(r.ad.status) && !r.running },
};
type Filter = keyof typeof FILTERS;

/** Records an EFT payment, for an advertiser who didn't pay through PayFast. */
const EftForm = ({ ad, pkg, minOrder, onDone }: { ad: MyAd; pkg: AdPackage; minOrder: number; onDone: () => void }) => {
  const [open, setOpen] = useState(false);
  const [billing, setBilling] = useState(DEFAULT_BILLING);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  if (!open) return <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Record an EFT payment</Button>;
  const record = async () => {
    setBusy(true);
    try {
      await rpc("admin_record_ad_payment", { _id: ad.id, _model: billing.model, _weeks: billing.weeks, _clicks: billing.clicks, _reference: reference });
      toast({ title: "Payment recorded", description: "The ad is live." });
      onDone();
    } catch (e) {
      toast({ title: "Not recorded", description: errorText(e), variant: "destructive" });
      setBusy(false);
    }
  };
  return (
    <div className="w-full space-y-3 rounded-md border border-border p-3">
      <BillingPicker value={billing} onChange={setBilling} />
      <BillingTotal pkg={pkg} billing={billing} minOrder={minOrder} />
      <Input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Payment reference" aria-label="Payment reference" maxLength={100} />
      <Button size="sm" onClick={record} disabled={busy || !reference.trim()}>The money has arrived, switch it on</Button>
    </div>
  );
};

/** Admin: check ads, stop them, record EFT payments, and set prices. */
const AdminAdsSection = () => {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<Filter>("check");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data: shop } = useAdPackages();
  const { data: rows = [], isLoading, error } = useQuery({
    queryKey: ["admin-ads"],
    queryFn: async () => (await rpc<AdminAd[] | null>("admin_list_ads")) ?? [],
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-ads"] });
    qc.invalidateQueries({ queryKey: ["ad-packages"] });
  };

  const review = async (ad: MyAd, decision: "approve" | "changes" | "stop" | "restore") => {
    try {
      await rpc("admin_review_ad", { _id: ad.id, _decision: decision, _note: notes[ad.id] ?? "" });
      setNotes((n) => ({ ...n, [ad.id]: "" }));
      toast({ title: "Saved", description: "The advertiser has been told." });
      refresh();
    } catch (e) {
      toast({ title: "Not saved", description: errorText(e), variant: "destructive" });
    }
  };

  const list = rows.filter(FILTERS[filter].test);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">Advertising</h2>
        <p className="text-sm text-muted-foreground">Check each ad before the member can pay for it. {rand(rows.reduce((s, r) => s + Number(r.paid_cents), 0))} received so far.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(FILTERS) as Filter[]).map((f) => (
          <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
            {FILTERS[f].label} ({rows.filter(FILTERS[f].test).length})
          </Button>
        ))}
      </div>
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-accent" />
      ) : error ? (
        <p className="text-sm text-red-400">{errorText(error)}</p>
      ) : list.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nothing here.</p>
      ) : (
        list.map((row) => {
          const { ad } = row;
          const content = ad.pending ?? ad;
          const pkg = shop?.packages.find((p) => p.slug === ad.package_slug);
          return (
            <Card key={ad.id}>
              <CardContent className="grid gap-6 p-5 lg:grid-cols-2">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{content.title}</h3>
                    <Badge variant="secondary">{ad.pending ? "Changed version" : adStatusLabel(ad)}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {row.member_name} · {pkg?.name} · {rand(Number(row.paid_cents))} paid
                    {ad.ends_at && ` · ${row.running ? "until" : "ended"} ${formatDay(ad.ends_at)}`}
                  </p>
                  <p className="break-all text-sm">
                    Link: <a href={content.link_url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent hover:underline">{content.link_url}</a>
                  </p>
                  {ad.starts_at && <p className="text-sm">{ad.views} views · {ad.clicks} clicks</p>}
                  {ad.review_note && <p className="text-sm text-muted-foreground">Last note: {ad.review_note}</p>}
                  {ad.status !== "cancelled" && (
                    <>
                      <Textarea
                        rows={2} maxLength={500} placeholder="Note to the advertiser (needed to ask for changes or stop an ad)" aria-label="Note to the advertiser"
                        value={notes[ad.id] ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [ad.id]: e.target.value }))}
                      />
                      <div className="flex flex-wrap gap-2">
                        {(ad.pending || ad.status === "review") && <Button size="sm" onClick={() => review(ad, "approve")}>Approve</Button>}
                        {(ad.pending || ad.status === "review" || ad.status === "approved") && (
                          <Button size="sm" variant="outline" onClick={() => review(ad, "changes")}>{ad.pending ? "Refuse the changes" : "Ask for changes"}</Button>
                        )}
                        {["approved", "active", "paused"].includes(ad.status) && <Button size="sm" variant="destructive" onClick={() => review(ad, "stop")}>Stop this ad</Button>}
                        {ad.status === "stopped" && <Button size="sm" variant="outline" onClick={() => review(ad, "restore")}>Allow it again</Button>}
                        {["approved", "active", "paused"].includes(ad.status) && pkg && shop && (
                          <EftForm ad={ad} pkg={pkg} minOrder={shop.settings.min_order_cents} onDone={refresh} />
                        )}
                      </div>
                    </>
                  )}
                </div>
                <div><AdPreview ad={{ ...toAdView({ ...content, id: ad.id }, ad.package_slug), preview: true }} /></div>
              </CardContent>
            </Card>
          );
        })
      )}
      {shop && <PriceEditor key={JSON.stringify([shop.packages, shop.settings])} packages={shop.packages} settings={shop.settings} onSaved={refresh} />}
    </div>
  );
};

const PRICE_FIELDS = [
  { key: "monthly_cents", label: "1 month" },
  { key: "annual_cents", label: "1 year" },
  { key: "weekly_cents", label: "1 week" },
  { key: "click_cents", label: "1 click" },
] as const;

const PriceEditor = ({ packages, settings, onSaved }: { packages: AdPackage[]; settings: { sales_open: boolean; min_order_cents: number }; onSaved: () => void }) => {
  const [rows, setRows] = useState(packages);
  const [shop, setShop] = useState(settings);
  const [busy, setBusy] = useState(false);
  const edit = (slug: string, patch: Partial<AdPackage>) => setRows((r) => r.map((p) => (p.slug === slug ? { ...p, ...patch } : p)));
  const cents = (v: string) => Math.round(Number(v) * 100) || 0;

  const save = async () => {
    setBusy(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = supabase as any;
      const results = await Promise.all([
        db.from("ad_settings").update(shop).eq("id", 1),
        ...rows.map((p) =>
          db.from("ad_packages").update({
            max_slots: p.max_slots, active: p.active, monthly_cents: p.monthly_cents, annual_cents: p.annual_cents,
            weekly_cents: p.weekly_cents, click_cents: p.click_cents,
          }).eq("slug", p.slug)),
      ]);
      const failed = results.find((r) => r.error);
      if (failed) throw failed.error;
      toast({ title: "Prices saved" });
      onSaved();
    } catch (e) {
      toast({ title: "Not saved", description: errorText(e), variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        <div>
          <h3 className="font-display text-lg font-semibold">Prices and places</h3>
          <p className="text-sm text-muted-foreground">In rand. A change counts for new payments only; ads already paid for keep running.</p>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={shop.sales_open} onCheckedChange={(sales_open) => setShop({ ...shop, sales_open })} /> Ads are on sale
          </label>
          <label className="flex items-center gap-2 text-sm">
            Smallest order
            <Input type="number" min={5} className="w-28" value={shop.min_order_cents / 100 || ""} onChange={(e) => setShop({ ...shop, min_order_cents: cents(e.target.value) })} />
          </label>
        </div>
        {rows.map((p) => (
          <fieldset key={p.slug} className="border-t border-border pt-4">
            <legend className="float-left mb-2 w-full text-sm font-semibold">{p.name}</legend>
            <div className="grid clear-both grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {PRICE_FIELDS.map((f) => (
                <div key={f.key}>
                  <Label htmlFor={`${p.slug}-${f.key}`} className="text-xs">{f.label}</Label>
                  <Input id={`${p.slug}-${f.key}`} type="number" min={0} step="0.01" value={p[f.key] / 100 || ""} onChange={(e) => edit(p.slug, { [f.key]: cents(e.target.value) })} />
                </div>
              ))}
              <div>
                <Label htmlFor={`${p.slug}-slots`} className="text-xs">Places</Label>
                <Input id={`${p.slug}-slots`} type="number" min={0} max={20} value={p.max_slots} onChange={(e) => edit(p.slug, { max_slots: Math.min(20, Math.max(0, Number(e.target.value))) })} />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <Switch checked={p.active} onCheckedChange={(active) => edit(p.slug, { active })} /> On sale
              </label>
            </div>
          </fieldset>
        ))}
        <Button onClick={save} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save prices</Button>
      </CardContent>
    </Card>
  );
};

export default AdminAdsSection;
