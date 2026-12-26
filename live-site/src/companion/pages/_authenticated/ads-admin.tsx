import { createFileRoute } from "@/companion/router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PortalShell } from "@/companion/components/ads/PortalShell";
import { useSessionUser } from "@/companion/components/ads/usePortal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  daysLeft,
  effectiveStatus,
  money,
  type AdPackage,
  type AdPlacement,
  type CampaignStatus,
} from "@/companion/lib/ads";

export const Route = createFileRoute("/_authenticated/ads-admin")({
  head: () => ({ meta: [{ title: "Advertising admin — TravelogueX" }] }),
  component: AdsAdmin,
});

const tabs = [
  "Overview",
  "Campaigns",
  "Advertisers",
  "Packages",
  "Placements",
  "Payments",
  "Settings",
] as const;

function AdsAdmin() {
  const { data: me, isLoading } = useSessionUser();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview");
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["ads-admin"],
    enabled: Boolean(me?.isAdmin),
    queryFn: async () => {
      const [c, a, p, pl, pay, s] = await Promise.all([
        supabase.from("campaigns").select("*").order("created_at", { ascending: false }),
        supabase.from("advertisers").select("*").order("created_at", { ascending: false }),
        supabase.from("ad_packages").select("*").order("sort"),
        supabase.from("ad_placements").select("*").order("sort"),
        supabase.from("ad_payments").select("*").order("created_at", { ascending: false }),
        supabase.from("ad_settings").select("*").eq("id", 1).single(),
      ]);
      return {
        campaigns: c.data ?? [],
        advertisers: a.data ?? [],
        packages: p.data ?? [],
        placements: pl.data ?? [],
        payments: pay.data ?? [],
        settings: s.data,
      };
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["ads-admin"] });
  if (isLoading)
    return (
      <PortalShell>
        <p>Loading…</p>
      </PortalShell>
    );
  if (!me?.isAdmin)
    return (
      <PortalShell>
        <h1 className="text-2xl">Admins only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This area is for the TravelogueX owner.
        </p>
      </PortalShell>
    );
  const d = data;
  const revenue = (d?.payments ?? [])
    .filter((p) => p.status === "succeeded")
    .reduce((a, p) => a + p.amount_cents, 0);
  const mrr = (d?.campaigns ?? [])
    .filter((c) => effectiveStatus(c) === "active")
    .reduce((a, c) => {
      const pk = d?.packages.find((p) => p.id === c.package_id);
      if (!pk) return a;
      return (
        a +
        (c.billing_model === "monthly"
          ? pk.monthly_cents
          : c.billing_model === "annual"
            ? pk.annual_cents / 12
            : 0)
      );
    }, 0);
  const advName = (id: string) => d?.advertisers.find((a) => a.id === id)?.company_name ?? "—";

  async function setStatus(id: string, status: CampaignStatus) {
    const note = status === "suspended" ? (prompt("Reason shown to the advertiser") ?? "") : "";
    const { error } = await supabase.rpc("admin_set_campaign_status", {
      p_campaign: id,
      p_status: status,
      p_note: note,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Campaign updated");
      void refresh();
    }
  }

  return (
    <PortalShell>
      <h1 className="text-3xl font-bold">Advertising admin</h1>
      <div className="mt-4 flex gap-1 overflow-x-auto border-b border-border pb-2" role="tablist">
        {tabs.map((t) => (
          <Button
            key={t}
            size="sm"
            role="tab"
            aria-selected={tab === t}
            variant={tab === t ? "secondary" : "ghost"}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      {tab === "Overview" && d && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Total revenue", money(revenue)],
            ["Monthly recurring", money(Math.round(mrr))],
            ["Live campaigns", d.campaigns.filter((c) => effectiveStatus(c) === "active").length],
            ["Advertisers", d.advertisers.length],
            [
              "Expiring in 7 days",
              d.campaigns.filter(
                (c) => effectiveStatus(c) === "active" && (daysLeft(c.ends_at) ?? 99) <= 7,
              ).length,
            ],
            [
              "Auto-renew on",
              d.campaigns.filter((c) => c.auto_renew && effectiveStatus(c) === "active").length,
            ],
            ["Impressions", d.campaigns.reduce((a, c) => a + c.impressions, 0)],
            ["Clicks", d.campaigns.reduce((a, c) => a + c.clicks, 0)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs text-muted-foreground">{k}</p>
              <p className="mt-1 text-2xl font-bold">{v}</p>
            </div>
          ))}
        </div>
      )}
      {tab === "Campaigns" && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-3">Ad</th>
                <th className="p-3">Advertiser</th>
                <th className="p-3">Placement</th>
                <th className="p-3">Billing</th>
                <th className="p-3">Status</th>
                <th className="p-3">Ends</th>
                <th className="p-3">Impr. / clicks</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {(d?.campaigns ?? []).map((c) => {
                const st = effectiveStatus(c);
                return (
                  <tr key={c.id} className="border-t border-border">
                    <td className="p-3">{c.title}</td>
                    <td className="p-3">{advName(c.advertiser_id)}</td>
                    <td className="p-3">{c.placement_key}</td>
                    <td className="p-3">{c.billing_model}</td>
                    <td className="p-3">{st}</td>
                    <td className="p-3">
                      {c.ends_at ? new Date(c.ends_at).toLocaleDateString("en-GB") : "—"}
                    </td>
                    <td className="p-3">
                      {c.impressions} / {c.clicks}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {st !== "suspended" ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setStatus(c.id, "suspended")}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => setStatus(c.id, "active")}>
                          Reinstate
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setStatus(c.id, "payment_failed")}
                      >
                        Mark payment failed
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {tab === "Advertisers" && (
        <div className="mt-6 grid gap-3">
          {(d?.advertisers ?? []).map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-card p-4 text-sm">
              <strong>{a.company_name}</strong> · {a.category} · {a.country} · {a.contact_email} ·{" "}
              {a.website}
              <span className="ml-2 text-muted-foreground">
                {(d?.campaigns ?? []).filter((c) => c.advertiser_id === a.id).length} campaigns
              </span>
            </div>
          ))}
          {!d?.advertisers.length && (
            <p className="text-sm text-muted-foreground">No advertisers yet.</p>
          )}
        </div>
      )}
      {tab === "Packages" && (
        <div className="mt-6 grid gap-4">
          {(d?.packages ?? []).map((p) => (
            <PackageEditor key={p.id} p={p} onSaved={refresh} />
          ))}
        </div>
      )}
      {tab === "Placements" && (
        <div className="mt-6 grid gap-4">
          {(d?.placements ?? []).map((p) => (
            <PlacementEditor key={p.key} p={p} onSaved={refresh} />
          ))}
        </div>
      )}
      {tab === "Payments" && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-card text-left text-xs text-muted-foreground">
              <tr>
                <th className="p-3">Invoice</th>
                <th className="p-3">Date</th>
                <th className="p-3">Item</th>
                <th className="p-3">Type</th>
                <th className="p-3">Amount</th>
                <th className="p-3">Provider</th>
              </tr>
            </thead>
            <tbody>
              {(d?.payments ?? []).map((p) => (
                <tr key={p.id} className="border-t border-border">
                  <td className="p-3">TX-{String(p.invoice_number).padStart(5, "0")}</td>
                  <td className="p-3">{new Date(p.created_at).toLocaleDateString("en-GB")}</td>
                  <td className="p-3">{p.description}</td>
                  <td className="p-3">{p.kind}</td>
                  <td className="p-3">{money(p.amount_cents, p.currency)}</td>
                  <td className="p-3">{p.provider}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tab === "Settings" && d?.settings && (
        <div className="mt-6 max-w-xl rounded-lg border border-border bg-card p-5 text-sm">
          <label className="flex items-center justify-between gap-4">
            Test payments (admins only: activate ads without charging a card)
            <Switch
              checked={d.settings.test_payments_enabled}
              onCheckedChange={async (v) => {
                const { error } = await supabase
                  .from("ad_settings")
                  .update({ test_payments_enabled: v })
                  .eq("id", 1);
                if (error) toast.error(error.message);
                else void refresh();
              }}
            />
          </label>
          <p className="mt-3 text-muted-foreground">
            Payment provider: not connected yet. Once connected, real card payments, recurring
            renewals and failed-payment suspension run automatically, and test payments should be
            switched off.
          </p>
        </div>
      )}
    </PortalShell>
  );
}

function PackageEditor({ p, onSaved }: { p: AdPackage; onSaved: () => void }) {
  const [f, setF] = useState({
    name: p.name,
    monthly: p.monthly_cents / 100,
    annual: p.annual_cents / 100,
    weekly: p.weekly_cents / 100,
    cpc: p.cpc_cents / 100,
    active: p.active,
  });
  async function save() {
    const { error } = await supabase
      .from("ad_packages")
      .update({
        name: f.name,
        monthly_cents: Math.round(f.monthly * 100),
        annual_cents: Math.round(f.annual * 100),
        weekly_cents: Math.round(f.weekly * 100),
        cpc_cents: Math.round(f.cpc * 100),
        active: f.active,
      })
      .eq("id", p.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Package saved");
      onSaved();
    }
  }
  const num = (k: "monthly" | "annual" | "weekly" | "cpc", label: string) => (
    <label className="text-xs">
      {label}
      <Input
        type="number"
        min={0}
        step="0.01"
        value={f[k]}
        onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })}
      />
    </label>
  );
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-6">
      <label className="text-xs sm:col-span-2">
        {p.tier} name
        <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      </label>
      {num("monthly", "€ / month")}
      {num("annual", "€ / year")}
      {num("weekly", "€ / week")}
      {num("cpc", "€ / click")}
      <label className="flex items-center gap-2 text-xs">
        <Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} /> On sale
      </label>
      <div className="sm:col-span-5">
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

function PlacementEditor({ p, onSaved }: { p: AdPlacement; onSaved: () => void }) {
  const [slots, setSlots] = useState(p.max_slots);
  const [sections, setSections] = useState(p.sections.join(", "));
  const [active, setActive] = useState(p.active);
  async function save() {
    const { error } = await supabase
      .from("ad_placements")
      .update({
        max_slots: Math.max(1, slots),
        sections: sections
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        active,
      })
      .eq("key", p.key);
    if (error) toast.error(error.message);
    else {
      toast.success("Placement saved");
      onSaved();
    }
  }
  return (
    <div className="grid items-end gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)_auto_auto]">
      <div>
        <strong>{p.name}</strong>
        <p className="text-xs text-muted-foreground">{p.description}</p>
      </div>
      <label className="text-xs">
        Max ads at once
        <Input
          type="number"
          min={1}
          value={slots}
          onChange={(e) => setSlots(Number(e.target.value))}
        />
      </label>
      <label className="text-xs">
        Pages (home, food, subscription, advertise)
        <Input value={sections} onChange={(e) => setSections(e.target.value)} />
      </label>
      <label className="flex items-center gap-2 text-xs">
        <Switch checked={active} onCheckedChange={setActive} /> Active
      </label>
      <Button size="sm" onClick={save}>
        Save
      </Button>
    </div>
  );
}
