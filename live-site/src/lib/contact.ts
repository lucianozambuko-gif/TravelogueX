/** Public contact details for TravelogueX, as shown on the Contact page. */
export const CONTACT_EMAIL = "admin@traveloguex.com";

export const CONTACT_ADDRESS_LINES = [
  "Uniworks Consulting Pty Ltd",
  "44 Elland Road",
  "Manor Gardens",
  "Durban 4001",
  "Republic of South Africa",
] as const;

export const CONTACT_MESSAGE_MAX = 2000;

export interface ContactMessage {
  name: string;
  email: string;
  subject: string;
  message: string;
}

/** Returns a problem to show, or null when the message can be sent. */
export function contactMessageProblem(input: ContactMessage, signedIn: boolean): string | null {
  if (!signedIn && input.name.trim().length < 2) return "Add your name.";
  if (!signedIn && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "Add an email address we can reply to.";
  if (input.message.trim().length < 5) return "Write a short message.";
  if (input.message.length > CONTACT_MESSAGE_MAX) return `Keep the message under ${CONTACT_MESSAGE_MAX} characters.`;
  return null;
}

/** Subject used when the message is saved as a support request. */
export function contactSubject(input: ContactMessage): string {
  const s = input.subject.trim();
  return (s || "Message from the Contact page").slice(0, 150);
}

/** A mailto: link that opens the visitor's own email app with the message filled in. */
export function buildContactMailto(input: ContactMessage): string {
  const body = [
    input.message.trim(),
    "",
    `From: ${input.name.trim()}${input.email.trim() ? ` <${input.email.trim()}>` : ""}`,
  ].join("\n");
  const params = new URLSearchParams({ subject: contactSubject(input), body });
  // URLSearchParams writes spaces as "+", which mail apps show literally.
  return `mailto:${CONTACT_EMAIL}?${params.toString().replace(/\+/g, "%20")}`;
}
