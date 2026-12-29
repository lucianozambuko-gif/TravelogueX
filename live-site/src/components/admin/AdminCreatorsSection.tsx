import { Fragment, useMemo, useState } from "react";
import { BadgeCheck, Check, ExternalLink, Info, Loader2, Megaphone, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BOOKING_PARTNERS } from "@/lib/affiliates";
import { formatMoney } from "@/lib/consultancyPricing";
import { formatFollowers, getSocialPlatform } from "@/lib/creatorProgram";
import {
  useAdminCommissions, useAdminCreators, useAdminSocialAccounts, useCreatorPartnerLinks, useDecideCommission,
  useRecordCommission, useSetCreatorStatus, useSetPartnerLink, useVerifySocialAccount, type Commission, type CreatorProfile,
} from "@/hooks/useCreator";

const zar = (n: number) => formatMoney(Number(n), "ZAR");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Per-blogger Travelpayouts links with sub_id = their code (optional). */
const PartnerLinksEditor = ({ creatorId, code }: { creatorId: string; code: string }) => {
  const { data: saved = {}, refetch } = useCreatorPartnerLinks(creatorId);
  const setLink = useSetPartnerLink();
  const [draft, setDraft] = useState<Record<string, string>>({});
  return (
    <div className="space-y-2 rounded-lg bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">
        Optional. In Travelpayouts, create a partner link for each brand with SubID <span className="font-mono font-semibold">{code}</span> and paste it here.
        Then Travelpayouts reports this blogger's bookings separately (Reports → Performance → group by SubID). Without it, their visitors use the normal TravelogueX links and you rely on the click log.
      </p>
      {BOOKING_PARTNERS.map((p) => {
        const value = draft[p.id] ?? saved[p.id] ?? "";
        return (
          <div key={p.id} className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-xs font-semibold">{p.name}</span>
            <Input className="h-8 text-xs" value={value} placeholder="https://… (sub_id link)" onChange={(e) => setDraft({ ...draft, [p.id]: e.target.value })} />
            <Button
              size="sm" variant="outline" className="h-8"
              disabled={setLink.isPending || value === (saved[p.id] ?? "")}
              onClick={() => setLink.mutate({ creator: creatorId, partner: p.id, url: value }, { onSuccess: () => refetch() })}
            >
              Save
            </Button>
          </div>
        );
      })}
    </div>
  );
};

