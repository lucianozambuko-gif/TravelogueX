import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ConsultantWallet {
  id: string;
  member_id: string;
  currency: string;
  available_balance: number;
  pending_balance: number;
  lifetime_earnings: number;
  lifetime_fees: number;
  lifetime_withdrawn: number;
  created_at: string;
  updated_at: string;
}

export type WalletTxType =
  | "credit"
  | "fee"
  | "withdrawal_hold"
  | "withdrawal_refund"
  | "debit"
  | "adjustment";

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  member_id: string;
  type: WalletTxType;
  amount: number;
  currency: string;
  balance_after: number;
  status: string;
  consultancy_session_id: string | null;
  withdrawal_id: string | null;
  notes: string | null;
  created_at: string;
}

export type WithdrawalMethod = "eft" | "paypal" | "payfast";
export type WithdrawalStatus = "pending" | "approved" | "rejected" | "paid" | "cancelled";

export interface WithdrawalRequest {
  id: string;
  member_id: string;
  wallet_id: string;
  amount: number;
  currency: string;
  method: WithdrawalMethod;
  payout_details: Record<string, any>;
  status: WithdrawalStatus;
  admin_notes: string | null;
  rejection_reason: string | null;
  processed_by: string | null;
  processed_at: string | null;
  paid_at: string | null;
  payment_reference: string | null;
  created_at: string;
  updated_at: string;
}

export interface WithdrawalSettings {
  min_withdrawal_eur: number;
  processing_days: number;
  enabled_methods: WithdrawalMethod[];
  default_method: WithdrawalMethod;
  /** Consultation transaction fee as a percentage (e.g. 2.5 for 2.5%). */
  consultation_fee_pct: number;
  /** Smallest monthly partner (creator) payout in rand. */
  creator_payout_min_zar: number;
}

/** Fetch the current consultant's wallet (by member_id). Returns null if none yet. */
export function useMyWallet(memberId: string | null | undefined) {
  return useQuery({
    queryKey: ["wallet", memberId],
    enabled: !!memberId,
    queryFn: async (): Promise<ConsultantWallet | null> => {
      const { data, error } = await (supabase.from("consultant_wallets") as any)
        .select("*")
        .eq("member_id", memberId)
        .maybeSingle();
      if (error) throw error;
      return (data as ConsultantWallet) ?? null;
    },
  });
}

/** Fetch the consultant's ledger entries (newest first). */
export function useMyWalletLedger(memberId: string | null | undefined, limit = 100) {
  return useQuery({
    queryKey: ["wallet-ledger", memberId, limit],
    enabled: !!memberId,
    queryFn: async (): Promise<WalletTransaction[]> => {
      const { data, error } = await (supabase.from("wallet_transactions") as any)
        .select("*")
        .eq("member_id", memberId)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data as WalletTransaction[]) ?? [];
    },
  });
}

/** Consultant: own withdrawal request history. */
export function useMyWithdrawals(memberId: string | null | undefined) {
  return useQuery({
    queryKey: ["withdrawals", memberId],
    enabled: !!memberId,
    queryFn: async (): Promise<WithdrawalRequest[]> => {
      const { data, error } = await (supabase.from("withdrawal_requests") as any)
        .select("*")
        .eq("member_id", memberId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as WithdrawalRequest[]) ?? [];
    },
  });
}

/** Read public withdrawal settings (min, processing days, methods). */
export function useWithdrawalSettings() {
  return useQuery({
    queryKey: ["withdrawal-settings"],
    queryFn: async (): Promise<WithdrawalSettings> => {
      const { data, error } = await (supabase.from("withdrawal_settings") as any)
        .select("setting_key, setting_value");
      if (error) throw error;
      const map: Record<string, any> = {};
      for (const row of (data ?? []) as Array<{ setting_key: string; setting_value: any }>) {
        map[row.setting_key] = row.setting_value;
      }
      return {
        min_withdrawal_eur: Number(map.min_withdrawal_eur ?? 50),
        processing_days: Number(map.processing_days ?? 5),
        enabled_methods: (map.enabled_methods ?? ["eft", "paypal", "payfast"]) as WithdrawalMethod[],
        default_method: (map.default_method ?? "eft") as WithdrawalMethod,
        consultation_fee_pct: Number(map.consultation_fee_pct ?? 2.5),
        creator_payout_min_zar: Number(map.creator_payout_min_zar ?? 200),
      };
    },
  });
}

/**
 * Convenience hook that returns the active consultation transaction fee
 * (as a fraction, e.g. 0.025 for 2.5%) configured by admins in
 * `withdrawal_settings.consultation_fee_pct`. Falls back to 0.025.
 */
export function useConsultationFeeRate(): number {
  const { data } = useWithdrawalSettings();
  const pct = Number(data?.consultation_fee_pct ?? 2.5);
  return Number.isFinite(pct) ? pct / 100 : 0.025;
}

