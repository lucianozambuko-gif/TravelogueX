/** Client side of the in-app help assistant (the answers come from the ai-help-assistant function). */

export interface HelpLink {
  path: string;
  label: string;
}

export interface HelpMessage {
  role: "user" | "assistant";
  content: string;
  links?: HelpLink[];
  error?: boolean;
}

/** Earlier turns sent with a question (the function keeps 6 at most). */
export const HISTORY_SENT = 6;
export const QUESTION_MAX = 500;

const GENERAL = [
  "What is TravelogueX?",
  "Which portal should I choose?",
  "What do the plans include?",
  "How does the AI Trip Builder work?",
];

const BY_PORTAL: Record<string, string[]> = {
  traveler: [
    "How do I share a trip I've taken?",
    "How do I message a trip's author?",
    "How do I plan a trip with AI?",
    "Where do I keep my tickets and bookings?",
  ],
  travel_blogger: [
    "How do I get my referral links?",
    "How do I earn from bookings?",
    "When do partner payouts happen?",
    "How do priority listing slots work?",
  ],
  travel_agent: [
    "How do I send a quote and take a deposit?",
    "Where do trip enquiries show up?",
    "How do I list an organised trip?",
    "How do I withdraw from my wallet?",
  ],
  tourism_company: [
    "How do I add a stay or tour listing?",
    "How do I turn on my company page?",
    "Where do stay enquiries arrive?",
    "How do I choose my priority slots?",
  ],
};

/** Suggested first questions for this member's portal (or a visitor). */
export function starterQuestions(portal?: string | null): string[] {
  return (portal && BY_PORTAL[portal]) || GENERAL;
}

/** Only in-app paths are shown as links (the server already limits them to known pages). */
export function safeHelpLinks(raw: unknown): HelpLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (l): l is HelpLink =>
        !!l &&
        typeof (l as HelpLink).path === "string" &&
        typeof (l as HelpLink).label === "string" &&
        /^\/(?!\/)[A-Za-z0-9\-_/?=&.]*$/.test((l as HelpLink).path),
    )
    .slice(0, 3)
    .map((l) => ({ path: l.path, label: l.label.slice(0, 40) }));
}

/** What is sent as history: the last few real turns, without error notes or links. */
export function historyForRequest(messages: HelpMessage[]): { role: "user" | "assistant"; content: string }[] {
  return messages
    .filter((m) => !m.error)
    .slice(-HISTORY_SENT)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }));
}

/** The page being viewed, for context: path plus the dashboard section, nothing else. */
export function pageForRequest(pathname: string, search: string): string {
  const section = new URLSearchParams(search).get("section");
  return section && /^[a-z]{2,20}$/.test(section) ? `${pathname}?section=${section}` : pathname;
}
