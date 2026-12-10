import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck, Clock, Copy, ExternalLink, Handshake, Link2, Loader2, Megaphone, MousePointerClick, Pencil, Plus,
  Trash2, TrendingUp, Users, Wallet,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MemberAvatar from "@/components/MemberAvatar";
import SocialIcon from "@/components/SocialIcon";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { BOOKING_PARTNERS } from "@/lib/affiliates";
import { formatMoney } from "@/lib/consultancyPricing";
import {
  COBRANDING_BONUS_PCT, COMMUNITY_MEMBER_WEIGHT, CREATOR_TIERS, SOCIAL_PLATFORMS, creatorLinks, formatFollowers,
  getSocialPlatform, type SocialPlatformId,
} from "@/lib/creatorProgram";
import {
  useCreatorProfile, useDeleteSocialAccount, useJoinCreatorProgram, useMyCommissions, useMyCreatorStats,
  useSaveSocialAccount, useSocialAccounts, useUpdateCreatorProfile, type SocialAccount,
} from "@/hooks/useCreator";

interface Props {
  member: { id: string; full_name: string; avatar_url: string | null; profile_category: string };
  onMemberUpdated: (patch: { avatar_url: string }) => void;
  goTo: (section: "profile" | "wallet" | "groups") => void;
}

const zar = (n: number | null | undefined) => formatMoney(Number(n ?? 0), "ZAR");

const copy = async (text: string, what = "Link") => {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: `${what} copied` });
  } catch {
    toast({ title: "Copy this link", description: text });
  }
};

const CopyRow = ({ label, url }: { label: string; url: string }) => (
  <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
    <div className="min-w-0 flex-1">
      <p className="text-xs font-semibold text-foreground">{label}</p>
      <p className="truncate text-[11px] text-muted-foreground">{url}</p>
    </div>
    <Button type="button" size="sm" variant="outline" className="h-8 shrink-0" onClick={() => copy(url)} aria-label={`Copy ${label} link`}>
      <Copy className="h-3.5 w-3.5" />
    </Button>
  </div>
);

const statusStyle: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-600 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
};
const sourceLabel: Record<string, string> = {
  travelpayouts: "Partner bookings",
  subscription: "Premium membership",
  priority_listing: "Priority listing",
  adjustment: "Adjustment",
};

// ------------------------------------------------------------------ social accounts editor

const emptyForm = { platform: "instagram" as SocialPlatformId, handle: "", url: "", followers: "" };

/**
 * "creator": Travel Bloggers, with follower counts checked by an admin for their tier.
 * "pages": every other portal lists the social pages it uses; follower counts are optional.
 */