/** Consultant: submit a withdrawal request. Trigger moves balance available -> pending. */
export function useRequestWithdrawal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      wallet_id: string;
      member_id: string;
      amount: number;
      currency: string;
      method: WithdrawalMethod;
      payout_details: Record<string, any>;
    }) => {
      const { data, error } = await (supabase.from("withdrawal_requests") as any)
        .insert({
          wallet_id: args.wallet_id,
          member_id: args.member_id,
          amount: args.amount,
          currency: args.currency,
          method: args.method,
          payout_details: args.payout_details,
        })
        .select()
        .single();
      if (error) throw error;
      return data as WithdrawalRequest;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["wallet", vars.member_id] });
      qc.invalidateQueries({ queryKey: ["wallet-ledger", vars.member_id] });
      qc.invalidateQueries({ queryKey: ["withdrawals", vars.member_id] });
    },
  });
}

/** Consultant: cancel a pending withdrawal request. */
export function useCancelWithdrawal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; member_id: string }) => {
      const { error } = await (supabase.from("withdrawal_requests") as any)
        .update({ status: "cancelled" })
        .eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["wallet", vars.member_id] });
      qc.invalidateQueries({ queryKey: ["wallet-ledger", vars.member_id] });
      qc.invalidateQueries({ queryKey: ["withdrawals", vars.member_id] });
    },
  });
}

/** Admin: contact details for every member (contact columns aren't readable directly). */
async function withAdminContacts<T extends { members: any }>(rows: T[]): Promise<T[]> {
  const { data } = await (supabase.rpc as any)("admin_member_contacts");
  const byId = new Map<string, any>((data ?? []).map((c: any) => [c.member_id, c]));
  return rows.map((r) =>
    r.members ? { ...r, members: { ...r.members, ...(byId.get(r.members.id) ?? {}) } } : r,
  );
}

/** Admin: list every wallet with the member name joined in. */
export function useAllWallets() {
  return useQuery({
    queryKey: ["all-wallets"],
    queryFn: async () => {
      const { data, error } = await (supabase.from("consultant_wallets") as any)
        .select("*, members:member_id(id, full_name, avatar_url)")
        .order("available_balance", { ascending: false });
      if (error) throw error;
      return withAdminContacts(
        (data as (ConsultantWallet & { members: { id: string; full_name: string; avatar_url: string | null; whatsapp_number: string | null; contact_email: string | null } | null })[]) ?? [],
      );
    },
  });
}

/** Admin: full ledger across all wallets. */
export function useAllWalletTransactions(limit = 200) {
  return useQuery({
    queryKey: ["all-wallet-tx", limit],
    queryFn: async () => {
      const { data, error } = await (supabase.from("wallet_transactions") as any)
        .select("*, members:member_id(full_name)")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Admin: every withdrawal request across all consultants. */
export function useAllWithdrawals(statusFilter?: WithdrawalStatus | "all") {
  return useQuery({
    queryKey: ["all-withdrawals", statusFilter ?? "all"],
    queryFn: async () => {
      let q = (supabase.from("withdrawal_requests") as any)
        .select("*, members:member_id(id, full_name, avatar_url)")
        .order("created_at", { ascending: false });
      if (statusFilter && statusFilter !== "all") {
        q = q.eq("status", statusFilter);
      }
      const { data, error } = await q;
      if (error) throw error;
      return withAdminContacts(
        (data as (WithdrawalRequest & { members: { id: string; full_name: string; avatar_url: string | null; contact_email: string | null } | null })[]) ?? [],
      );
    },
  });
}

/** Admin: approve / reject / mark paid / cancel a withdrawal request. */
export function useUpdateWithdrawal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      id: string;
      status: WithdrawalStatus;
      admin_notes?: string;
      rejection_reason?: string;
      payment_reference?: string;
    }) => {
      const patch: Record<string, any> = { status: args.status, processed_at: new Date().toISOString() };
      if (args.admin_notes !== undefined) patch.admin_notes = args.admin_notes;
      if (args.rejection_reason !== undefined) patch.rejection_reason = args.rejection_reason;
      if (args.payment_reference !== undefined) patch.payment_reference = args.payment_reference;
      const { data: user } = await supabase.auth.getUser();
      if (user.user?.id) patch.processed_by = user.user.id;
      const { error } = await (supabase.from("withdrawal_requests") as any)
        .update(patch)
        .eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-withdrawals"] });
      qc.invalidateQueries({ queryKey: ["all-wallets"] });
      qc.invalidateQueries({ queryKey: ["all-wallet-tx"] });
    },
  });
}

/** Admin: update a withdrawal setting key. */
export function useUpdateWithdrawalSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { setting_key: string; setting_value: any }) => {
      const { data: user } = await supabase.auth.getUser();
      const { error } = await (supabase.from("withdrawal_settings") as any)
        .upsert(
          {
            setting_key: args.setting_key,
            setting_value: args.setting_value,
            updated_by: user.user?.id ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "setting_key" },
        );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["withdrawal-settings"] }),
  });
}
