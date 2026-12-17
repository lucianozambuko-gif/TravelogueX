import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, Loader2, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { useAgentContactOptions, useAgentWhatsApp, useSendQuoteRequest } from "@/hooks/useAgentContact";
import { whatsAppUrl } from "@/lib/whatsapp";

interface Props {
  agentId: string;
  firstName: string;
  /** Is a member signed in? */
  signedIn: boolean;
  /** Is this the agent's own profile? */
  isOwn: boolean;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

/**
 * Ways to reach a Travel Agent from their profile: a quote request (Starter and paid
 * agents) that lands in the agent's Messages, and WhatsApp (paid agents who switched it on).
 */
const AgentContactCard = ({ agentId, firstName, signedIn, isOwn }: Props) => {
  const { data: options } = useAgentContactOptions(agentId);
  const sendRequest = useSendQuoteRequest();
  const whatsApp = useAgentWhatsApp();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");

  if (!options || (!options.quote_requests && !options.whatsapp)) return null;

  if (isOwn) {
    return (
      <p className="mb-4 text-[11px] text-muted-foreground font-body">
        Visitors see {options.whatsapp ? "Request a quote and WhatsApp buttons" : "a Request a quote button"} here.
      </p>
    );
  }

  const submit = async () => {
    try {
      await sendRequest.mutateAsync({ agentId, message });
      toast({ title: "Quote request sent", description: `${firstName} can answer with a quote, which shows under Quotes on your dashboard.` });
      setOpen(false);
      setMessage("");
    } catch (e) {
      toast({ title: "Couldn't send your request", description: errorText(e), variant: "destructive" });
    }
  };

  const onWhatsApp = async () => {
    // Open the tab during the tap, so phone browsers don't block it, then point it at WhatsApp.
    const tab = window.open("", "_blank");
    try {
      const number = await whatsApp.mutateAsync(agentId);
      const url = number ? whatsAppUrl(number, `Hi ${firstName}, I found you on TravelogueX and would like a quote for a trip.`) : "";
      if (!url) {
        tab?.close();
        toast({ title: "WhatsApp isn't available", description: `Send ${firstName} a quote request instead.` });
        return;
      }
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (e) {
      tab?.close();
      toast({ title: "Couldn't open WhatsApp", description: errorText(e), variant: "destructive" });
    }
  };

  return (
    <div className="mb-4 space-y-2">
      {signedIn ? (
        <div className="flex flex-col gap-2">
          {options.quote_requests && (
            <Button onClick={() => setOpen(true)} className="w-full gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">
              <FileText className="h-4 w-4" /> Request a quote
            </Button>
          )}
          {options.whatsapp && (
            <Button
              variant="outline"
              onClick={onWhatsApp}
              disabled={whatsApp.isPending}
              className="w-full gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10 font-body text-sm"
            >
              {whatsApp.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
              WhatsApp {firstName}
            </Button>
          )}
        </div>
      ) : (
        <Link to="/login">
          <Button className="w-full gap-1.5 bg-accent text-accent-foreground hover:bg-gold-dark font-body text-sm">
            <FileText className="h-4 w-4" /> Sign in to request a quote
          </Button>
        </Link>
      )}
      <p className="text-[10px] text-muted-foreground font-body">
        Quotes are free and nothing is paid on TravelogueX. Any booking is between you and {firstName}.
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display">Request a quote from {firstName}</DialogTitle>
            <DialogDescription className="font-body">
              Say where and when you'd like to go, how many people, and your budget. {firstName} can answer with a quote, which shows under Quotes on your dashboard.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="quote-request" className="text-xs">Your trip</Label>
            <Textarea
              id="quote-request"
              rows={5}
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Zanzibar for 2 adults, 10 to 17 March, beach hotel, about R30,000 in total"
            />
            <p className="text-[10px] text-muted-foreground text-right">{message.trim().length}/2000</p>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={sendRequest.isPending || message.trim().length < 10} className="gap-1.5">
              {sendRequest.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Send request
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AgentContactCard;