export const SocialAccountsCard = ({ memberId, variant = "creator" }: { memberId: string; variant?: "creator" | "pages" }) => {
  const isPages = variant === "pages";
  const { data: accounts = [] } = useSocialAccounts(memberId);
  const save = useSaveSocialAccount();
  const remove = useDeleteSocialAccount();
  const [editing, setEditing] = useState<SocialAccount | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [open, setOpen] = useState(false);

  const startEdit = (a: SocialAccount) => {
    setEditing(a);
    setForm({ platform: a.platform as SocialPlatformId, handle: a.handle, url: a.url, followers: String(a.followers) });
    setOpen(true);
  };
  const reset = () => { setEditing(null); setForm(emptyForm); setOpen(false); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const followers = Number(form.followers.replace(/[\s,]/g, "") || (isPages ? "0" : ""));
    if (!form.handle.trim()) return toast({ title: "Add your handle or channel name", variant: "destructive" });
    if (!Number.isFinite(followers) || followers < 0) return toast({ title: "Followers must be a number", variant: "destructive" });
    let url = form.url.trim();
    const p = getSocialPlatform(form.platform);
    if (!url && p.prefix) url = p.prefix + form.handle.trim().replace(/^@/, "");
    if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
    save.mutate({ id: editing?.id, member_id: memberId, platform: form.platform, handle: form.handle, url, followers }, { onSuccess: reset });
  };

  const total = accounts.reduce((s, a) => s + a.followers, 0);
  const verified = accounts.filter((a) => a.verified).reduce((s, a) => s + a.followers, 0);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="font-display text-lg flex items-center justify-between gap-2">
          <span className="flex items-center gap-2"><Users className="h-4 w-4 text-accent" /> {isPages ? "Your social media pages" : "Social media following"}</span>
          {!isPages && (
            <span className="text-xs font-body font-normal text-muted-foreground">
              {formatFollowers(verified)} verified of {formatFollowers(total)}
            </span>
          )}
        </CardTitle>
        {isPages ? (
          <p className="text-xs text-muted-foreground font-body">
            Add the pages you use (Instagram, Facebook, TikTok, YouTube, LinkedIn, website…). They show as icons on your member card and
            public profile, and visitors can tap an icon to go straight to your page.
          </p>
        ) : (
        <p className="text-xs text-muted-foreground font-body">
          These show as icons on your member card and public profile. An admin checks each count against your page; only verified followers count toward your tier.
          Changing a count sends it back for checking.
        </p>
        )}
      </CardHeader>
      <CardContent className="space-y-3 font-body">
        {accounts.length === 0 && !open && (
          <p className="text-sm text-muted-foreground">{isPages ? "No pages yet. Add the ones your customers follow." : "No platforms yet. Add the ones where you post travel content."}</p>
        )}
        <ul className="space-y-2">
          {accounts.map((a) => {
            const p = getSocialPlatform(a.platform);
            return (
              <li key={a.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: p.color, color: a.platform === "snapchat" ? "#111111" : "#FFFFFF" }}>
                  <SocialIcon platform={a.platform} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{p.label} <span className="font-normal text-muted-foreground">{a.handle}</span></p>
                  <p className="text-xs text-muted-foreground">
                    {isPages ? (a.followers > 0 ? `${a.followers.toLocaleString()} followers` : "Shown on your card and profile") : <>{a.followers.toLocaleString()} followers ·{" "}
                    {a.verified
                      ? <span className="inline-flex items-center gap-0.5 text-emerald-600"><BadgeCheck className="h-3 w-3" /> verified</span>
                      : <span className="inline-flex items-center gap-0.5 text-amber-600"><Clock className="h-3 w-3" /> waiting for check</span>}</>}
                  </p>
                </div>
                {a.url && (
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-accent" aria-label={`Open ${p.label}`}>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                )}
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => startEdit(a)} aria-label={`Edit ${p.label}`}><Pencil className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-destructive" onClick={() => remove.mutate(a.id)} aria-label={`Remove ${p.label}`}><Trash2 className="h-3.5 w-3.5" /></Button>
              </li>
            );
          })}
        </ul>

        {open ? (
          <form onSubmit={submit} className="grid gap-3 rounded-lg border border-accent/30 bg-accent/5 p-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Platform</Label>
              <Select value={form.platform} onValueChange={(v) => setForm({ ...form, platform: v as SocialPlatformId })} disabled={!!editing}>
                <SelectTrigger aria-label="Platform"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-popover z-50">
                  {SOCIAL_PLATFORMS.map((p) => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Handle or channel name</Label>
              <Input value={form.handle} onChange={(e) => setForm({ ...form, handle: e.target.value })} placeholder="@yourname" maxLength={80} />
            </div>
            <div>
              <Label className="text-xs">Followers / subscribers{isPages ? " (optional)" : ""}</Label>
              <Input inputMode="numeric" value={form.followers} onChange={(e) => setForm({ ...form, followers: e.target.value })} placeholder="e.g. 25000" />
            </div>
            <div>
              <Label className="text-xs">Profile link (optional)</Label>
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
            </div>
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit" disabled={save.isPending} className="bg-accent text-accent-foreground hover:bg-gold-dark">
                {save.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}{editing ? "Save changes" : "Add platform"}
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>
            </div>
          </form>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setOpen(true)}><Plus className="mr-1 h-4 w-4" /> Add a platform</Button>
        )}
      </CardContent>
    </Card>
  );
};