export default function AdminCreatorsSection() {
  const { data: creators = [], isLoading } = useAdminCreators();
  const { data: commissions = [] } = useAdminCommissions();
  const { data: socials = [] } = useAdminSocialAccounts(true);
  const setStatus = useSetCreatorStatus();
  const verify = useVerifySocialAccount();
  const record = useRecordCommission();
  const decide = useDecideCommission();
  const [openLinks, setOpenLinks] = useState<string | null>(null);
  const [form, setForm] = useState({ creator_id: "", source: "adjustment" as Commission["source"], partner: "klook", gross: "", reference: "", description: "" });
  const [followerEdits, setFollowerEdits] = useState<Record<string, string>>({});

  const nameOf = useMemo(() => Object.fromEntries(creators.map((c) => [c.member_id, c.full_name])), [creators]);
  const pendingSocial = socials.filter((s) => !s.verified);
  const pending = commissions.filter((c) => c.status === "pending");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const gross = Number(form.gross.replace(/[\s,]/g, ""));
    if (!form.creator_id || !(gross > 0)) return;
    record.mutate(
      {
        creator_id: form.creator_id,
        source: form.source,
        partner: form.source === "travelpayouts" ? form.partner : "",
        description: form.description.trim(),
        gross_amount: gross,
        reference: form.reference.trim(),
      },
      { onSuccess: () => setForm({ ...form, gross: "", reference: "", description: "" }) },
    );
  };

  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-accent" /></div>;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex gap-3 p-4 text-sm text-muted-foreground">
          <Info className="h-5 w-5 shrink-0 text-accent" />
          <p>
            Each month: 1) verify new follower counts, 2) open Travelpayouts Reports → Performance for last month, group by SubID, and record each blogger's
            confirmed commission in ZAR, 3) approve it. Approving pays the blogger's share into their wallet; they withdraw from there.
            Premium and priority payments by referred members are recorded automatically as pending.
          </p>
        </CardContent>
      </Card>

      {/* Creators */}
      <Card>
        <CardHeader><CardTitle className="font-display text-lg flex items-center gap-2"><Megaphone className="h-4 w-4 text-accent" /> Blogger partners ({creators.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {creators.length === 0 ? <p className="text-sm text-muted-foreground">No bloggers have joined yet.</p> : (
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Blogger</th><th>Code</th><th>Tier</th><th className="text-right">Reach</th><th className="text-right">Income 90d</th><th className="text-right">Clicks 30d</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {creators.map((c) => (
                  <Fragment key={c.member_id}>
                    <tr className="border-t border-border">
                      <td className="py-2"><a href={`/member/${c.member_id}`} target="_blank" rel="noreferrer" className="font-medium hover:text-accent">{c.full_name}</a></td>
                      <td className="font-mono text-xs">{c.referral_code}</td>
                      <td><Badge variant="secondary" className="text-[10px]">{c.info.tier_name} · {c.info.share_pct}% plans</Badge></td>
                      <td className="text-right text-xs">{formatFollowers(c.info.reach)}</td>
                      <td className="text-right text-xs">{zar(c.info.revenue_90d)}</td>
                      <td className="text-right text-xs">{c.clicks_30d}</td>
                      <td>
                        {c.status === "left" ? (
                          <span className="text-xs text-muted-foreground" title="Only the member can rejoin, by agreeing to the terms again">
                            Left {c.left_at ? new Date(c.left_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}
                          </span>
                        ) : (
                        <Select value={c.status} onValueChange={(v) => setStatus.mutate({ creator: c.member_id, status: v as CreatorProfile["status"] })}>
                          <SelectTrigger className="h-8 w-28 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-popover z-50">
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="paused">Paused</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                          </SelectContent>
                        </Select>
                        )}
                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          {c.terms_agreed_at
                            ? `Agreed ${new Date(c.terms_agreed_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                            : "Not agreed yet"}
                        </p>
                      </td>
                      <td className="text-right">
                        <Button size="sm" variant="ghost" className="text-xs" onClick={() => setOpenLinks(openLinks === c.member_id ? null : c.member_id)}>Sub-ID links</Button>
                      </td>
                    </tr>
                    {openLinks === c.member_id && (
                      <tr><td colSpan={8} className="pb-3"><PartnerLinksEditor creatorId={c.member_id} code={c.referral_code} /></td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Follower verification */}
      <Card>
        <CardHeader>
          <CardTitle className="font-display text-lg flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-accent" /> Follower counts to check ({pendingSocial.length})</CardTitle>
          <p className="text-xs text-muted-foreground">Open the profile, compare the count, correct it if needed, then verify. Only verified followers count toward a tier.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendingSocial.length === 0 && <p className="text-sm text-muted-foreground">Nothing waiting.</p>}
          {pendingSocial.map((s) => {
            const p = getSocialPlatform(s.platform);
            const edit = followerEdits[s.id] ?? String(s.followers);
            return (
              <div key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2 text-sm">
                <span className="h-6 w-1.5 rounded-full" style={{ backgroundColor: p.color }} />
                <span className="font-medium">{nameOf[s.member_id] ?? "Member"}</span>
                <span className="text-muted-foreground">{p.label} {s.handle}</span>
                {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="text-accent"><ExternalLink className="h-3.5 w-3.5" /></a>}
                <Input className="ml-auto h-8 w-32 text-xs" inputMode="numeric" value={edit} onChange={(e) => setFollowerEdits({ ...followerEdits, [s.id]: e.target.value })} aria-label="Followers" />
                <Button size="sm" className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white" disabled={verify.isPending}
                  onClick={() => verify.mutate({ id: s.id, verified: true, followers: Number(edit.replace(/[\s,]/g, "")) || 0 })}>
                  <Check className="mr-1 h-3.5 w-3.5" /> Verify
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Record commission */}
      <Card>
        <CardHeader><CardTitle className="font-display text-lg">Record an adjustment or bonus</CardTitle></CardHeader>
        <CardContent>
          <p className="mb-3 text-xs text-muted-foreground">
            Partner bookings no longer need typing in: they arrive from Travelpayouts by themselves and are listed per booking under
            Creator Payouts. Use this only for a bonus or a correction, paid in full to the blogger.
          </p>
          <form onSubmit={submit} className="grid gap-3 md:grid-cols-3">
            <div>
              <Label className="text-xs">Blogger</Label>
              <Select value={form.creator_id} onValueChange={(v) => setForm({ ...form, creator_id: v })}>
                <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  {creators.map((c) => <SelectItem key={c.member_id} value={c.member_id}>{c.full_name} ({c.referral_code})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Type</Label>
              <Select value={form.source} onValueChange={(v) => setForm({ ...form, source: v as Commission["source"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  <SelectItem value="adjustment">Adjustment / bonus (paid in full)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.source === "travelpayouts" && (
              <div>
                <Label className="text-xs">Partner</Label>
                <Select value={form.partner} onValueChange={(v) => setForm({ ...form, partner: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-popover z-50">
                    {BOOKING_PARTNERS.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    <SelectItem value="mixed">Several partners</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs">{form.source === "adjustment" ? "Amount to pay (ZAR)" : "Commission TravelogueX earned (ZAR)"}</Label>
              <Input inputMode="decimal" value={form.gross} onChange={(e) => setForm({ ...form, gross: e.target.value })} placeholder="e.g. 1250.00" />
            </div>
            <div>
              <Label className="text-xs">Reference (unique, e.g. TP-2026-11-klook)</Label>
              <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
            </div>
            <div>
              <Label className="text-xs">Note for the blogger</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="November bookings" />
            </div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={record.isPending || !form.creator_id || !form.gross} className="bg-accent text-accent-foreground hover:bg-gold-dark">
                {record.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Record as pending
              </Button>
              <span className="ml-3 text-xs text-muted-foreground">The blogger's share % is taken from their tier at this moment.</span>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Commissions */}
      <Card>
        <CardHeader><CardTitle className="font-display text-lg">Commissions ({pending.length} pending)</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {commissions.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="py-2">Date</th><th>Blogger</th><th>From</th><th>Reference</th><th className="text-right">Income</th><th className="text-right">Share</th><th className="text-right">Blogger gets</th><th className="text-right">Status</th></tr>
              </thead>
              <tbody>
                {commissions.map((c) => (
                  <tr key={c.id} className="border-t border-border">
                    <td className="py-2 text-xs">{day(c.created_at)}</td>
                    <td className="text-xs">{nameOf[c.creator_id] ?? "—"}</td>
                    <td className="text-xs">{c.source.replace("_", " ")}{c.partner ? ` · ${c.partner}` : ""}</td>
                    <td className="text-xs font-mono">{c.reference || "—"}</td>
                    <td className="text-right text-xs">{zar(c.gross_amount)}</td>
                    <td className="text-right text-xs">{Number(c.share_pct)}%</td>
                    <td className="text-right font-semibold">{zar(c.creator_amount)}</td>
                    <td className="text-right">
                      {c.status === "pending" ? (
                        <span className="inline-flex gap-1">
                          <Button size="sm" className="h-7 bg-emerald-600 px-2 text-white hover:bg-emerald-700" disabled={decide.isPending} onClick={() => decide.mutate({ id: c.id, status: "approved" })} title="Approve and pay to wallet"><Check className="h-3.5 w-3.5" /></Button>
                          <Button size="sm" variant="outline" className="h-7 px-2 text-destructive" disabled={decide.isPending} onClick={() => decide.mutate({ id: c.id, status: "rejected" })} title="Reject"><X className="h-3.5 w-3.5" /></Button>
                        </span>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">{c.status}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
