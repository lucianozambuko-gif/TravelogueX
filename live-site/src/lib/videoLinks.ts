/**
 * Videos and live streams in articles are links, never uploads: the author's own
 * YouTube, Facebook, TikTok, Vimeo or Twitch page keeps the video. The player address
 * is always built here from the video's id, so a link can't open any other page.
 */
export type VideoPlatform = "YouTube" | "Facebook" | "TikTok" | "Vimeo" | "Twitch";

export interface VideoLink {
  platform: VideoPlatform;
  /** Clean address, saved with the article and used for "Open on YouTube". */
  url: string;
  /** Address of the player. `host` is our own domain, which Twitch asks for. */
  embed: (host: string) => string;
  /** Upright phone video. */
  tall: boolean;
}

export const VIDEO_PLATFORMS = "YouTube, Facebook, TikTok, Vimeo or Twitch";
const TWITCH_PAGES = new Set(["directory", "downloads", "jobs", "login", "p", "search", "settings", "signup", "store", "subscriptions", "turbo", "wallet"]);

/** Reads a pasted link. Null when it isn't one video or stream on a service we can play. */
export function parseVideoLink(raw: string): VideoLink | null {
  const text = raw.trim();
  if (!text) return null;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^(www|m|web|mobile)\./, "");
  const path = u.pathname.replace(/\/+$/, "");

  if (host === "youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com" || host === "music.youtube.com") {
    const inPath = host === "youtu.be" ? /^\/([\w-]{11})$/.exec(path) : /^\/(?:shorts|live|embed)\/([\w-]{11})$/.exec(path);
    const id = inPath?.[1] ?? (path === "/watch" ? /^[\w-]{11}$/.exec(u.searchParams.get("v") ?? "")?.[0] : undefined);
    if (!id) return null;
    const tall = path.startsWith("/shorts/");
    return {
      platform: "YouTube", tall,
      url: tall ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
      embed: () => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`,
    };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = /^\/(?:video\/)?(\d{5,12})(?:\/([0-9a-f]{6,20}))?$/.exec(path);
    if (!m) return null;
    const key = m[2] ?? /^[0-9a-f]{6,20}$/.exec(u.searchParams.get("h") ?? "")?.[0];
    return {
      platform: "Vimeo", tall: false,
      url: `https://vimeo.com/${m[1]}${key ? `/${key}` : ""}`,
      embed: () => `https://player.vimeo.com/video/${m[1]}?autoplay=1&dnt=1${key ? `&h=${key}` : ""}`,
    };
  }

  if (host === "tiktok.com") {
    const m = /^\/@([\w.-]{1,40})\/video\/(\d{10,25})$/.exec(path);
    if (!m) return null;
    return {
      platform: "TikTok", tall: true,
      url: `https://www.tiktok.com/@${m[1]}/video/${m[2]}`,
      embed: () => `https://www.tiktok.com/player/v1/${m[2]}?autoplay=1&rel=0`,
    };
  }

  if (host === "facebook.com") {
    const id = /^\/watch(?:\/live)?$/.test(path) ? /^\d{5,25}$/.exec(u.searchParams.get("v") ?? "")?.[0] : undefined;
    const reel = /^\/reel\/(\d{5,25})$/.exec(path);
    const page = /^\/([\w.-]{1,80})\/videos\/(?:[^/]+\/)?(\d{5,25})$/.exec(path);
    const url = id ? `https://www.facebook.com/watch/?v=${id}`
      : reel ? `https://www.facebook.com/reel/${reel[1]}`
      : page ? `https://www.facebook.com/${page[1]}/videos/${page[2]}`
      : null;
    if (!url) return null;
    return {
      platform: "Facebook", tall: !!reel, url,
      embed: () => `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true`,
    };
  }

  if (host === "twitch.tv") {
    const video = /^\/videos\/(\d{5,15})$/.exec(path);
    const channel = /^\/(\w{3,25})$/.exec(path);
    if (!video && (!channel || TWITCH_PAGES.has(channel[1].toLowerCase()))) return null;
    const query = video ? `video=${video[1]}` : `channel=${channel![1].toLowerCase()}`;
    return {
      platform: "Twitch", tall: false,
      url: video ? `https://www.twitch.tv/videos/${video[1]}` : `https://www.twitch.tv/${channel![1].toLowerCase()}`,
      embed: (parent) => `https://player.twitch.tv/?${query}&parent=${encodeURIComponent(parent)}&autoplay=true`,
    };
  }
  return null;
}

/** What to tell an author whose link can't be used. */
export function videoLinkProblem(raw: string): string | null {
  if (!raw.trim() || parseVideoLink(raw)) return null;
  if (/fb\.watch|facebook\.com\/share|v[mt]\.tiktok\.com|tiktok\.com\/t\//i.test(raw)) {
    return "This is a short link. Open it in your browser, then copy the full address of the video from the top of the page.";
  }
  if (/tiktok\.com\/@[^/]+\/live/i.test(raw)) return "TikTok doesn't let other websites show its live streams. Use YouTube, Facebook or Twitch for a live stream.";
  if (/instagram\.com/i.test(raw)) return `Instagram videos can't be added here. Use a link from ${VIDEO_PLATFORMS}.`;
  return `Paste the link to one video from ${VIDEO_PLATFORMS}.`;
}

/** After this we call it a replay. The services don't tell us when a stream really ends. */
const LIVE_HOURS = 4;

export type VideoState = "video" | "upcoming" | "live" | "replay";

export function videoState(a: { video_url?: string | null; live_at?: string | null }, now = Date.now()): VideoState | null {
  if (!a.video_url) return null;
  if (!a.live_at) return "video";
  const start = new Date(a.live_at).getTime();
  if (now < start) return "upcoming";
  return now < start + LIVE_HOURS * 3_600_000 ? "live" : "replay";
}

/** "3 Jan 2027, 18:00" in the reader's own time zone. */
export function formatLiveTime(value: string): string {
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function videoLabel(a: { video_url?: string | null; live_at?: string | null; slide_count?: number }, now = Date.now()): string | null {
  if (a.slide_count) return `Slide show, ${a.slide_count} slides`;
  switch (videoState(a, now)) {
    case "video": return "Video";
    case "upcoming": return `Live on ${formatLiveTime(a.live_at!)}`;
    case "live": return "Live stream";
    case "replay": return "Live replay";
    default: return null;
  }
}

/** Value for a date and time field, in the author's own time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
