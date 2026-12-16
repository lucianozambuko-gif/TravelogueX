import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarX2, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { isoToday } from "@/lib/companyListings";
import { addDays, formatBusyRange } from "@/lib/listingEnquiries";

type Row = { id: string; starts_on: string; ends_on: string; note: string };

/** The company marks the nights (stays) or days (tours) a listing is full. Travellers can't enquire for them. */
const BlockedDatesDialog = ({
  listingId,
  listingName,
  stay,
  onClose,
}: {
  listingId: string;
  listingName: string;
  stay: boolean;
  onClose: () => void;
}) => {
  const qc = useQueryClient();
  const today = isoToday();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [note, setNote] = useState("");

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["listing-blocked", listingId],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("listing_blocked_dates")
        .select("id, starts_on, ends_on, note")
        .eq("listing_id", listingId)
        .gte("ends_on", today)
        .order("starts_on");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["listing-blocked", listingId] });
    qc.invalidateQueries({ queryKey: ["listing-busy", listingId] });
  };

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase as any).from("listing_blocked_dates").insert({
        listing_id: listingId,
        starts_on: from,
        ends_on: to || from,
        note: note.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setFrom("");
      setTo("");
      setNote("");
      refresh();
      toast({ title: "Dates marked as full" });
    },
    onError: (e: any) => toast({ title: "Could not save those dates", description: e?.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("listing_blocked_dates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: any) => toast({ title: "Could not remove them", description: e?.message, variant: "destructive" }),
  });

  const valid = !!from && from >= today && (!to || to >= from);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg font-body">
        <DialogHeader>
          <DialogTitle>Dates you're full: {listingName}</DialogTitle>
          <DialogDescription>
            {stay
              ? "Mark the nights you're booked. Travellers see them as taken and can't send an enquiry that needs them."
              : "Mark the days you can't run it. Travellers see them as taken and can't send an enquiry for them."}{" "}
            These dates change straight away, with no review.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="bd-from">{stay ? "First night" : "First day"}</Label>
            <Input
              id="bd-from"
              type="date"
              min={today}
              max={addDays(today, 730)}
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                if (to && to < e.target.value) setTo(e.target.value);
              }}
            />
          </div>
          <div>
            <Label htmlFor="bd-to">{stay ? "Last night" : "Last day"}</Label>
            <Input id="bd-to" type="date" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="bd-note">Note for you (optional, travellers don't see it)</Label>
            <Input id="bd-note" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder="Booked by the Smith family" />
          </div>
        </div>
        {stay && (
          <p className="text-xs text-muted-foreground">
            A guest arriving on the 10th and leaving on the 12th needs the nights of the 10th and 11th.
          </p>
        )}
        <div className="flex justify-end">
          <Button
            className="bg-accent text-accent-foreground hover:bg-gold-dark"
            disabled={!valid || add.isPending}
            onClick={() => add.mutate()}
          >
            {add.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />}
            Mark as full
          </Button>
        </div>

        <div className="border-t border-border pt-4">
          <p className="text-sm font-semibold text-foreground">Marked as full</p>
          {isLoading ? (
            <p className="mt-2 text-sm text-muted-foreground">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Nothing marked yet, so every date shows as open.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 rounded-md bg-muted/60 px-3 py-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <CalendarX2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0">
                      {formatBusyRange(r)}
                      {r.note && <span className="block truncate text-xs text-muted-foreground">{r.note}</span>}
                    </span>
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(r.id)}
                    aria-label={`Open up ${formatBusyRange(r)} again`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default BlockedDatesDialog;
