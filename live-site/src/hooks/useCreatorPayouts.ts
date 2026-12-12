// Creator payouts: balances, statements and bank details for creators; payout runs for admins.
// All rules live in SQL (creator_payouts migration). Bank details are never read from a table in the
// browser: creators get masked values, admins full values through logged functions only.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { rpc } from "@/hooks/useCreator";
import type { AccountType, IdType, PayoutDetailsInput } from "@/lib/creatorPayouts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

const fail = (title: string) => (e: Error) => toast({ title, description: e.message, variant: "destructive" });

export interface PayoutSummary {
  tracked_count: number;
  tracked_estimate: number;
  holding: number;
  next_release: string | null;
  available: number;
  in_payout: number;
  paid_total: number;
  currency: string;
  minimum: number;
  holding_months: number;
  has_details: boolean;
  details_checked: boolean;
}

export interface MaskedPayoutDetails {
  account_holder: string;
  bank_name: string;
  branch_code: string;
  account_number: string;
  account_type: AccountType;
  id_type: IdType;
  id_number: string;
  tax_number: string | null;
  has_tax_number: boolean;
  verified: boolean;
  verified_at: string | null;
  verification_method: string;
  changed_at: string;
}

export interface StatementLine {
  at: string;
  kind: "earning" | "reversal" | "payout";
  label: string;
  amount: number;
}

export interface Statement {
  month: string;
  opening_available: number;
  closing_available: number;
  earned: number;
  reversed: number;
  paid_out: number;
  lines: StatementLine[];
}

export interface PartnerBooking {
  action_id: string;
  partner: string;
  state: "processing" | "paid" | "canceled" | null;
  price_eur: number | null;
  profit_eur: number | null;
  booked_on: string | null;
  travel_date: string | null;
  share_pct: number;
  commission_id: string | null;
  creator_id: string;
}

const K = {
  summary: ["creator-payout-summary"],
  details: ["creator-payout-details"],
  statement: (m: string) => ["creator-statement", m],
  bookings: (m?: string) => ["creator-partner-bookings", m ?? "all"],
  items: ["creator-payout-items"],
  adminRuns: ["admin-payout-runs"],
  adminItems: (run?: string) => ["admin-payout-items", run ?? null],
  adminDetails: ["admin-payout-details"],
  adminReceived: ["admin-partner-payouts"],
  adminAudit: ["admin-payout-audit"],
  settings: ["creator-payout-settings"],
};

// ------------------------------------------------------------------ creator

export const useMyPayoutSummary = (enabled = true) =>
  useQuery({ queryKey: K.summary, enabled, queryFn: () => rpc<PayoutSummary | null>("my_creator_payout_summary") });

export const useMyPayoutDetails = (enabled = true) =>
  useQuery({ queryKey: K.details, enabled, queryFn: () => rpc<MaskedPayoutDetails | null>("my_payout_details") });

export const useMyStatement = (month: string, enabled = true) =>
  useQuery({
    queryKey: K.statement(month),
    enabled,
    queryFn: () => rpc<Statement | null>("my_creator_statement", { _month: `${month}-01` }),
  });

/** The creator's partner bookings (RLS: their own only). Admins pass no id to see everyone's. */
export const usePartnerBookings = (creatorId?: string, enabled = true) =>
  useQuery({
    queryKey: K.bookings(creatorId),
    enabled,
    queryFn: async () => {
      let q = db.from("partner_actions")
        .select("action_id, creator_id, partner, state, price_eur, profit_eur, booked_on, travel_date, share_pct, commission_id")
        .order("booked_on", { ascending: false, nullsFirst: false })
        .limit(200);
      if (creatorId) q = q.eq("creator_id", creatorId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as PartnerBooking[];
    },
  });

export interface MyPayoutItem {
  id: string;
  amount: number;
  status: string;
  paid_at: string | null;
  failure_reason: string;
  created_at: string;
  bank_snapshot: { bank_name?: string; account_last4?: string };
}

export const useMyPayoutItems = (memberId?: string) =>
  useQuery({
    queryKey: K.items,
    enabled: !!memberId,
    queryFn: async () => {
      const { data, error } = await db.from("creator_payout_items")
        .select("id, amount, status, paid_at, failure_reason, created_at, bank_snapshot")
        .eq("member_id", memberId)
        .neq("status", "removed")
        .order("created_at", { ascending: false })
        .limit(24);
      if (error) throw error;
      return (data ?? []) as MyPayoutItem[];
    },
  });

export const useSavePayoutDetails = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: PayoutDetailsInput) =>
      rpc<MaskedPayoutDetails>("save_my_payout_details", {
        _account_holder: d.account_holder.trim(),
        _bank_name: d.bank_name.trim(),
        _branch_code: d.branch_code.replace(/\s/g, ""),
        _account_number: d.account_number.replace(/\s/g, ""),
        _account_type: d.account_type,
        _id_type: d.id_type,
        _id_number: d.id_number.replace(/\s/g, ""),
        _tax_number: d.tax_number.replace(/\s/g, "") || null,
      }),
    onSuccess: (saved) => {
      qc.setQueryData(K.details, saved);
      qc.invalidateQueries({ queryKey: K.summary });
      toast({ title: "Payout details saved", description: "TravelogueX checks a new account before the first payout to it." });
    },
    onError: fail("Could not save your details"),
  });
};

