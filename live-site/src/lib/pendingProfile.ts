// When "Confirm email" is on, signUp returns no session, so the member row can't be
// written yet (RLS needs the signed-in user). We keep the registration form here and
// create the profile the first time that user is signed in.
import { supabase } from "@/integrations/supabase/client";
import type { TablesInsert } from "@/integrations/supabase/types";

const KEY = "tx.pendingProfile.v1";

export type PendingProfile = Omit<TablesInsert<"members">, "user_id"> & { email?: string };

type Stored = { userId: string; profile: PendingProfile; savedAt: number };

export function savePendingProfile(userId: string, profile: PendingProfile) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ userId, profile, savedAt: Date.now() } satisfies Stored));
  } catch {
    /* storage full or blocked: CompleteProfile still works */
  }
}

export function readPendingProfile(userId: string): PendingProfile | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Stored;
    return s.userId === userId ? s.profile : null;
  } catch {
    return null;
  }
}

export function clearPendingProfile() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Creates the member row from a saved registration, if one is waiting. Returns true when a profile now exists. */
export async function finishPendingProfile(userId: string): Promise<boolean> {
  const pending = readPendingProfile(userId);
  if (!pending) return false;
  const { data: existing } = await supabase.from("members").select("id").eq("user_id", userId).maybeSingle();
  if (existing) {
    clearPendingProfile();
    return true;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { email, ...profile } = pending;
  const { error } = await supabase.from("members").insert({ ...profile, user_id: userId });
  if (error) return false;
  clearPendingProfile();
  return true;
}
