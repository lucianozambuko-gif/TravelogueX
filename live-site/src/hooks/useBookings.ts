// My bookings data. RLS keeps every row and file to its owner (my_bookings_partner_tracking migration).
import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  bookingFilePath,
  bookingFileProblem,
  displayFileName,
  type BookingKind,
  type PartnerClick,
  type TravelerBooking,
} from "@/lib/bookings";

// The generated types.ts predates these tables and functions, so they are reached untyped.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;
const BUCKET = "booking-files";

export function useMyBookings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-bookings", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db
        .from("traveler_bookings")
        .select("*")
        .order("start_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as TravelerBooking[];
    },
  });
}

/** The owner's bookings that are linked to one trip and set to show there. */
export function useTripBookings(trip: { tripId?: string; aiTripId?: string }) {
  const { user } = useAuth();
  const key = trip.tripId ?? trip.aiTripId;
  return useQuery({
    queryKey: ["trip-bookings", key, user?.id],
    enabled: !!user && !!key,
    queryFn: async () => {
      let q = db.from("traveler_bookings").select("*").eq("show_on_trip", true);
      q = trip.tripId ? q.eq("trip_id", trip.tripId) : q.eq("ai_trip_id", trip.aiTripId);
      const { data, error } = await q.order("start_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as TravelerBooking[];
    },
  });
}

export interface BookingInput {
  kind: BookingKind;
  title: string;
  partner: string;
  start_date: string | null;
  end_date: string | null;
  reference: string;
  notes: string;
  trip_id: string | null;
  ai_trip_id: string | null;
  show_on_trip: boolean;
  click_id?: string | null;
}

/** Adds or updates a booking, uploading a new ticket file first and removing the old one after. */
export function useSaveBooking() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, input, file, removeFile, existing }: {
      id?: string;
      input: BookingInput;
      file?: File | null;
      removeFile?: boolean;
      existing?: TravelerBooking | null;
    }) => {
      if (!user) throw new Error("Sign in first");
      let fileFields: Partial<TravelerBooking> = {};
      let uploadedPath: string | null = null;
      if (file) {
        const problem = bookingFileProblem(file);
        if (problem) throw new Error(problem);
        uploadedPath = bookingFilePath(user.id, file.type);
        const { error: upErr } = await supabase.storage.from(BUCKET).upload(uploadedPath, file, { contentType: file.type });
        if (upErr) throw upErr;
        fileFields = { file_path: uploadedPath, file_name: displayFileName(file.name), file_type: file.type, file_size: file.size };
      } else if (removeFile) {
        fileFields = { file_path: null, file_name: null, file_type: null, file_size: null };
      }

      const row = { ...input, title: input.title.trim(), partner: input.partner.trim(), reference: input.reference.trim(), notes: input.notes.trim(), ...fileFields };
      const { error } = id
        ? await db.from("traveler_bookings").update(row).eq("id", id)
        : await db.from("traveler_bookings").insert(row);
      if (error) {
        // Don't leave an orphaned upload behind when the row couldn't be saved.
        if (uploadedPath) await supabase.storage.from(BUCKET).remove([uploadedPath]);
        throw error;
      }
      if ((file || removeFile) && existing?.file_path) {
        await supabase.storage.from(BUCKET).remove([existing.file_path]);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
      qc.invalidateQueries({ queryKey: ["trip-bookings"] });
    },
  });
}

export function useDeleteBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: TravelerBooking) => {
      const { error } = await db.from("traveler_bookings").delete().eq("id", b.id);
      if (error) throw error;
      if (b.file_path) await supabase.storage.from(BUCKET).remove([b.file_path]);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-bookings"] });
      qc.invalidateQueries({ queryKey: ["trip-bookings"] });
    },
  });
}

/** Opens a ticket file through a link that works for one minute, so the file itself stays private. */
export async function openBookingFile(path: string) {
  // Open the tab first (inside the click) so pop-up blockers allow it, then point it at the file.
  const tab = window.open("", "_blank");
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 60);
  if (error || !data?.signedUrl) {
    tab?.close();
    throw error ?? new Error("Could not open the file");
  }
  if (tab) {
    tab.opener = null;
    tab.location.href = data.signedUrl;
  } else {
    window.location.assign(data.signedUrl);
  }
}

export function usePartnerClicks() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["partner-clicks", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await db
        .from("partner_clicks")
        .select("id, partner, sub_id, ai_trip_id, page_path, hidden, tp_state, tp_price_eur, tp_booked_on, tp_updated_at, created_at")
        .eq("hidden", false)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as PartnerClick[];
    },
  });
}

export function useHidePartnerClick() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("partner_clicks").update({ hidden: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["partner-clicks"] }),
  });
}

/**
 * Asks the partner-bookings-sync function to pull booking updates from Travelpayouts once per
 * visit. It does nothing until the Travelpayouts API token is set, and never shows an error:
 * the clicks still show without a state.
 */
export function usePartnerBookingSync() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const ran = useRef(false);
  useEffect(() => {
    if (!user || ran.current) return;
    ran.current = true;
    supabase.functions
      .invoke("partner-bookings-sync", { body: {} })
      .then(({ data }) => {
        if (data && typeof data === "object" && (data as { matched?: number }).matched) {
          qc.invalidateQueries({ queryKey: ["partner-clicks"] });
        }
      })
      .catch(() => { /* not deployed or not set up yet */ });
  }, [user, qc]);
}

/**
 * Logs a booking-link click for the signed-in member and returns the anonymous code to put on a
 * Travelpayouts link (null for Booking.com, signed-out visitors or when logging fails).
 */
export async function logPartnerClick(
  partner: string,
  opts: { aiTripId?: string | null; page?: string } = {},
): Promise<string | null> {
  const page = opts.page ?? (typeof window !== "undefined" ? window.location.pathname : "");
  const { data, error } = await db.rpc("log_partner_click", {
    _partner: partner,
    _page: page.slice(0, 300),
    _ai_trip: opts.aiTripId ?? null,
  });
  if (error) return null;
  return typeof data === "string" ? data : null;
}

/** Click handler for Booking.com stay links: logs the click in My bookings for signed-in members. */
export function useStayClickLogger() {
  const { user } = useAuth();
  return () => {
    if (user) void logPartnerClick("booking");
  };
}
