import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { isStayCategory, isoToday } from "@/lib/companyListings";
import {
  MAX_ENQUIRY_MESSAGE,
  addDays,
  enquiryErrorMessage,
  formatBusyRange,
  formatEnquiryDates,
  validateEnquiry,
  type BusyRange,
  type EnquiryDraft,
} from "@/lib/listingEnquiries";

type Props = {
  listingId: string;
  listingName: string;
  category: string;
  maxGuests?: number | null;
  minNights?: number | null;
  busy: BusyRange[];
  children?: ReactNode;
};

/** "Enquire" on a stay, tour or experience: dates, guests and a message, checked against the dates the company is full. */
const EnquiryDialog = ({ listingId, listingName, category, maxGuests, minNights, busy, children }: Props) => {
  const { user } = useAuth();
  const location = useLocation();
  const qc = useQueryClient();
  const stay = isStayCategory(category);
  const today = isoToday();
  const [open, setOpen] = useState(false);
  const [d, setD] = useState<EnquiryDraft>({ checkIn: "", checkOut: "", guests: "2", message: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof EnquiryDraft, string>>>({});
  const set = (k: keyof EnquiryDraft) => (v: string) => setD((x) => ({ ...x, [k]: v }));

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await (supabase.rpc as any)("send_listing_enquiry", {
        _listing: listingId,
        _check_in: d.checkIn,
        _check_out: stay ? d.checkOut : null,
        _guests: Number(d.guests),
        _message: d.message.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: "Enquiry sent",
        description: `${listingName} will reply in your Messages.`,
      });
      qc.invalidateQueries({ queryKey: ["listing-busy", listingId] });
      setD({ checkIn: "", checkOut: "", guests: "2", message: "" });
      setOpen(false);
    },
    onError: (e: any) =>
      toast({ title: "Could not send your enquiry", description: enquiryErrorMessage(e?.message), variant: "destructive" }),
  });

  const submit = () => {
    const errs = validateEnquiry(d, { category, maxGuests, minNights, busy });
    setErrors(errs);
    if (Object.keys(errs).length === 0) send.mutate();
  };

  const err = (k: keyof EnquiryDraft) => errors[k] && <p className="mt-1 text-xs text-destructive">{errors[k]}</p>;
  const ready = stay ? d.checkIn && d.checkOut && d.checkOut > d.checkIn : !!d.checkIn;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children ?? (
          <Button className="bg-accent text-accent-foreground hover:bg-gold-dark">
            <CalendarDays className="mr-1 h-4 w-4" /> Enquire
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg font-body">
        <DialogHeader>
          <DialogTitle>Enquire about {listingName}</DialogTitle>
          <DialogDescription>
            Send your dates to the host. They'll reply in your Messages. Nothing is booked or paid on TravelogueX: you
            agree the booking and payment with the host directly.
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="space-y-3 text-sm">
            <p className="text-muted-foreground">Sign in or join free to send an enquiry.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild className="bg-accent text-accent-foreground hover:bg-gold-dark">
                <Link to="/login" state={{ from: location.pathname }}>Sign in</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/register">Join free</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="enq-in">{stay ? "Check-in" : "Date"}</Label>
                <Input
                  id="enq-in"
                  type="date"
                  min={today}
                  max={addDays(today, 730)}
                  value={d.checkIn}
                  onChange={(e) => {
                    const v = e.target.value;
                    setD((x) => ({
                      ...x,
                      checkIn: v,
                      checkOut: stay && v && (!x.checkOut || x.checkOut <= v) ? addDays(v, Math.max(1, minNights ?? 1)) : x.checkOut,
                    }));
                  }}
                />
                {err("checkIn")}
              </div>
              {stay && (
                <div>
                  <Label htmlFor="enq-out">Check-out</Label>
                  <Input
                    id="enq-out"
                    type="date"
                    min={d.checkIn ? addDays(d.checkIn, 1) : addDays(today, 1)}
                    value={d.checkOut}
                    onChange={(e) => set("checkOut")(e.target.value)}
                  />
                  {err("checkOut")}
                </div>
              )}
              <div>
                <Label htmlFor="enq-guests">Guests</Label>
                <Input
                  id="enq-guests"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxGuests ?? 500}
                  value={d.guests}
                  onChange={(e) => set("guests")(e.target.value)}
                />
                {maxGuests ? <p className="mt-1 text-xs text-muted-foreground">Up to {maxGuests}.</p> : null}
                {err("guests")}
              </div>
            </div>
            {ready && !errors.checkIn && !errors.checkOut && (
              <p className="text-xs text-muted-foreground">{formatEnquiryDates(d.checkIn, stay ? d.checkOut : null)}</p>
            )}
            {busy.length > 0 && (
              <div className="rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Already taken</p>
                <p className="mt-1">{busy.slice(0, 6).map(formatBusyRange).join(" · ")}{busy.length > 6 ? " · and more" : ""}</p>
              </div>
            )}
            <div>
              <Label htmlFor="enq-msg">Message</Label>
              <Textarea
                id="enq-msg"
                rows={4}
                maxLength={MAX_ENQUIRY_MESSAGE}
                value={d.message}
                onChange={(e) => set("message")(e.target.value)}
                placeholder="Who's coming, what you'd like to do, and any questions for the host."
              />
              {err("message")}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} disabled={send.isPending}>Cancel</Button>
              <Button className="bg-accent text-accent-foreground hover:bg-gold-dark" onClick={submit} disabled={send.isPending}>
                {send.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />}
                Send enquiry
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default EnquiryDialog;
