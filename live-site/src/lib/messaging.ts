/**
 * Messages page helpers: how each conversation started, what each portal uses
 * Messages for, and who shows in the conversation list.
 */

/** One row of list_my_conversations(). */
export interface Conversation {
  other_id: string;
  full_name: string;
  avatar_url: string | null;
  profile_category: string | null;
  /** 'connection' | 'trip' | 'stay' | 'team' */
  kinds: string[];
  last_message: string | null;
  last_at: string | null;
  last_from_me: boolean | null;
  unread: number;
  can_reply: boolean;
}

export type ConversationKind = "connection" | "trip" | "stay" | "team";

const KIND_LABELS: Record<ConversationKind, string> = {
  team: "TravelogueX team",
  trip: "Trip enquiry",
  stay: "Stay enquiry",
  connection: "Connection",
};

/** Labels to show on a conversation, most specific first. */
export function conversationLabels(kinds: string[] | null | undefined): string[] {
  const order: ConversationKind[] = ["team", "trip", "stay", "connection"];
  const set = new Set(kinds ?? []);
  return order.filter((k) => set.has(k)).map((k) => KIND_LABELS[k]);
}

/** Newest first; conversations with no messages yet (new connections) go last, by name. */
export function sortConversations(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => {
    if (a.last_at && b.last_at) return b.last_at.localeCompare(a.last_at);
    if (a.last_at) return -1;
    if (b.last_at) return 1;
    return a.full_name.localeCompare(b.full_name);
  });
}

/** Filter by name or by the text of the last message. */
export function filterConversations(list: Conversation[], query: string): Conversation[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (c) => c.full_name.toLowerCase().includes(q) || (c.last_message ?? "").toLowerCase().includes(q),
  );
}

export function totalUnread(list: Conversation[] | undefined): number {
  return (list ?? []).reduce((n, c) => n + (Number(c.unread) || 0), 0);
}

/** What Messages & groups does for each portal, shown at the top of the page. */
export const PORTAL_MESSAGING: Record<string, { title: string; points: string[] }> = {
  traveler: {
    title: "Messages for travellers",
    points: [
      "Chat with your connections, and ask agents about their trips without connecting first.",
      "Answers from agents, tourism companies and the TravelogueX team land here.",
      "Join group chats for the places and travel styles you love.",
    ],
  },
  travel_blogger: {
    title: "Messages for travel bloggers",
    points: [
      "Host group chats for your followers once Creator Studio is on.",
      "Invite your connections and anyone you've talked to into your groups.",
      "Answer every follower who writes to you, on any plan.",
    ],
  },
  travel_agent: {
    title: "Messages for travel agents",
    points: [
      "Trip enquiries from travellers land here, even from people you haven't connected with.",
      "You can always answer someone who wrote to you, on any plan.",
      "Send a quote from Quotes & deposits once you've agreed the details.",
    ],
  },
  tourism_company: {
    title: "Messages for tourism companies",
    points: [
      "Stay and experience enquiries land here, next to your listings.",
      "You can always answer a guest who wrote to you, on any plan.",
      "Start a group chat for guests of a tour or community project.",
    ],
  },
};

export function portalMessaging(category: string | null | undefined) {
  return PORTAL_MESSAGING[category ?? ""] ?? PORTAL_MESSAGING.traveler;
}

/** Why the reply box is closed, in plain words. */
export function replyClosedReason(c: Pick<Conversation, "kinds" | "can_reply">, isPaid: boolean): string | null {
  if (c.can_reply) return null;
  if ((c.kinds ?? []).includes("connection") && !isPaid) {
    return "Messaging your connections comes with a paid plan. You can still answer anyone who writes to you.";
  }
  return "You can answer this member once they write to you.";
}