// ------------------------------------------------------------------ main tab

const CreatorStudioTab = ({ member, onMemberUpdated, goTo }: Props) => {
  const isBlogger = member.profile_category === "travel_blogger";
  const { data: profile, isLoading: profileLoading } = useCreatorProfile(member.id);
  const joined = !!profile;
  const { data: stats } = useMyCreatorStats(joined);
  const { data: commissions = [] } = useMyCommissions(member.id, joined);
  const join = useJoinCreatorProgram();
  const update = useUpdateCreatorProfile();

  const [code, setCode] = useState("");
  const [brand, setBrand] = useState("");
  const [niche, setNiche] = useState("");
  const [cobranding, setCobranding] = useState(false);
  useEffect(() => {
    if (!profile) return;
    setBrand(profile.brand_name);
    setNiche(profile.niche);
    setCobranding(profile.cobranding);
  }, [profile]);

  const links = useMemo(() => (profile ? creatorLinks(profile.referral_code) : null), [profile]);
  const initials = member.full_name?.split(" ").map((n) => n[0]).join("").slice(0, 2) || "?";

  if (!isBlogger && !joined) {
    return (
      <Card>
        <CardContent className="p-6 font-body">
          <Megaphone className="h-6 w-6 text-accent" />
          <p className="mt-2 font-semibold text-foreground">Creator Studio is for the Travel Blogger portal</p>
          <p className="mt-1 text-sm text-muted-foreground">
            If you publish travel content on social media or a blog, switch your profile category to Travel Blogger to get your own referral links and earn a share of the bookings you inspire.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={() => goTo("profile")} className="bg-accent text-accent-foreground hover:bg-gold-dark">Change my portal</Button>
            <Link to="/portals#bloggers"><Button variant="outline">How the programme works</Button></Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (profileLoading) return <p className="py-8 text-center text-sm text-muted-foreground font-body">Loading Creator Studio…</p>;

  if (!joined) {
    return (
      <Card className="border-accent/40">
        <CardContent className="space-y-4 p-6 font-body">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Partner programme</p>
            <h3 className="mt-1 font-display text-2xl font-bold text-foreground">Turn your audience into income</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Get your own referral code and links. You earn {CREATOR_TIERS[0].basePct}% to {CREATOR_TIERS[3].basePct + COBRANDING_BONUS_PCT}% of the commission
              from bookings through your links, and of Premium and priority listings bought by members you bring in. It's free.
            </p>
          </div>
          <div className="max-w-sm">
            <Label className="text-xs">Choose your code (optional)</Label>
            <Input value={code} onChange={(e) => setCode(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="e.g. wanderwithana" maxLength={20} />
            <p className="mt-1 text-[11px] text-muted-foreground">Letters, numbers and _ only. Leave empty and we'll make one from your name.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => join.mutate(code || undefined)} disabled={join.isPending} className="bg-accent text-accent-foreground hover:bg-gold-dark">
              {join.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Join the partner programme
            </Button>
            <Link to="/portals#bloggers"><Button variant="outline">Read the terms and tiers</Button></Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  const tier = CREATOR_TIERS[(stats?.tier ?? 1) - 1];
  const next = CREATOR_TIERS[stats?.tier ?? 1];
  const reachPct = next ? Math.min(100, ((stats?.reach ?? 0) / next.minReach) * 100) : 100;
  const revenuePct = next ? (next.minRevenue90d === 0 ? 100 : Math.min(100, ((stats?.revenue_90d ?? 0) / next.minRevenue90d) * 100)) : 100;
  const clicksByPartner = Object.entries(stats?.clicks_by_partner ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6 font-body">
      {profile.status !== "active" && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          Your partner account is {profile.status}. Your links still work for visitors, but new clicks and referrals are not credited. Contact TravelogueX for help.
        </div>
      )}

      {/* Creator profile */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg">Creator profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-5 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-2">
            <MemberAvatar
              currentUrl={member.avatar_url}
              memberId={member.id}
              fallbackInitials={initials}
              size="lg"
              editable
              onUploaded={async (url) => {
                await supabase.from("members").update({ avatar_url: url }).eq("id", member.id);
                onMemberUpdated({ avatar_url: url });
                toast({ title: "Photo updated" });
              }}
            />
            <p className="text-[11px] text-muted-foreground">Tap to change photo</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Brand or channel name</Label>
              <Input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={80} placeholder="Wander with Ana" />
            </div>
            <div>
              <Label className="text-xs">Your travel niche</Label>
              <Input value={niche} onChange={(e) => setNiche(e.target.value)} maxLength={120} placeholder="Budget Africa, family road trips…" />
            </div>
            <div className="sm:col-span-2 flex items-start gap-3 rounded-lg border border-border p-3">
              <Switch checked={cobranding} onCheckedChange={setCobranding} id="cobranding" />
              <label htmlFor="cobranding" className="text-sm">
                <span className="flex items-center gap-1 font-semibold text-foreground"><Handshake className="h-4 w-4 text-accent" /> Co-brand with TravelogueX (+{COBRANDING_BONUS_PCT}% share)</span>
                <span className="block text-xs text-muted-foreground">
                  You show the TravelogueX Partner badge and your TravelogueX link in your bio. We show you as an official partner on your profile.
                </span>
              </label>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <Button
                onClick={() => update.mutate({ memberId: member.id, brand_name: brand, niche, cobranding })}
                disabled={update.isPending}
                className="bg-accent text-accent-foreground hover:bg-gold-dark"
              >
                {update.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save
              </Button>
              <span className="text-xs text-muted-foreground">
                Your code: <button type="button" className="font-mono font-semibold text-foreground underline decoration-dotted" onClick={() => copy(profile.referral_code, "Code")}>{profile.referral_code}</button>
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tier and numbers */}
      <Card className="border-accent/40">
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-accent" /> {tier.name} tier</span>
            <span className="text-2xl text-accent">{stats?.share_pct ?? tier.basePct}% <span className="text-xs font-body font-normal text-muted-foreground">your share</span></span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { label: "Verified followers", value: formatFollowers(stats?.verified_followers ?? 0), icon: BadgeCheck },
              { label: "Members you brought", value: String(stats?.community_members ?? 0), icon: Users },
              { label: "Link clicks (30 days)", value: String(stats?.clicks_30d ?? 0), icon: MousePointerClick },
              { label: "Pending earnings", value: zar(stats?.pending_earnings), icon: Clock },
              { label: "Paid to wallet", value: zar(stats?.approved_earnings), icon: Wallet },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-lg border border-border bg-card p-3 text-center">
                <Icon className="mx-auto h-4 w-4 text-accent" />
                <p className="mt-1 font-display text-lg font-bold text-foreground">{value}</p>
                <p className="text-[11px] text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>

          {next ? (
            <div className="space-y-3 rounded-lg bg-muted/50 p-3">
              <p className="text-sm font-semibold text-foreground">Next: {next.name} ({next.basePct}%{cobranding ? ` + ${COBRANDING_BONUS_PCT}%` : ""})</p>
              <div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Reach {formatFollowers(stats?.reach ?? 0)} of {formatFollowers(next.minReach)}</span>
                  <span>{Math.round(reachPct)}%</span>
                </div>
                <Progress value={reachPct} className="mt-1 h-2" />
              </div>
              <div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Income brought in (90 days) {zar(stats?.revenue_90d)} of {zar(next.minRevenue90d)}</span>
                  <span>{Math.round(revenuePct)}%</span>
                </div>
                <Progress value={revenuePct} className="mt-1 h-2" />
              </div>
              <p className="text-[11px] text-muted-foreground">
                Reach = verified followers + {COMMUNITY_MEMBER_WEIGHT} per member you bring onto TravelogueX. You need both the reach and the income for a tier.
                {(stats?.unverified_followers ?? 0) > 0 && ` ${formatFollowers(stats!.unverified_followers)} followers are waiting to be verified.`}
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">You're in the top tier. Keep your income above {zar(tier.minRevenue90d)} per 90 days to stay here.</p>
          )}
        </CardContent>
      </Card>

      <SocialAccountsCard memberId={member.id} />

      {/* Links */}
      {links && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2"><Link2 className="h-4 w-4 text-accent" /> Your links</CardTitle>
            <p className="text-xs text-muted-foreground">
              Anyone who opens one of these links is remembered as your visitor for 30 days, so their later bookings and sign-ups count for you too.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-2 md:grid-cols-2">
              <CopyRow label="TravelogueX home" url={links.home} />
              <CopyRow label="Join TravelogueX" url={links.register} />
              <CopyRow label="Premium membership" url={links.subscribe} />
              <CopyRow label="AI Trip Builder" url={links.aiBuilder} />
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Booking links</p>
              <div className="grid gap-2 md:grid-cols-2">
                {BOOKING_PARTNERS.map((p) => (
                  <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <span className="h-6 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-foreground">{p.name} <span className="font-normal text-muted-foreground">· {p.category}</span></p>
                      <p className="truncate text-[11px] text-muted-foreground">{links.partner(p.id)}</p>
                    </div>
                    {clicksByPartner.find(([id]) => id === p.id) && (
                      <Badge variant="secondary" className="text-[10px]">{stats?.clicks_by_partner[p.id]} clicks</Badge>
                    )}
                    <Button type="button" size="sm" variant="outline" className="h-8 shrink-0" onClick={() => copy(links.partner(p.id))} aria-label={`Copy ${p.name} link`}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Tip: share a trip you documented with <span className="font-mono">?ref={profile.referral_code}</span> on the end of its address, and host a community group chat so followers gather here. Members who join your group count as your community.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => goTo("groups")}><Users className="mr-1 h-4 w-4" /> Host a group chat</Button>
              <Link to="/trip/new"><Button variant="outline" size="sm"><Plus className="mr-1 h-4 w-4" /> Document a trip</Button></Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Earnings */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="font-display text-lg flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2"><Wallet className="h-4 w-4 text-accent" /> Earnings</span>
            <Button size="sm" variant="outline" onClick={() => goTo("wallet")}>Open wallet</Button>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Partner commissions are confirmed by the booking partner after the trip, then approved and paid into your wallet. Amounts in ZAR.
          </p>
        </CardHeader>
        <CardContent>
          {commissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No earnings yet. Share your links to get started.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="py-2">Date</th><th>From</th><th className="text-right">Income</th><th className="text-right">Share</th><th className="text-right">You earn</th><th className="text-right">Status</th></tr>
                </thead>
                <tbody>
                  {commissions.map((c) => (
                    <tr key={c.id} className="border-t border-border">
                      <td className="py-2 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</td>
                      <td className="text-xs">{sourceLabel[c.source] ?? c.source}{c.partner ? ` · ${c.partner}` : ""}</td>
                      <td className="text-right text-xs">{zar(c.gross_amount)}</td>
                      <td className="text-right text-xs">{Number(c.share_pct)}%</td>
                      <td className="text-right font-semibold">{zar(c.creator_amount)}</td>
                      <td className="text-right"><Badge variant="outline" className={`text-[10px] ${statusStyle[c.status]}`}>{c.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default CreatorStudioTab;
