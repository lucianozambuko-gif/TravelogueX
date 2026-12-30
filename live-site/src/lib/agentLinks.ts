/**
 * Travel agents' own booking links (their affiliate links with airlines,
 * hotels, tour sites and so on). Agents add them in Dashboard > Links & WhatsApp;
 * they show on the agent's public profile and can be attached to quotes.
 *
 * Visitors always reach them through /out/<id>, never a direct link, so the
 * site's own Travelpayouts script can't swap the agent's affiliate code for
 * TravelogueX's. The database (agent_links, 20261217090000_agent_quotes_only.sql)
 * checks the same rules as validateAgentLink.
 */

export interface AgentLink {
  id: string;
  member_id: string;
  label: string;
  description: string;
  url: string;
  sort_order: number;
  clicks: number;
  created_at: string;
}

/** What a visitor sees: no address, only the site it goes to. */
export interface PublicAgentLink {
  id: string;
  label: string;
  description: string;
  host: string;
}

export const MAX_AGENT_LINKS = 20;

/** Same pattern as the database check: https, a real host name, no user name, no spaces. */
const URL_PATTERN = /^https:\/\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(:[0-9]{2,5})?([/?#]\S*)?$/;

/** First problem with a web address, or null. The database checks the same pattern. */
export function linkUrlProblem(url: string, maxLength: number): string | null {
  if (url.length > maxLength) return `That link is too long (${maxLength.toLocaleString("en-US")} characters at most).`;
  if (!url.startsWith("https://")) return "Use a secure link that starts with https://.";
  if (!URL_PATTERN.test(url)) return "That doesn't look like a web address. Copy it again from your partner's site.";
  return null;
}

export interface AgentLinkDraft {
  label: string;
  description: string;
  url: string;
}

/** First problem with a link, or null when it can be saved. */
export function validateAgentLink(d: AgentLinkDraft): string | null {
  const label = d.label.trim();
  const url = d.url.trim();
  if (label.length < 2) return "Give the link a short name, like \"Flights on Kiwi.com\".";
  if (label.length > 60) return "Keep the name under 60 characters.";
  if (d.description.trim().length > 140) return "Keep the description under 140 characters.";
  if (!url) return "Paste your affiliate link.";
  return linkUrlProblem(url, 500);
}

/** "booking.com" from "https://www.booking.com/x?aid=1". */
export function linkHost(url: string): string {
  const m = /^https:\/\/([^/?#:]+)/i.exec(url.trim());
  return m ? m[1].toLowerCase().replace(/^www\./, "") : "";
}

/** The page every agent link goes through. */
export const outPath = (linkId: string) => `/out/${linkId}`;

/** The page a quote's own flight booking link goes through. */
export const flightOutPath = (quoteId: string) => `/out/flight/${quoteId}`;
