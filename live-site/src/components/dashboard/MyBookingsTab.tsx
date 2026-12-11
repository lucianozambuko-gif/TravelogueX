import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays, EyeOff, FileText, Loader2, Paperclip, Pencil, Plus, Ticket, Trash2, MousePointerClick,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useMyAiTrips } from "@/hooks/useAiTrips";
import {
  openBookingFile,
  useDeleteBooking,
  useHidePartnerClick,
  useMyBookings,
  usePartnerBookingSync,
  usePartnerClicks,
  useSaveBooking,
  type BookingInput,
} from "@/hooks/useBookings";
import {
  BOOKING_KINDS,
  TRACKED_PARTNERS,
  bookingFileProblem,
  clickStatus,
  kindLabel,
  partnerName,
  sortBookings,
  type BookingKind,
  type PartnerClick,
  type TravelerBooking,
} from "@/lib/bookings";
import { formatDay } from "@/lib/formatDay";

/** Date-only values ("2027-02-24") shown as "24 Feb 2027" in every time zone. */
export const showDate = (d: string | null) => (d ? formatDay(`${d}T12:00:00`) : "");

export const bookingDates = (b: Pick<TravelerBooking, "start_date" | "end_date">) =>
  b.start_date && b.end_date && b.end_date !== b.start_date
    ? `${showDate(b.start_date)} to ${showDate(b.end_date)}`
    : showDate(b.start_date ?? b.end_date);

/** The member's own shared trips, for linking a booking. */
function useMyTripOptions() {
  const { user } = useAuth();
  const ai = useMyAiTrips();
  const shared = useQuery({
    queryKey: ["my-trip-options", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trips")
        .select("id, title")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as { id: string; title: string }[];
    },
  });
  return useMemo(
    () => [
      ...(shared.data ?? []).map((t) => ({ value: `trip:${t.id}`, label: t.title })),
      ...(ai.data ?? []).map((t) => ({ value: `ai:${t.id}`, label: `${t.title} (AI plan)` })),
    ],
    [shared.data, ai.data],
  );
}

const emptyForm = (): BookingInput => ({
  kind: "flight", title: "", partner: "", start_date: null, end_date: null, reference: "", notes: "",
  trip_id: null, ai_trip_id: null, show_on_trip: true, click_id: null,
});

const tripValue = (f: Pick<BookingInput, "trip_id" | "ai_trip_id">) =>
  f.trip_id ? `trip:${f.trip_id}` : f.ai_trip_id ? `ai:${f.ai_trip_id}` : "none";

