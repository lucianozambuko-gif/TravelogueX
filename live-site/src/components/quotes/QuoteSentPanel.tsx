import { Check, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import QuoteWhatsAppButton from "@/components/quotes/QuoteWhatsAppButton";
import type { AgentQuote } from "@/lib/agentQuotes";
import { QUOTE_EMAILS_ON } from "@/lib/quoteEmailSwitch";
import { quoteEmailMessage, type QuoteEmailResult } from "@/lib/quoteShare";

interface Props {
  quote: AgentQuote;
  travellerName: string;
  /** Undefined while the email is on its way. */
  email?: QuoteEmailResult;
  onClose: () => void;
}

/** After a quote is saved: where it went, and the WhatsApp button. */
const QuoteSentPanel = ({ quote, travellerName, email, onClose }: Props) => {
  const first = travellerName.split(" ")[0];
  return (
    <div className="space-y-4 font-body text-sm">
      <ul className="space-y-2" aria-live="polite">
        <li className="flex items-start gap-2">
          <Check className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
          <span>On {first}'s dashboard, to accept or decline.</span>
        </li>
        {QUOTE_EMAILS_ON && (
          <li className="flex items-start gap-2">
            {!email ? (
              <Loader2 className="h-4 w-4 mt-0.5 shrink-0 animate-spin text-muted-foreground" />
            ) : email.emailed ? (
              <Check className="h-4 w-4 mt-0.5 shrink-0 text-emerald-600" />
            ) : (
              <Mail className="h-4 w-4 mt-0.5 shrink-0 text-muted-foreground" />
            )}
            <span>{email ? quoteEmailMessage(email, first) : `Emailing ${first}…`}</span>
          </li>
        )}
      </ul>
      <p className="text-xs text-muted-foreground">
        To send it on WhatsApp too, press the button. WhatsApp opens with the quote written out, and you press send.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" className="text-xs" onClick={onClose}>Done</Button>
        <QuoteWhatsAppButton quote={quote} travellerName={travellerName} />
      </div>
    </div>
  );
};

export default QuoteSentPanel;
