import type { AgentQuote } from "@/lib/agentQuotes";
import { formatRand } from "@/lib/agentQuotes";
import { formatDay } from "@/lib/formatDay";
import { whatsAppUrl } from "@/lib/whatsapp";

/** Sending a quote to the member outside the site: the WhatsApp text and what to say about the email. */

type ShareableQuote = Pick<AgentQuote, "title" | "total_price" | "travel_start" | "travel_end" | "travellers" | "valid_until">;

export function quoteWhatsAppText(q: ShareableQuote, travellerName: string, siteUrl: string): string {
  const lines = [`*${q.title}*`, `Total price: ${formatRand(q.total_price)}`];
  if (q.travel_start && q.travel_end) lines.push(`Dates: ${formatDay(q.travel_start)} to ${formatDay(q.travel_end)}`);
  else if (q.travel_start) lines.push(`Dates: from ${formatDay(q.travel_start)}`);
  if (q.travellers) lines.push(`Travellers: ${q.travellers}`);
  lines.push(`Valid until: ${formatDay(q.valid_until)}`);
  return [
    `Hi ${travellerName.trim().split(" ")[0]}, here is your quote from me on TravelogueX.`,
    lines.join("\n"),
    `See everything that's included, and accept or decline it: ${siteUrl}/dashboard?section=quotes`,
  ].join("\n\n");
}

/** Opens the member's chat when their number is known; otherwise WhatsApp asks which contact to send to. */
export function quoteWhatsAppUrl(number: string | null | undefined, text: string): string {
  return whatsAppUrl(number ?? "", text) || `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export interface QuoteEmailResult {
  emailed: boolean;
  reason?: string;
}

/** What the agent reads about the email. */
export function quoteEmailMessage(r: QuoteEmailResult, name: string): string {
  if (r.emailed) return `Emailed to ${name}.`;
  switch (r.reason) {
    case "already_sent":
      return `This version was already emailed to ${name}.`;
    case "limit":
      return `Not emailed: ${name} has had several emails about your quotes already.`;
    case "no_email":
      return `Not emailed: ${name} has no confirmed email address.`;
    case "closed":
      return "Not emailed: this quote is no longer open.";
    case "not_configured":
      return "Not emailed: quote emails aren't switched on yet.";
    default:
      return "The email didn't go out. You can try again from Quotes.";
  }
}
