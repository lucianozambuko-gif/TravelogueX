// Travel Blogger partner programme data. Every write runs through RLS or security-definer
// SQL functions (portals_creator_program migration): a blogger can never verify their own
// following, change their status or create commissions.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";

// The generated types.ts predates these tables and functions, so they are reached untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
export const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw error;
  return data as T;
};

export interface CreatorProfile {
  member_id: string;
  referral_code: string;
  brand_name: string;
  niche: string;
  cobranding: boolean;
  status: "active" | "paused" | "suspended" | "left";
  created_at: string;
  /** Partner terms version the member agreed to (null for members who joined before consent was recorded). */
  terms_version: string | null;
  terms_agreed_at: string | null;
  cobrand_terms_version: string | null;
  cobrand_agreed_at: string | null;
  left_at: string | null;
}

export interface SocialAccount {
  id: string;
  member_id: string;
  platform: string;
  handle: string;
  url: string;
  followers: number;
  verified: boolean;
  verified_at: string | null;
}

export interface CreatorStats {
  verified_followers: number;
  unverified_followers: number;
  community_members: number;
  reach: number;
  revenue_90d: number;
  reach_tier: number;
  revenue_tier: number;
  tier: number;
  tier_name: string;
  base_pct: number;
  cobranding: boolean;
  /** Tier share of plan and listing payments. */
  share_pct: number;
  /** Share of booking commission, the same at every tier. */
  booking_share_pct?: number;
  next_tier_name: string | null;
  next_reach_needed: number | null;
  next_revenue_needed: number | null;
  clicks_30d: number;
  clicks_total: number;
  pending_earnings: number;
  approved_earnings: number;
  clicks_by_partner: Record<string, number>;
}

export interface Commission {
  id: string;
  creator_id: string;
  source: "travelpayouts" | "subscription" | "priority_listing" | "adjustment";
  partner: string;
  description: string;
  gross_amount: number;
  currency: string;
  share_pct: number;
  creator_amount: number;
  status: "pending" | "approved" | "rejected";
  reference: string;
  created_at: string;
  decided_at: string | null;
}

const KEYS = {
  profile: (m?: string) => ["creator-profile", m ?? null],
  stats: ["creator-stats"],
  social: (m?: string) => ["creator-social", m ?? null],
  commissions: (m?: string) => ["creator-commissions", m ?? null],
  isCreator: (u?: string) => ["is-active-creator", u ?? null],
  admin: ["admin-creators"],
  adminCommissions: ["admin-commissions"],
};

const fail = (title: string) => (e: Error) =>
  toast({ title, description: e.message, variant: "destructive" });

// ------------------------------------------------------------------ public

export const useCreatorProfile = (memberId?: string) =>
  useQuery({
    queryKey: KEYS.profile(memberId),
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await db.from("creator_profiles").select("*").eq("member_id", memberId).maybeSingle();
      if (error) throw error;
      return (data ?? null) as CreatorProfile | null;
    },
  });

export const useSocialAccounts = (memberId?: string) =>
  useQuery({
    queryKey: KEYS.social(memberId),
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await db
        .from("creator_social_accounts").select("*").eq("member_id", memberId).order("followers", { ascending: false });
      if (error) throw error;
      return (data ?? []) as SocialAccount[];
    },
  });

/** True for an active partner-programme blogger (they can host and post in groups without Premium). */
export const useIsActiveCreator = () => {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: KEYS.isCreator(user?.id),
    enabled: !!user,
    staleTime: 60_000,
    queryFn: () => rpc<boolean>("is_active_creator").catch(() => false),
  });
  return !!data;
};

export const usePortalCounts = () =>
  useQuery({
    queryKey: ["portal-counts"],
    staleTime: 5 * 60_000,
    queryFn: () => rpc<Record<string, number>>("portal_member_counts").catch(() => ({})),
  });

// ------------------------------------------------------------------ the blogger's own studio

export const useMyCreatorStats = (enabled: boolean) =>
  useQuery({
    queryKey: KEYS.stats,
    enabled,
    queryFn: () => rpc<CreatorStats | null>("my_creator_stats"),
  });

export const useMyCommissions = (memberId?: string, enabled = true) =>
  useQuery({
    queryKey: KEYS.commissions(memberId),
    enabled: !!memberId && enabled,
    queryFn: async () => {
      const { data, error } = await db
        .from("affiliate_commissions").select("*").eq("creator_id", memberId).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return (data ?? []) as Commission[];
    },
  });

const useInvalidateCreator = () => {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["creator-profile"] });
    qc.invalidateQueries({ queryKey: KEYS.stats });
    qc.invalidateQueries({ queryKey: ["creator-social"] });
    qc.invalidateQueries({ queryKey: ["is-active-creator"] });
  };
};

/** Join, rejoin, or confirm the current terms. The points shown on screen are recorded with the agreement. */
export const useJoinCreatorProgram = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: (a: { code?: string; termsVersion: string; summary: string[] }) =>
      rpc<string>("join_creator_program", { _code: a.code?.trim() || null, _terms_version: a.termsVersion, _summary: a.summary }),
    onSuccess: (code) => {
      invalidate();
      toast({ title: "You're in the partner programme", description: `Your referral code is ${code}` });
    },
    onError: fail("Could not join the programme"),
  });
};

export const useUpdateCreatorProfile = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: async (p: { memberId: string; brand_name: string; niche: string }) => {
      const { error } = await db.from("creator_profiles")
        .update({ brand_name: p.brand_name.trim(), niche: p.niche.trim() })
        .eq("member_id", p.memberId);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast({ title: "Creator profile saved" }); },
    onError: fail("Could not save"),
  });
};

