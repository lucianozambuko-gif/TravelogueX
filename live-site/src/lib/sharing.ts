/** One sharing toolkit for trips and articles. */
export const SHARE_CHANNELS = [
  { id: "whatsapp", label: "WhatsApp" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
  { id: "telegram", label: "Telegram" },
  { id: "email", label: "Email" },
] as const;

export type ShareChannel = (typeof SHARE_CHANNELS)[number]["id"];

export function shareHref(channel: ShareChannel, url: string, message: string, subject: string): string {
  const u = encodeURIComponent(url);
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(`${message} ${url}`.trim())}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${u}`;
    case "linkedin":
      return `https://www.linkedin.com/sharing/share-offsite/?url=${u}`;
    case "x":
      return `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${u}`;
    case "telegram":
      return `https://t.me/share/url?url=${u}&text=${encodeURIComponent(message)}`;
    case "email":
      return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`${message}\n\n${url}`)}`;
  }
}
