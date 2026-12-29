import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanPagePath, HELP_LINKS } from "../../../supabase/functions/_shared/helpGuide";
import { missingToPublish, type ArticleDraft } from "@/pages/ArticleEditorPage";
import { parseVideoLink, videoLabel, videoLinkProblem, videoState } from "@/lib/videoLinks";

const id = "dQw4w9WgXcQ";

describe("video links", () => {
  it("reads every usual YouTube address", () => {
    for (const link of [`https://www.youtube.com/watch?v=${id}&t=10s`, `https://youtu.be/${id}?si=abc`, `youtube.com/live/${id}?feature=share`, `https://m.youtube.com/watch?v=${id}`]) {
      expect(parseVideoLink(link)?.url).toBe(`https://www.youtube.com/watch?v=${id}`);
    }
    expect(parseVideoLink(`https://youtube.com/shorts/${id}`)).toMatchObject({ tall: true, url: `https://www.youtube.com/shorts/${id}` });
  });
  it("reads the other services", () => {
    const embed = (link: string) => parseVideoLink(link)?.embed("traveloguex.com");
    expect(embed("https://vimeo.com/76979871")).toContain("player.vimeo.com/video/76979871");
    expect(embed("https://www.tiktok.com/@some.one/video/7212345678901234567?lang=en")).toContain("/player/v1/7212345678901234567");
    expect(embed("https://www.facebook.com/somepage/videos/a-title/1234567890/")).toContain(encodeURIComponent("https://www.facebook.com/somepage/videos/1234567890"));
    expect(embed("https://www.facebook.com/watch/live/?v=1234567890")).toContain("plugins/video.php");
    expect(embed("https://www.twitch.tv/SomeChannel")).toBe("https://player.twitch.tv/?channel=somechannel&parent=traveloguex.com&autoplay=true");
  });
  it("refuses other pages and look-alikes", () => {
    for (const link of ["", "hello", "javascript:alert(1)", `https://youtube.com.evil.com/watch?v=${id}`, "https://www.youtube.com/@channel", "https://www.twitch.tv/directory", "https://example.com/video.mp4"]) {
      expect(parseVideoLink(link)).toBeNull();
    }
    expect(videoLinkProblem("https://fb.watch/abc/")).toContain("short link");
    expect(videoLinkProblem("https://www.instagram.com/reel/abc/")).toContain("Instagram");
    expect(videoLinkProblem(`https://youtu.be/${id}`)).toBeNull();
  });
  it("saves only addresses the database accepts", () => {
    const sql = readFileSync("supabase/migrations/20261229190000_article_videos.sql", "utf8");
    const rule = new RegExp(/_url ~ '([^']+)'/.exec(sql)![1].replace("[:space:]", "\\s"));
    for (const link of [`https://youtu.be/${id}`, `https://youtube.com/shorts/${id}`, "vimeo.com/76979871", "https://tiktok.com/@a/video/7212345678901234567", "https://facebook.com/reel/1234567890", "twitch.tv/videos/123456789"]) {
      expect(parseVideoLink(link)!.url).toMatch(rule);
    }
  });
});

describe("live streams", () => {
  const start = Date.parse("2027-01-03T16:00:00Z");
  const story = { video_url: `https://youtu.be/${id}`, live_at: new Date(start).toISOString() };
  it("goes from upcoming to live to replay", () => {
    expect(videoState(story, start - 1)).toBe("upcoming");
    expect(videoState(story, start + 60_000)).toBe("live");
    expect(videoState(story, start + 5 * 3_600_000)).toBe("replay");
    expect(videoLabel({ video_url: null, live_at: null })).toBeNull();
  });
  it("needs a link, a start time and only a few words", () => {
    const draft: ArticleDraft = { look: "classic", slides: [], kind: "live", video: `https://youtu.be/${id}`, liveAt: "2027-01-03T18:00", title: "Sunrise from the pier", body: "word ".repeat(10), destination: "Durban", country: "South Africa", category: "x", tags: "", cover: "c.jpg", likes: false, comments: false, sharing: false };
    expect(missingToPublish(draft)).toEqual([]);
    expect(missingToPublish({ ...draft, video: "nope", liveAt: "" })).toHaveLength(2);
    expect(missingToPublish({ ...draft, kind: "text" })).toEqual(["at least 50 words"]);
  });
});

describe("the new name", () => {
  it("keeps old links and their WhatsApp previews working", () => {
    expect(readFileSync("src/App.tsx", "utf8")).toContain('path="/travel-articles/*"');
    const rules = JSON.parse(readFileSync("vercel.json", "utf8")).rewrites.map((r: { source: string }) => r.source);
    expect(rules).toEqual(expect.arrayContaining(["/travel-stories/:slug([a-z0-9-]+)", "/travel-articles/:slug([a-z0-9-]+)"]));
    expect(HELP_LINKS.some((l) => l.path === "/travel-stories")).toBe(true);
    expect(cleanPagePath("/travel-stories/write")).toBe("/travel-stories/write");
  });
});