/** Turn co-branding on (needs the co-branding agreement) or off. */
export const useSetCobranding = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: (a: { on: boolean; termsVersion?: string; summary?: string[] }) =>
      rpc<void>("set_creator_cobranding", { _on: a.on, _terms_version: a.termsVersion ?? null, _summary: a.summary ?? [] }),
    onSuccess: (_d, a) => {
      invalidate();
      toast({ title: a.on ? "Co-branding is on" : "Co-branding is off" });
    },
    onError: fail("Could not change co-branding"),
  });
};

export const useLeaveCreatorProgram = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: (reason: string) => rpc<void>("leave_creator_program", { _reason: reason.trim().slice(0, 500) }),
    onSuccess: () => {
      invalidate();
      toast({ title: "You've left the partner programme", description: "Earnings already recorded will still be reviewed and paid." });
    },
    onError: fail("Could not leave the programme"),
  });
};

export const useSaveSocialAccount = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: async (a: { id?: string; member_id: string; platform: string; handle: string; url: string; followers: number }) => {
      const row = { member_id: a.member_id, platform: a.platform, handle: a.handle.trim(), url: a.url.trim(), followers: Math.max(0, Math.round(a.followers)) };
      const { error } = a.id
        ? await db.from("creator_social_accounts").update(row).eq("id", a.id)
        : await db.from("creator_social_accounts").insert(row);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast({ title: "Social account saved", description: "An admin will verify the follower count." }); },
    onError: (e: Error) =>
      toast({
        title: "Could not save",
        description: /duplicate|unique/i.test(e.message) ? "You already added that platform. Edit it instead." : e.message,
        variant: "destructive",
      }),
  });
};

export const useDeleteSocialAccount = () => {
  const invalidate = useInvalidateCreator();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("creator_social_accounts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail("Could not remove"),
  });
};

// ------------------------------------------------------------------ admin

export interface AdminCreatorRow {
  member_id: string;
  full_name: string;
  referral_code: string;
  status: CreatorProfile["status"];
  created_at: string;
  info: CreatorStats;
  clicks_30d: number;
  terms_version: string | null;
  terms_agreed_at: string | null;
  left_at: string | null;
}

export const useAdminCreators = () =>
  useQuery({ queryKey: KEYS.admin, queryFn: () => rpc<AdminCreatorRow[]>("admin_list_creators") });

export const useAdminCommissions = () =>
  useQuery({
    queryKey: KEYS.adminCommissions,
    queryFn: async () => {
      const { data, error } = await db.from("affiliate_commissions").select("*").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []) as Commission[];
    },
  });

export const useAdminSocialAccounts = (enabled: boolean) =>
  useQuery({
    queryKey: ["admin-social"],
    enabled,
    queryFn: async () => {
      const { data, error } = await db.from("creator_social_accounts").select("*").order("updated_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as SocialAccount[];
    },
  });

const useAdminInvalidate = () => {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: KEYS.admin });
    qc.invalidateQueries({ queryKey: KEYS.adminCommissions });
    qc.invalidateQueries({ queryKey: ["admin-social"] });
  };
};

export const useRecordCommission = () => {
  const invalidate = useAdminInvalidate();
  return useMutation({
    mutationFn: async (c: { creator_id: string; source: Commission["source"]; partner: string; description: string; gross_amount: number; reference: string }) => {
      // share_pct and creator_amount are filled in by the database (80% on bookings, the tier share otherwise).
      const { error } = await db.from("affiliate_commissions").insert({ ...c, share_pct: 0, creator_amount: 0 });
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast({ title: "Commission recorded as pending" }); },
    onError: (e: Error) =>
      toast({
        title: "Could not record",
        description: /duplicate|unique/i.test(e.message) ? "That reference was already recorded." : e.message,
        variant: "destructive",
      }),
  });
};

export const useDecideCommission = () => {
  const invalidate = useAdminInvalidate();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "approved" | "rejected" }) => {
      const { error } = await db.from("affiliate_commissions").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => { invalidate(); toast({ title: v.status === "approved" ? "Approved and paid to wallet" : "Rejected" }); },
    onError: fail("Could not update"),
  });
};

export const useVerifySocialAccount = () => {
  const invalidate = useAdminInvalidate();
  return useMutation({
    mutationFn: async ({ id, verified, followers }: { id: string; verified: boolean; followers?: number }) => {
      const patch: Record<string, unknown> = { verified };
      if (followers !== undefined) patch.followers = followers;
      const { error } = await db.from("creator_social_accounts").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: fail("Could not update"),
  });
};

export const useSetCreatorStatus = () => {
  const invalidate = useAdminInvalidate();
  return useMutation({
    mutationFn: ({ creator, status }: { creator: string; status: CreatorProfile["status"] }) =>
      rpc<void>("admin_set_creator_status", { _creator: creator, _status: status }),
    onSuccess: invalidate,
    onError: fail("Could not update"),
  });
};

export const useSetPartnerLink = () =>
  useMutation({
    mutationFn: async ({ creator, partner, url }: { creator: string; partner: string; url: string }) => {
      const { error } = url.trim()
        ? await db.from("creator_partner_links").upsert({ creator_id: creator, partner, url: url.trim(), updated_at: new Date().toISOString() })
        : await db.from("creator_partner_links").delete().eq("creator_id", creator).eq("partner", partner);
      if (error) throw error;
    },
    onSuccess: () => toast({ title: "Partner link saved" }),
    onError: fail("Could not save link"),
  });

export const useCreatorPartnerLinks = (creatorId?: string) =>
  useQuery({
    queryKey: ["creator-partner-links", creatorId ?? null],
    enabled: !!creatorId,
    queryFn: async () => {
      const { data, error } = await db.from("creator_partner_links").select("partner, url").eq("creator_id", creatorId);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r: { partner: string; url: string }) => [r.partner, r.url])) as Record<string, string>;
    },
  });
