import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2, Pause, Pencil, Play, Plus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import ConfirmDelete from "@/components/ConfirmDelete";
import AdEditor from "@/components/ads/AdEditor";
import { BillingPicker, BillingTotal, DEFAULT_BILLING, type Billing } from "@/components/ads/BillingPicker";
import { useAdPackages, useMyAdOrders, useMyAds, useRefreshAds } from "@/hooks/useAds";
import { adIsRunning, adMediaUrl, adStatusLabel, rand, type AdFormat, type AdPackage, type MyAd } from "@/lib/ads";
import { formatDay } from "@/lib/formatDay";
import { goToPayfast } from "@/lib/payfastCheckout";
import { errorText, rpc } from "@/lib/rpc";

const PayDialog = ({ ad, pkg, minOrder, onClose }: { ad: MyAd; pkg: AdPackage; minOrder: number; onClose: () => void }) => {
  const running = adIsRunning(ad);
  const only = running ? (ad.billing_model === "clicks" ? "clicks" : "time") : undefined;
  const [billing, setBilling] = useState<Billing>({ ...DEFAULT_BILLING, model: only === "clicks" ? "clicks" : "monthly" });
  const [busy, setBusy] = useState(false);

  const pay = async () => {
    setBusy(true);
    try {
      const back = `${window.location.origin}/dashboard?section=advertising`;
      await goToPayfast({
        paymentType: "ad",
        ad: { id: ad.id, model: billing.model, weeks: billing.weeks, clicks: billing.clicks },
        returnUrl: `${back}&payment=success`,
        cancelUrl: `${back}&payment=cancelled`,
      });
    } catch (e) {
      toast({ title: "The payment didn't start", description: errorText(e), variant: "destructive" });
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-display">{running ? "Extend this ad" : "Pay and go live"}</DialogTitle>
          <DialogDescription>{pkg.name}: {ad.title}</DialogDescription>
        </DialogHeader>
        <BillingPicker value={billing} onChange={setBilling} only={only} />
        <BillingTotal pkg={pkg} billing={billing} minOrder={minOrder} />
        <p className="text-xs text-muted-foreground">
          {running && only === "time" ? `The new time is added after ${formatDay(ad.ends_at!)}. ` : ""}
          This is a single payment. The ad stops by itself and nothing renews on its own.
        </p>
        <Button onClick={pay} disabled={busy} className="bg-accent text-accent-foreground hover:bg-gold-dark">
          {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Pay with PayFast
        </Button>
      </DialogContent>
    </Dialog>
  );
};

/** Dashboard section: the member's own ads, from first draft to results. */
const AdvertisingTab = ({ memberId }: { memberId: string }) => {
  const [params, setParams] = useSearchParams();
  const { data: ads = [], isLoading, error } = useMyAds(memberId);
  const { data: orders = [] } = useMyAdOrders(memberId);
  const { data: shop } = useAdPackages();
  const refresh = useRefreshAds();
  const [editing, setEditing] = useState<MyAd | null>(null);
  const [paying, setPaying] = useState<MyAd | null>(null);

  const newParam = params.get("new");
  const payment = params.get("payment");
  const drop = (key: string) => {
    const next = new URLSearchParams(params);
    next.delete(key);
    setParams(next, { replace: true });
  };
  const openNew = () => {
    const next = new URLSearchParams(params);
    next.set("new", "1");
    setParams(next);
  };

  const setState = async (ad: MyAd, state: "active" | "paused" | "cancelled") => {
    try {
      await rpc("set_ad_state", { _id: ad.id, _state: state });
      await refresh();
    } catch (e) {
      toast({ title: "That didn't work", description: errorText(e), variant: "destructive" });
    }
  };

  if (isLoading || !shop) {
    if (error) return <p className="py-8 text-center text-sm text-muted-foreground">Your ads couldn't be loaded. Please try again in a minute.</p>;
    return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>;
  }

  if (editing || newParam) {
    const close = () => { setEditing(null); if (newParam) drop("new"); };
    const onSale = shop.packages.filter((p) => p.active || p.slug === editing?.package_slug);
    return (
      <AdEditor
        key={editing?.id ?? "new"}
        packages={onSale}
        ad={editing}
        startFormat={onSale.some((p) => p.slug === newParam) ? (newParam as AdFormat) : undefined}
        onClose={close}
        onSaved={() => { refresh(); close(); }}
      />
    );
  }

  const shown = ads.filter((a) => a.status !== "cancelled");
  return (
    <div className="space-y-6">
      {payment && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-lg border border-accent/40 bg-accent/10 p-4 text-sm">
          <p>
            {payment === "success"
              ? "Thank you. Your ad goes live as soon as PayFast confirms the payment, usually within a minute or two."
              : "The payment was cancelled and nothing was charged. Your ad is still approved, so you can pay whenever you like."}
          </p>
          <button type="button" onClick={() => { drop("payment"); refresh(); }} aria-label="Close"><X className="h-4 w-4" /></button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Make an ad, we check it, you pay once it's approved. <Link to="/advertise" className="text-accent hover:underline">See the formats and prices</Link>
        </p>
        <Button onClick={openNew} className="gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark"><Plus className="h-4 w-4" /> New ad</Button>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-4 py-12 text-center">
          <p className="font-display text-lg font-semibold">You have no ads yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Ads show on the home page, trip pages, articles and Community-Based Tourism, always labelled as sponsored.</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {shown.map((ad) => {
            const running = adIsRunning(ad);
            const pkg = shop.packages.find((p) => p.slug === ad.package_slug);
            const canPay = pkg?.active && shop.settings.sales_open && ["approved", "active", "paused"].includes(ad.status);
            const image = adMediaUrl(ad.image_path);
            return (
              <li key={ad.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex flex-col gap-4 sm:flex-row">
                  {image && <img src={image} alt="" className="h-24 w-full rounded object-cover sm:w-40" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-semibold">{ad.title || "Untitled ad"}</h3>
                      <Badge variant={running && ad.status === "active" ? "default" : "secondary"} className={running && ad.status === "active" ? "bg-emerald-600 text-white hover:bg-emerald-600" : ""}>
                        {adStatusLabel(ad)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {pkg?.name}
                      {running && (ad.billing_model === "clicks" ? ` · ${ad.click_budget - ad.clicks_used} clicks left` : ` · until ${formatDay(ad.ends_at!)}`)}
                    </p>
                    {ad.review_note && <p className="mt-2 text-sm text-accent">From our team: {ad.review_note}</p>}
                    {ad.pending && <p className="mt-2 text-sm text-muted-foreground">Your changes are being checked. The current version keeps running.</p>}
                    {ad.starts_at && (
                      <p className="mt-2 text-sm">
                        <strong>{ad.views.toLocaleString()}</strong> views · <strong>{ad.clicks.toLocaleString()}</strong> clicks
                        {ad.views > 0 && <span className="text-muted-foreground"> · {((ad.clicks / ad.views) * 100).toFixed(1)}% of viewers clicked</span>}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {canPay && (
                        <Button size="sm" onClick={() => setPaying(ad)} className="bg-accent text-accent-foreground hover:bg-gold-dark">
                          {running ? "Extend" : ad.starts_at ? "Run again" : "Pay and go live"}
                        </Button>
                      )}
                      {ad.status !== "stopped" && (
                        <Button size="sm" variant="outline" onClick={() => setEditing(ad)} className="gap-1.5"><Pencil className="h-3.5 w-3.5" /> Edit</Button>
                      )}
                      {running && ad.status === "active" && (
                        <Button size="sm" variant="outline" onClick={() => setState(ad, "paused")} className="gap-1.5"><Pause className="h-3.5 w-3.5" /> Pause</Button>
                      )}
                      {running && ad.status === "paused" && (
                        <Button size="sm" variant="outline" onClick={() => setState(ad, "active")} className="gap-1.5"><Play className="h-3.5 w-3.5" /> Resume</Button>
                      )}
                      {["draft", "review", "changes", "approved"].includes(ad.status) && (
                        <ConfirmDelete title="Remove this ad?" text="It disappears from your list. You haven't paid for it, so nothing is lost." action="Remove" onConfirm={() => setState(ad, "cancelled")}>
                          <Button size="sm" variant="ghost">Remove</Button>
                        </ConfirmDelete>
                      )}
                    </div>
                    {running && ad.status === "paused" && ad.billing_model !== "clicks" && (
                      <p className="mt-2 text-xs text-muted-foreground">Paused ads aren't shown, but the end date stays the same.</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {orders.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Payments</h3>
          <ul className="divide-y divide-border rounded-lg border border-border bg-card text-sm">
            {orders.map((o) => (
              <li key={o.payment_id} className="flex flex-wrap justify-between gap-2 p-3">
                <span>Order {o.order_number} · {ads.find((a) => a.id === o.ad_id)?.title ?? "Ad"}</span>
                <span className="text-muted-foreground">{formatDay(o.paid_at)} · {rand(o.amount_cents)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {paying && (
        <PayDialog
          ad={paying}
          pkg={shop.packages.find((p) => p.slug === paying.package_slug)!}
          minOrder={shop.settings.min_order_cents}
          onClose={() => setPaying(null)}
        />
      )}
    </div>
  );
};

export default AdvertisingTab;
