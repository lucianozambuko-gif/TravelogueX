import { createFileRoute, Link } from "@/companion/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, BarChart3, FileText, PlusCircle, Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell } from "@/companion/components/ads/PortalShell";
import { AdvertiserProfileForm } from "@/companion/components/ads/AdvertiserProfileForm";
import { useMyAdvertiser, usePackages, useSessionUser } from "@/companion/components/ads/usePortal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  billingLabels,
  daysLeft,
  effectiveStatus,
  MIN_CPC_CLICKS,
  money,
  type Campaign,
  type Payment,
} from "@/companion/lib/ads";

export const Route = createFileRoute("/_authenticated/partner-portal/")({
  head: () => ({ meta: [{ title: "Advertiser dashboard — TravelogueX" }] }),
  component: Dashboard,
});

const statusText: Record<string, string> = {
  active: "Live",
  pending_payment: "Awaiting payment",
  paused: "Paused",
  suspended: "Suspended",
  payment_failed: "Payment failed",
  cancelled: "Cancelled",
  expired: "Expired",
  budget_used: "Clicks used up",
};

function fmt(d: string | null) {
  return d
    ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
    : "—";
}

function Dashboard() {
  const qc = useQueryClient();
  const { data: me } = useSessionUser();
  const { data: adv, refetch } = useMyAdvertiser(me?.id);
  const { data: cat } = usePackages();
  const [editing, setEditing] = useState(false);
  const [invoice, setInvoice] = useState<Payment | null>(null);
  const { data } = useQuery({
    queryKey: ["my-campaigns", me?.id],
    enabled: Boolean(me),
    queryFn: async () => {
      const [c, p, s] = await Promise.all([
        supabase
          .from("campaigns")
          .select("*")
          .eq("user_id", me!.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("ad_payments")
          .select("*")
          .eq("user_id", me!.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("ad_daily_stats")
          .select("*")
          .gte("day", new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)),
      ]);
      if (c.error) throw c.error;
      return { campaigns: c.data, payments: p.data ?? [], stats: s.data ?? [] };
    },
  });
  const campaigns = data?.campaigns ?? [];
  const current = campaigns.filter((c) =>
    ["active", "paused", "pending_payment"].includes(effectiveStatus(c)),
  );
  const past = campaigns.filter((c) => !current.includes(c));
  const totals = campaigns.reduce((a, c) => ({ i: a.i + c.impressions, c: a.c + c.clicks }), {
    i: 0,
    c: 0,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["my-campaigns"] });

  async function update(c: Campaign, patch: Partial<Campaign>) {
    const { error } = await supabase.from("campaigns").update(patch).eq("id", c.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Updated");
      void refresh();
    }
  }
  async function pay(c: Campaign, kind: "initial" | "renewal" | "topup", clicks = 0) {
    const { error } = await supabase.rpc("checkout_campaign", {
      p_campaign: c.id,
      p_kind: kind,
      p_clicks: clicks,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Payment confirmed");
      void refresh();
    }
  }

  return (
    <PortalShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Advertiser dashboard
          </p>
          <h1 className="mt-1 text-3xl font-bold">{adv?.company_name ?? "Welcome"}</h1>
        </div>
        <Button asChild>
          <Link to="/partner-portal/new">
            <PlusCircle /> New ad
          </Link>
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-4">
        {[
          ["Live ads", campaigns.filter((c) => effectiveStatus(c) === "active").length],
          ["Impressions", totals.i],
          ["Clicks", totals.c],
          ["Click-through rate", totals.i ? `${((totals.c / totals.i) * 100).toFixed(1)}%` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-1 text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-lg border border-border bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl">Company profile</h2>
          {adv && (
            <Button size="sm" variant="outline" onClick={() => setEditing(!editing)}>
              {editing ? "Close" : "Edit"}
            </Button>
          )}
        </div>
        {me && (!adv || editing) ? (
          <div className="mt-4">
            <AdvertiserProfileForm
              userId={me.id}
              existing={adv}
              onSaved={() => {
                setEditing(false);
                void refetch();
                toast.success("Profile saved");
              }}
            />
          </div>
        ) : (
          adv && (
            <p className="mt-2 text-sm text-muted-foreground">
              {adv.category} · {adv.country || "—"} · {adv.contact_email} · {adv.website}
            </p>
          )
        )}
      </section>

      <h2 className="mt-10 text-2xl">Active campaigns</h2>
      {current.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          No running ads yet.{" "}
          <Link to="/partner-portal/new" className="text-primary underline">
            Create your first ad
          </Link>
          .
        </p>
      )}
      <div className="mt-4 grid gap-5">
        {current.map((c) => (
          <CampaignCard
            key={c.id}
            c={c}
            pkgName={cat?.packages.find((p) => p.id === c.package_id)?.name ?? ""}
            stats={(data?.stats ?? []).filter((s) => s.campaign_id === c.id)}
            onUpdate={update}
            onPay={pay}
          />
        ))}
      </div>

      {past.length > 0 && (
        <>
          <h2 className="mt-10 text-2xl">Previous campaigns</h2>
          <div className="mt-4 grid gap-5">
            {past.map((c) => (
              <CampaignCard
                key={c.id}
                c={c}
                pkgName={cat?.packages.find((p) => p.id === c.package_id)?.name ?? ""}
                stats={[]}
                onUpdate={update}
                onPay={pay}
              />
            ))}
          </div>
        </>
      )}

      <h2 className="mt-10 text-2xl">Payments & invoices</h2>
      <div className="mt-4 overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[560px] text-sm">
          <thead className="bg-card text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-3">Invoice</th>
              <th className="p-3">Date</th>
              <th className="p-3">Description</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {(data?.payments ?? []).map((p) => (
              <tr key={p.id} className="border-t border-border">
                <td className="p-3">TX-{String(p.invoice_number).padStart(5, "0")}</td>
                <td className="p-3">{fmt(p.created_at)}</td>
                <td className="p-3">{p.description}</td>
                <td className="p-3">{money(p.amount_cents, p.currency)}</td>
                <td className="p-3">
                  {p.status}
                  {p.provider === "test" ? " (test)" : ""}
                </td>
                <td className="p-3">
                  <Button size="sm" variant="ghost" onClick={() => setInvoice(p)}>
                    <FileText /> View
                  </Button>
                </td>
              </tr>
            ))}
            {!data?.payments.length && (
              <tr>
                <td colSpan={6} className="p-3 text-muted-foreground">
                  No payments yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={Boolean(invoice)} onOpenChange={(v) => !v && setInvoice(null)}>
        <DialogContent>
          {invoice && (
            <>
              <DialogTitle className="font-serif text-2xl">
                Receipt TX-{String(invoice.invoice_number).padStart(5, "0")}
              </DialogTitle>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Billed to</dt>
                <dd>{adv?.company_name}</dd>
                <dt className="text-muted-foreground">Date</dt>
                <dd>{fmt(invoice.created_at)}</dd>
                <dt className="text-muted-foreground">Item</dt>
                <dd>{invoice.description}</dd>
                <dt className="text-muted-foreground">Period</dt>
                <dd>
                  {fmt(invoice.period_start)} – {fmt(invoice.period_end)}
                </dd>
                <dt className="text-muted-foreground">Type</dt>
                <dd>{invoice.kind}</dd>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="font-bold">{money(invoice.amount_cents, invoice.currency)}</dd>
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  {invoice.status}
                  {invoice.provider === "test" ? " · test payment, no card charged" : ""}
                </dd>
              </dl>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer /> Print or save as PDF
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PortalShell>
  );
}

function CampaignCard({
  c,
  pkgName,
  stats,
  onUpdate,
  onPay,
}: {
  c: Campaign;
  pkgName: string;
  stats: { day: string; impressions: number; clicks: number }[];
  onUpdate: (c: Campaign, p: Partial<Campaign>) => void;
  onPay: (c: Campaign, k: "initial" | "renewal" | "topup", clicks?: number) => void;
}) {
  const st = effectiveStatus(c);
  const left = daysLeft(c.ends_at);
  const [topup, setTopup] = useState(MIN_CPC_CLICKS * 5);
  const max = Math.max(1, ...stats.map((s) => s.impressions));
  const ctr = c.impressions ? ((c.clicks / c.impressions) * 100).toFixed(1) + "%" : "—";
  return (
    <article className="grid gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-[160px_minmax(0,1fr)]">
      {c.image_url ? (
        <img src={c.image_url} alt="" className="aspect-[3/2] w-full rounded object-cover" />
      ) : (
        <div className="aspect-[3/2] rounded bg-muted" />
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${st === "active" ? "bg-food/20 text-food" : "bg-muted text-muted-foreground"}`}
          >
            {statusText[st]}
          </span>
          <span className="text-xs text-muted-foreground">
            {pkgName} · {billingLabels[c.billing_model].label}
          </span>
        </div>
        <h3 className="mt-2 truncate text-xl">{c.title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Starts {fmt(c.starts_at)} · Ends {fmt(c.ends_at)}
          {c.billing_model === "cpc" ? ` · ${c.clicks_used}/${c.click_budget} clicks used` : ""}
        </p>
        {c.admin_note && (
          <p className="mt-1 text-xs text-destructive">Note from TravelogueX: {c.admin_note}</p>
        )}
        {st === "active" && left !== null && left <= 7 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-primary">
            <AlertTriangle className="h-3.5 w-3.5" /> Ends in {left} day{left === 1 ? "" : "s"}.{" "}
            {c.auto_renew ? "Set to renew automatically." : "Renew to keep it live."}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
          <span>
            <BarChart3 className="mr-1 inline h-4 w-4 text-primary" />
            {c.impressions} impressions
          </span>
          <span>{c.clicks} clicks</span>
          <span>CTR {ctr}</span>
        </div>
        {stats.length > 0 && (
          <div
            className="mt-3 flex h-12 items-end gap-0.5"
            aria-label="Daily impressions, last 30 days"
          >
            {stats
              .sort((a, b) => a.day.localeCompare(b.day))
              .map((s) => (
                <span
                  key={s.day}
                  title={`${s.day}: ${s.impressions} impressions, ${s.clicks} clicks`}
                  className="w-2 rounded-t bg-primary/70"
                  style={{ height: `${(s.impressions / max) * 100}%` }}
                />
              ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {st === "pending_payment" && (
            <Button
              size="sm"
              onClick={() => onPay(c, "initial", c.billing_model === "cpc" ? topup : 0)}
            >
              Pay and publish
            </Button>
          )}
          {(st === "active" || st === "expired") && c.billing_model !== "cpc" && (
            <Button size="sm" variant="outline" onClick={() => onPay(c, "renewal")}>
              {st === "expired" ? "Renew and reactivate" : "Extend now"}
            </Button>
          )}
          {c.billing_model === "cpc" && st !== "cancelled" && st !== "suspended" && (
            <span className="flex items-center gap-2">
              <Input
                type="number"
                min={MIN_CPC_CLICKS}
                step={100}
                value={topup}
                onChange={(e) => setTopup(Number(e.target.value) || 0)}
                className="h-8 w-24"
                aria-label="Clicks to add"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => onPay(c, st === "pending_payment" ? "initial" : "topup", topup)}
              >
                Add clicks
              </Button>
            </span>
          )}
          {st === "active" && (
            <Button size="sm" variant="ghost" onClick={() => onUpdate(c, { status: "paused" })}>
              Pause
            </Button>
          )}
          {st === "paused" && (
            <Button size="sm" variant="ghost" onClick={() => onUpdate(c, { status: "active" })}>
              Resume
            </Button>
          )}
          {["active", "paused", "pending_payment"].includes(st) && (
            <Button size="sm" variant="ghost" onClick={() => onUpdate(c, { status: "cancelled" })}>
              Cancel
            </Button>
          )}
          {(c.billing_model === "monthly" || c.billing_model === "annual") &&
            ["active", "paused"].includes(st) && (
              <label className="ml-auto flex items-center gap-2 text-xs">
                <Switch
                  checked={c.auto_renew}
                  onCheckedChange={(v) => onUpdate(c, { auto_renew: v })}
                />{" "}
                Auto-renew
              </label>
            )}
        </div>
      </div>
    </article>
  );
}
