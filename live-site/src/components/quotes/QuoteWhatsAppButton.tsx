import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMemberContact } from "@/hooks/usePlan";
import type { AgentQuote } from "@/lib/agentQuotes";
import { quoteWhatsAppText, quoteWhatsAppUrl } from "@/lib/quoteShare";
import { SITE_URL } from "@/lib/siteUrl";

/**
 * Opens the agent's own WhatsApp with the quote written out, ready to send. It goes to the
 * member's chat when the agent may see their number (get_member_contact decides), and
 * otherwise lets the agent pick the contact.
 */
const QuoteWhatsAppButton = ({ quote, travellerName }: { quote: AgentQuote; travellerName: string }) => {
  const { data: contact } = useMemberContact(quote.traveler_member_id);
  const href = quoteWhatsAppUrl(contact?.whatsapp_number, quoteWhatsAppText(quote, travellerName, SITE_URL));
  return (
    <Button
      asChild
      size="sm"
      variant="outline"
      className="text-xs gap-1.5 border-emerald-500/40 text-emerald-600 hover:bg-emerald-500/10"
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="h-3 w-3" /> Send on WhatsApp
      </a>
    </Button>
  );
};

export default QuoteWhatsAppButton;
