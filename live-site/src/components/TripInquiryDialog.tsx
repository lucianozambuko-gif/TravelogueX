import { useState } from "react";
import { MessageSquare, Send, Lock, Crown } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useSendMessage } from "@/hooks/useMessages";
import { useMyMember } from "@/hooks/useConnections";
import { useIsViewerPaid } from "@/hooks/useSubscriptionStatus";
import { useCurrency } from "@/contexts/CurrencyContext";
import { toast } from "@/hooks/use-toast";

interface TripInquiryDialogProps {
  tripId: string;
  tripTitle: string;
  tripAuthorMemberId: string;
  tripAuthorName: string;
  children?: React.ReactNode;
}

const TripInquiryDialog = ({ tripId, tripTitle, tripAuthorMemberId, tripAuthorName, children }: TripInquiryDialogProps) => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const sendMessage = useSendMessage();
  const { data: myMember } = useMyMember();
  const { convert, format } = useCurrency();
  const upgradePrice = format(convert(5, "EUR"));
  const { isPaid, loading: subLoading } = useIsViewerPaid();

  const handleSend = async () => {
    if (!message.trim()) return;
    if (!myMember) {
      toast({ title: "Please sign in first", variant: "destructive" });
      return;
    }
    if (myMember.id === tripAuthorMemberId) {
      toast({ title: "You can't inquire about your own trip", variant: "destructive" });
      return;
    }

    try {
      await sendMessage.mutateAsync({
        receiverId: tripAuthorMemberId,
        content: message.trim(),
        tripId,
      });
      toast({ title: "Inquiry sent!", description: `Your message about "${tripTitle}" has been sent to ${tripAuthorName}.` });
      setMessage("");
      setOpen(false);
    } catch (err: any) {
      toast({
        title: "Failed to send",
        description: err?.message?.includes("row-level security")
          ? "You need an accepted connection with this member, or upgrade to premium."
          : err?.message || "Something went wrong",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children || (
          <Button variant="outline" size="sm" className="text-xs font-body gap-1.5">
            <MessageSquare className="h-3 w-3" /> Ask About This Trip
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-base text-foreground">Trip Inquiry</DialogTitle>
        </DialogHeader>

        {!subLoading && !isPaid ? (
          <div className="text-center py-4 space-y-3">
            <Lock className="h-5 w-5 text-accent mx-auto" />
            <p className="text-xs font-semibold text-foreground font-body">Premium Feature</p>
            <p className="text-xs text-muted-foreground font-body max-w-xs mx-auto">
              Sending trip inquiries is available exclusively to premium subscribers.
            </p>
            <Link to="/subscription">
              <Button size="sm" className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5">
                <Crown className="h-3 w-3" /> Upgrade to Access — {upgradePrice}/yr
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-muted/50 border border-border rounded-md p-3">
              <p className="text-xs text-muted-foreground font-body mb-1">Asking about:</p>
              <p className="text-sm font-semibold text-foreground font-body">{tripTitle}</p>
              <p className="text-xs text-muted-foreground font-body mt-0.5">by {tripAuthorName}</p>
            </div>

            <div>
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={`Hi ${tripAuthorName.split(" ")[0]}, I'm interested in your trip "${tripTitle}". I'd like to know more about...`}
                className="font-body text-sm min-h-[120px]"
                maxLength={1000}
              />
              <p className="text-[10px] text-muted-foreground font-body mt-1 text-right">
                {message.length}/1000
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setOpen(false)} className="font-body text-xs">
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSend}
                disabled={!message.trim() || sendMessage.isPending}
                className="bg-accent text-accent-foreground hover:bg-gold-dark font-body text-xs gap-1.5"
              >
                <Send className="h-3 w-3" />
                {sendMessage.isPending ? "Sending…" : "Send Inquiry"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TripInquiryDialog;