/** Add or edit one booking, with its ticket or confirmation file. */
function BookingDialog({
  open, onOpenChange, editing, preset, tripOptions,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: TravelerBooking | null;
  preset: Partial<BookingInput> | null;
  tripOptions: { value: string; label: string }[];
}) {
  const save = useSaveBooking();
  const [form, setForm] = useState<BookingInput>(emptyForm());
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setRemoveFile(false);
    setForm(editing ? {
      kind: editing.kind, title: editing.title, partner: editing.partner,
      start_date: editing.start_date, end_date: editing.end_date, reference: editing.reference, notes: editing.notes,
      trip_id: editing.trip_id, ai_trip_id: editing.ai_trip_id, show_on_trip: editing.show_on_trip, click_id: editing.click_id,
    } : { ...emptyForm(), ...preset });
  }, [open, editing, preset]);

  const set = <K extends keyof BookingInput>(k: K, v: BookingInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.title.trim()) {
      toast({ title: "Give the booking a name", description: "For example: Flight to Lisbon.", variant: "destructive" });
      return;
    }
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      toast({ title: "The end date is before the start date", variant: "destructive" });
      return;
    }
    try {
      await save.mutateAsync({ id: editing?.id, input: form, file, removeFile, existing: editing });
      toast({ title: editing ? "Booking updated" : "Booking saved" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Could not save the booking", description: e?.message, variant: "destructive" });
    }
  };

  const pickFile = (f: File | null) => {
    if (!f) return setFile(null);
    const problem = bookingFileProblem(f);
    if (problem) {
      toast({ title: "Can't use that file", description: problem, variant: "destructive" });
      return;
    }
    setFile(f);
    setRemoveFile(false);
  };

  const linked = tripValue(form) !== "none";
  const keptFile = editing?.file_name && !removeFile && !file;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto font-body">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit booking" : "Add a booking"}</DialogTitle>
          <DialogDescription>Only you can see your bookings and their files.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Type</Label>
              <Select value={form.kind} onValueChange={(v) => set("kind", v as BookingKind)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BOOKING_KINDS.map((k) => <SelectItem key={k.id} value={k.id}>{k.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Booked with</Label>
              <Input value={form.partner} onChange={(e) => set("partner", e.target.value)} maxLength={80} placeholder="e.g. Kiwi.com" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Name</Label>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={150} placeholder="e.g. Johannesburg to Lisbon" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">From</Label>
              <Input type="date" value={form.start_date ?? ""} onChange={(e) => set("start_date", e.target.value || null)} />
            </div>
            <div>
              <Label className="text-xs">To (optional)</Label>
              <Input type="date" value={form.end_date ?? ""} min={form.start_date ?? undefined} onChange={(e) => set("end_date", e.target.value || null)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Booking reference</Label>
            <Input value={form.reference} onChange={(e) => set("reference", e.target.value)} maxLength={80} placeholder="e.g. ABC123" />
          </div>
          <div>
            <Label className="text-xs">Trip</Label>
            <Select
              value={tripValue(form)}
              onValueChange={(v) => setForm((f) => ({
                ...f,
                trip_id: v.startsWith("trip:") ? v.slice(5) : null,
                ai_trip_id: v.startsWith("ai:") ? v.slice(3) : null,
              }))}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not linked to a trip</SelectItem>
                {tripOptions.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {linked && (
            <label className="flex items-center justify-between gap-3 rounded-md border border-border p-2 text-sm">
              <span>Show on the trip's page (only you see it)</span>
              <Switch checked={form.show_on_trip} onCheckedChange={(v) => set("show_on_trip", v)} />
            </label>
          )}
          <div>
            <Label className="text-xs">Ticket or confirmation (PDF or photo, up to 10 MB)</Label>
            {keptFile ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border p-2 text-sm">
                <span className="flex items-center gap-2 min-w-0"><Paperclip className="h-4 w-4 shrink-0" /><span className="truncate">{editing!.file_name}</span></span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveFile(true)}>Remove</Button>
              </div>
            ) : (
              <Input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
            )}
          </div>
          <div>
            <Label className="text-xs">Notes</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} placeholder="Seat, check-in time, what's included…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={save.isPending} className="bg-accent text-accent-foreground hover:bg-gold-dark">
            {save.isPending && <Loader2 className="h-4 w-4 animate-spin mr-1" />} Save booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** One saved booking, as a card. Used here and on trip pages. */
export function BookingRow({ b, onEdit, onDelete, tripLabel }: {
  b: TravelerBooking;
  onEdit?: () => void;
  onDelete?: () => void;
  tripLabel?: string;
}) {
  const [opening, setOpening] = useState(false);
  const open = async () => {
    if (!b.file_path) return;
    setOpening(true);
    try {
      await openBookingFile(b.file_path);
    } catch (e: any) {
      toast({ title: "Could not open the file", description: e?.message, variant: "destructive" });
    } finally {
      setOpening(false);
    }
  };
  const dates = bookingDates(b);
  return (
    <div className="rounded-md border border-border bg-card p-3 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="text-[10px]">{kindLabel(b.kind)}</Badge>
          <p className="font-medium text-foreground truncate">{b.title}</p>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          {[dates, b.partner && `with ${b.partner}`, b.reference && `Ref ${b.reference}`].filter(Boolean).join(" · ")}
        </p>
        {tripLabel && <p className="text-xs text-muted-foreground">Trip: {tripLabel}</p>}
        {b.notes && <p className="text-xs text-muted-foreground mt-1 whitespace-pre-line">{b.notes}</p>}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {b.file_path && (
          <Button variant="outline" size="sm" onClick={open} disabled={opening}>
            {opening ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />} Ticket
          </Button>
        )}
        {onEdit && <Button variant="ghost" size="sm" onClick={onEdit} aria-label="Edit booking"><Pencil className="h-3.5 w-3.5" /></Button>}
        {onDelete && <Button variant="ghost" size="sm" onClick={onDelete} aria-label="Delete booking"><Trash2 className="h-3.5 w-3.5" /></Button>}
      </div>
    </div>
  );
}

const toneClass: Record<string, string> = {
  good: "text-emerald-700 border-emerald-500/40",
  pending: "text-amber-700 border-amber-500/40",
  bad: "text-red-700 border-red-500/40",
  neutral: "text-muted-foreground border-border",
};

/** My bookings: saved bookings with their files, plus partner links the member opened. */
const MyBookingsTab = () => {
  const [params, setParams] = useSearchParams();
  const { data: bookings = [], isLoading } = useMyBookings();
  const { data: clicks = [] } = usePartnerClicks();
  usePartnerBookingSync();
  const del = useDeleteBooking();
  const hide = useHidePartnerClick();
  const tripOptions = useMyTripOptions();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TravelerBooking | null>(null);
  const [preset, setPreset] = useState<Partial<BookingInput> | null>(null);

  // /dashboard?section=bookings&add=trip:<id> (or ai:<id>) opens the form linked to that trip.
  useEffect(() => {
    const add = params.get("add");
    if (!add) return;
    const [kind, id] = add.split(":");
    if (/^[0-9a-f-]{36}$/i.test(id ?? "")) {
      setEditing(null);
      setPreset(kind === "ai" ? { ai_trip_id: id } : kind === "trip" ? { trip_id: id } : null);
      setDialogOpen(true);
    }
    const next = new URLSearchParams(params);
    next.delete("add");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const { upcoming, past } = useMemo(() => sortBookings(bookings), [bookings]);
  const savedClickIds = useMemo(() => new Set(bookings.map((b) => b.click_id).filter(Boolean)), [bookings]);
  const openClicks = clicks.filter((c) => !savedClickIds.has(c.id));
  const tripLabel = (b: TravelerBooking) =>
    tripOptions.find((t) => t.value === tripValue(b))?.label;

  const startAdd = (p: Partial<BookingInput> | null = null) => { setEditing(null); setPreset(p); setDialogOpen(true); };
  const fromClick = (c: PartnerClick) => {
    const tp = TRACKED_PARTNERS[c.partner];
    startAdd({
      kind: tp?.kind ?? "other",
      partner: partnerName(c.partner),
      title: tp ? `${kindLabel(tp.kind)} with ${tp.name}` : "",
      start_date: c.tp_booked_on,
      ai_trip_id: c.ai_trip_id,
      click_id: c.id,
    });
  };
  const remove = async (b: TravelerBooking) => {
    if (!window.confirm(`Delete "${b.title}"${b.file_name ? " and its ticket file" : ""}? This can't be undone.`)) return;
    try {
      await del.mutateAsync(b);
      toast({ title: "Booking deleted" });
    } catch (e: any) {
      toast({ title: "Could not delete", description: e?.message, variant: "destructive" });
    }
  };

  const list = (items: TravelerBooking[]) => (
    <div className="space-y-2">
      {items.map((b) => (
        <BookingRow key={b.id} b={b} tripLabel={tripLabel(b)} onEdit={() => { setEditing(b); setPreset(null); setDialogOpen(true); }} onDelete={() => remove(b)} />
      ))}
    </div>
  );

  return (
    <div className="space-y-6 font-body">
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <Ticket className="h-6 w-6 text-accent shrink-0" />
              <div>
                <p className="font-semibold text-foreground">Your tickets and bookings in one place</p>
                <p className="text-sm text-muted-foreground">
                  Add flights, stays, tours and more, with the ticket or confirmation from your email.
                </p>
              </div>
            </div>
            <Button onClick={() => startAdd()} className="bg-accent text-accent-foreground hover:bg-gold-dark shrink-0">
              <Plus className="h-4 w-4 mr-1" /> Add a booking
            </Button>
          </div>

          {isLoading ? (
            <p className="text-sm text-muted-foreground flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Loading your bookings…</p>
          ) : bookings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No bookings yet. Add one, or book through a TravelogueX partner link and it will show below.</p>
          ) : (
            <div className="space-y-5">
              {upcoming.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> Coming up</p>
                  {list(upcoming)}
                </div>
              )}
              {past.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Past</p>
                  {list(past)}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6 space-y-3">
          <div className="flex items-start gap-3">
            <MousePointerClick className="h-5 w-5 text-accent shrink-0" />
            <div>
              <p className="font-semibold text-foreground">From TravelogueX booking links</p>
              <p className="text-sm text-muted-foreground">
                Partner sites you opened from TravelogueX while signed in. Partners send the ticket to your email,
                so save it here to keep it with your trip. Booking links carry an anonymous code, never your name or email.
              </p>
            </div>
          </div>
          {openClicks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing yet. Use a Book button on a trip plan and it will show here.</p>
          ) : (
            <ul className="space-y-2">
              {openClicks.map((c) => {
                const st = clickStatus(c);
                return (
                  <li key={c.id} className="rounded-md border border-border p-3 flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground">
                        <span className="font-medium">{partnerName(c.partner)}</span>
                        <span className="text-muted-foreground"> · opened {formatDay(c.created_at)}</span>
                      </p>
                      <span className={`inline-block mt-1 rounded-full border px-2 py-0.5 text-[11px] ${toneClass[st.tone]}`}>{st.label}</span>
                      {c.tp_booked_on && <span className="ml-2 text-[11px] text-muted-foreground">booked {showDate(c.tp_booked_on)}</span>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="outline" size="sm" onClick={() => fromClick(c)}>
                        <Plus className="h-3.5 w-3.5 mr-1" /> Save ticket
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => hide.mutate(c.id)} aria-label="Hide this">
                        <EyeOff className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <BookingDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} preset={preset} tripOptions={tripOptions} />
    </div>
  );
};

export default MyBookingsTab;