// ------------------------------------------------------------------ admin

export interface PayoutSettings {
  creator_payout_min_zar: number;
  creator_holding_months: number;
  creator_payout_provider: "manual" | "paystack";
  creator_eur_zar_estimate: number;
}

const SETTING_KEYS = ["creator_payout_min_zar", "creator_holding_months", "creator_payout_provider", "creator_eur_zar_estimate"] as const;

export const usePayoutSettings = () =>
  useQuery({
    queryKey: K.settings,
    queryFn: async (): Promise<PayoutSettings> => {
      const { data, error } = await db.from("withdrawal_settings").select("setting_key, setting_value").in("setting_key", SETTING_KEYS);
      if (error) throw error;
      const m: Record<string, unknown> = {};
      for (const r of data ?? []) m[r.setting_key] = r.setting_value;
      return {
        creator_payout_min_zar: Number(m.creator_payout_min_zar ?? 200),
        creator_holding_months: Number(m.creator_holding_months ?? 1),
        creator_payout_provider: m.creator_payout_provider === "paystack" ? "paystack" : "manual",
        creator_eur_zar_estimate: Number(m.creator_eur_zar_estimate ?? 20),
      };
    },
  });

export const useSavePayoutSetting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: (typeof SETTING_KEYS)[number]; value: number | string }) => {
      const { error } = await db.from("withdrawal_settings").upsert({ setting_key: key, setting_value: value }, { onConflict: "setting_key" });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: K.settings });
      qc.invalidateQueries({ queryKey: ["withdrawal-settings"] });
      toast({ title: "Setting saved" });
    },
    onError: fail("Could not save the setting"),
  });
};

export interface PayoutRun {
  id: string;
  period: string;
  status: "draft" | "approved" | "completed" | "cancelled";
  min_amount: number;
  total: number;
  item_count: number;
  skipped: { member_id: string; name: string; amount: number; reason: string }[];
  provider: string;
  created_at: string;
  approved_at: string | null;
  export_count: number;
  last_exported_at: string | null;
  completed_at: string | null;
}

export interface PayoutItem {
  id: string;
  run_id: string;
  member_id: string;
  amount: number;
  status: "included" | "approved" | "sending" | "paid" | "failed" | "removed";
  bank_snapshot: { account_holder?: string; bank_name?: string; account_last4?: string; details_changed_at?: string };
  provider_reference: string | null;
  provider_status: string;
  failure_reason: string;
  paid_at: string | null;
}

export const useAdminPayoutRuns = () =>
  useQuery({
    queryKey: K.adminRuns,
    queryFn: async () => {
      const { data, error } = await db.from("creator_payout_runs").select("*").order("period", { ascending: false }).limit(24);
      if (error) throw error;
      return (data ?? []) as PayoutRun[];
    },
  });

