import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarCheck, Inbox, MessageSquare, RotateCcw, Users, X } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { formatDay } from "@/lib/formatDay";
import { enquiryStatus, formatEnquiryDates, rangeForEnquiry, type EnquiryStatus } from "@/lib/listingEnquiries";

type EnquiryRow = {
  id: string;
  listing_id: string;
  listing_name: string;
  listing_category: string;
  traveler_member_id: string;
  traveler_name: string;
  check_in: string;
  check_out: string | null;
  guests: number;
  message: string;
  status: EnquiryStatus;
  responded_at: string | null;
  created_at: string;
};

const toneClass = {
  new: "bg-accent text-accent-foreground",
  done: "bg-[#10B981] text-white",
  off: "bg-muted text-muted-foreground",
} as const;

/** Enquiries travellers sent from the company's listings, newest open ones first. */
const CompanyEnquiriesCard = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["my-listing-enquiries", user?.id ?? null],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("my_listing_enquiries");
      if (error) throw error;
      return (data ?? []) as EnquiryRow[];
    },
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["my-listing-enquiries"] });

  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: EnquiryStatus }) => {
      const { error } = await (supabase.rpc as any)("set_listing_enquiry_status", { _enquiry: v.id, _status: v.status });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: any) => toast({ title: "Could not change it", description: e?.message, variant: "destructive" }),
  });

  const markFull = useMutation({
    mutationFn: async (r: EnquiryRow) => {
      const range = rangeForEnquiry(r.check_in, r.check_out);
      const { error } = await (supabase as any).from("listing_blocked_dates").insert({
        listing_id: r.listing_id,
        ...range,
        note: `Enquiry from ${r.traveler_name}`.slice(0, 120),
      });
      if (error) throw error;
    },
    onSuccess: (_d, r) => {
      qc.invalidateQueries({ queryKey: ["listing-blocked", r.listing_id] });
      qc.invalidateQueries({ queryKey: ["listing-busy", r.listing_id] });
      toast({
        title: "Dates marked as full",
        description: "Other travellers now see them as taken. You can open them up again under Dates you're full.",
      });
    },
    onError: (e: any) => toast({ title: "Could not mark those dates", description: e?.message, variant: "destructive" }),
  });

  if (!user || isLoading) return null;

  const open = rows.filter((r) => r.status === "new").length;

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Inbox className="h-5 w-5 text-accent" />
            <p className="font-semibold text-foreground">Enquiries</p>
            {open > 0 && <Badge className="bg-accent text-accent-foreground">{open} new</Badge>}
          </div>
          <Button asChild size="sm" variant="outline">
            <Link to="/messages">
              <MessageSquare className="mr-1 h-4 w-4" /> Open Messages
            </Link>
          </Button>
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No enquiries yet. When a traveller sends their dates from one of your live listings, it shows here and in your
            Messages.
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.slice(0, 50).map((r) => {
              const st = enquiryStatus(r.status);
              return (
                <li key={r.id} className="rounded-lg border border-border p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={`text-[10px] ${toneClass[st.tone]}`}>{st.label}</Badge>
                    <span className="font-semibold text-foreground">{r.traveler_name}</span>
                    <span className="text-xs text-muted-foreground">
                      about {r.listing_name} · sent {formatDay(r.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-foreground">
                    <span>{formatEnquiryDates(r.check_in, r.check_out)}</span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" /> {r.guests} {r.guests === 1 ? "guest" : "guests"}
                    </span>
                  </p>
                  <p className="mt-2 whitespace-pre-line text-muted-foreground">{r.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button asChild size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark">
                      <Link to={`/messages?to=${r.traveler_member_id}`}>
                        <MessageSquare className="mr-1 h-4 w-4" /> Reply in Messages
                      </Link>
                    </Button>
                    {r.status !== "closed" && (
                      <Button size="sm" variant="outline" disabled={markFull.isPending} onClick={() => markFull.mutate(r)}>
                        <CalendarCheck className="mr-1 h-4 w-4" /> Mark these dates full
                      </Button>
                    )}
                    {r.status === "closed" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: r.id, status: "new" })}
                      >
                        <RotateCcw className="mr-1 h-4 w-4" /> Open again
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={setStatus.isPending}
                        onClick={() => setStatus.mutate({ id: r.id, status: "closed" })}
                      >
                        <X className="mr-1 h-4 w-4" /> Close
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-xs text-muted-foreground">
          Your first message back to a traveller marks their enquiry as replied. Agree the price and how they pay
          directly with them.
        </p>
      </CardContent>
    </Card>
  );
};

export default CompanyEnquiriesCard;