export const useAdminPayoutItems = (runId?: string) =>
  useQuery({
    queryKey: K.adminItems(runId),
    enabled: !!runId,
    queryFn: async () => {
      const { data, error } = await db.from("creator_payout_items").select("*").eq("run_id", runId).order("amount", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PayoutItem[];
    },
  });

export interface AdminDetailsRow {
  member_id: string;
  full_name: string;
  details: MaskedPayoutDetails;
}

export const useAdminPayoutDetails = () =>
  useQuery({ queryKey: K.adminDetails, queryFn: () => rpc<AdminDetailsRow[]>("admin_list_payout_details") });

export interface PartnerPayoutReceived {
  id: string;
  tp_payment_uuid: string | null;
  paid_at: string;
  amount: number;
  currency: string;
  zar_rate: number | null;
  zar_received: number | null;
  covers_until: string | null;
  note: string;
  confirmed_at: string | null;
  commissions_created: number;
}

export const useAdminPartnerPayouts = () =>
  useQuery({
    queryKey: K.adminReceived,
    queryFn: async () => {
      const { data, error } = await db.from("partner_payouts_received").select("*").order("paid_at", { ascending: false }).limit(24);
      if (error) throw error;
      return (data ?? []) as PartnerPayoutReceived[];
    },
  });

export const useAdminPayoutAudit = () =>
  useQuery({
    queryKey: K.adminAudit,
    queryFn: async () => {
      const { data, error } = await db.from("creator_payout_audit").select("*").order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return (data ?? []) as { id: string; action: string; member_id: string | null; run_id: string | null; created_at: string }[];
    },
  });

const useAdminInvalidate = () => {
  const qc = useQueryClient();
  return () => {
    for (const key of [K.adminRuns, ["admin-payout-items"], K.adminDetails, K.adminReceived, K.adminAudit, ["admin-commissions"], ["admin-creators"]]) {
      qc.invalidateQueries({ queryKey: key });
    }
  };
};

/** One admin action through a SQL function, with a toast either way. */
export const useAdminPayoutAction = <A extends Record<string, unknown>, R = unknown>(fn: string, success: string | ((r: R) => string)) => {
  const invalidate = useAdminInvalidate();
  return useMutation({
    mutationFn: (args: A) => rpc<R>(fn, args),
    onSuccess: (r) => {
      invalidate();
      toast({ title: typeof success === "function" ? success(r) : success });
    },
    onError: fail("That didn't work"),
  });
};

/** Full bank details for one creator, for a check by hand. Each call is logged. */
export const revealPayoutDetails = (memberId: string) =>
  rpc<Record<string, string | null>>("admin_reveal_payout_details", { _member: memberId });

/** Rows for the bank's bulk EFT file. Each call is logged. */
export const exportPayoutRun = (runId: string) =>
  rpc<{ item_id: string; beneficiary: string; bank_name: string; branch_code: string; account_number: string; account_type: string; amount: number; reference: string }[]>(
    "admin_payout_run_export", { _run: runId },
  );

/** Calls the optional Paystack adapter (only works when switched on in settings and the key is set). */
export async function callPaystackAdapter(body: { action: "send"; run_id: string } | { action: "check_account"; member_id: string }) {
  const { data, error } = await supabase.functions.invoke("creator-payouts-paystack", { body });
  if (error) throw error;
  return data as { configured?: boolean; error?: string; verified?: boolean; reason?: string; results?: { item: string; status: string }[] };
}

// ------------------------------------------------------------------ admin: automatic booking commissions

export interface LedgerRow {
  action_id: string;
  creator_id: string;
  creator_name: string;
  referral_code: string;
  partner: string;
  booked_on: string | null;
  travel_date: string | null;
  booking_state: "processing" | "paid" | "canceled" | null;
  price_eur: number | null;
  commission_eur: number | null;
  share_pct: number;
  creator_eur_estimate: number | null;
  commission_zar: number | null;
  creator_zar: number | null;
  stage: "booked" | "awaiting_tp_payout" | "confirm_receipt" | "holding" | "available" | "cancelled" | "reversed" | "rejected";
  stage_label: string;
  held_until: string | null;
  released_at: string | null;
  in_tp_payout: boolean;
  first_seen_at: string;
}

export const useAdminPartnerLedger = (creatorId?: string) =>
  useQuery({
    queryKey: ["admin-partner-ledger", creatorId ?? "all"],
    queryFn: () => rpc<LedgerRow[]>("admin_partner_ledger", { _creator: creatorId || null, _limit: 1000 }),
  });

export interface CreatorEarningsRow {
  creator_id: string;
  creator_name: string;
  referral_code: string;
  status: string;
  bookings: number;
  cancelled: number;
  tracked_eur_estimate: number;
  holding_zar: number;
  available_zar: number;
  in_payout_zar: number;
  paid_zar: number;
  earned_zar: number;
  last_booking: string | null;
}

export const useAdminCreatorEarnings = () =>
  useQuery({ queryKey: ["admin-creator-earnings"], queryFn: () => rpc<CreatorEarningsRow[]>("admin_creator_earnings") });

export interface SyncStatus {
  scheduled: boolean;
  last_run_at: string | null;
  last_ok_at: string | null;
  last_error: string;
  last_matched: number;
  last_creator_bookings: number;
  last_trigger: string;
  bookings: number;
  payouts_to_confirm: number;
}

export const useAdminSyncStatus = () =>
  useQuery({ queryKey: ["admin-partner-sync"], queryFn: () => rpc<SyncStatus>("admin_partner_sync_status"), refetchInterval: 30_000 });

export const useRunPartnerSync = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => rpc<string>("run_partner_sync", { _force: true }),
    onSuccess: (r) => {
      toast({ title: r === "requested" ? "Sync started" : "Automatic sync isn't set up yet", description: r === "requested" ? "New bookings show here within a minute." : undefined });
      window.setTimeout(() => {
        for (const k of [["admin-partner-sync"], ["admin-partner-ledger"], ["admin-creator-earnings"], ["admin-partner-payouts"]]) qc.invalidateQueries({ queryKey: k });
      }, 20_000);
    },
    onError: fail("Couldn't start the sync"),
  });
};
