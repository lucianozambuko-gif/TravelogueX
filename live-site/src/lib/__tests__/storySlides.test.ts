import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TEXT_LOOKS } from "@/lib/articles";
import * as rules from "@/lib/storySlides";
import { videoLabel } from "@/lib/videoLinks";
import { missingToPublish, type ArticleDraft } from "@/pages/ArticleEditorPage";

const { newSlide, showSeconds, silentSeconds, slideFiles, slidesMissing } = rules;
const sql = readFileSync("supabase/migrations/20261229210000_story_slides.sql", "utf8");
const draft: ArticleDraft = {
  kind: "slides", video: "", liveAt: "", look: "classic", slides: [newSlide({ photo: "a.jpg" }), newSlide({ text: "Hello" })],
  title: "Three days in Durban", body: "word ".repeat(10), destination: "Durban", country: "South Africa", category: "x", tags: "", cover: "c.jpg", likes: false, comments: false, sharing: false,
};

describe("slide shows", () => {
  it("needs two filled slides and only a few words", () => {
    expect(missingToPublish(draft)).toEqual([]);
    expect(missingToPublish({ ...draft, slides: [newSlide({ photo: "a.jpg" })] })).toEqual(["at least 2 slides"]);
    expect(slidesMissing([...draft.slides, newSlide({ text: "  " })])).toEqual(["a picture or words on slide 3"]);
    expect(missingToPublish({ ...draft, kind: "text" })).toEqual(["at least 50 words"]);
  });
  it("limits the sound of the whole show", () => {
    const long = Array.from({ length: 4 }, () => newSlide({ photo: "a.jpg", sound: "a.mp3", secs: 170 }));
    expect(showSeconds(long)).toBe(680);
    expect(slidesMissing(long)).toHaveLength(1);
  });
  it("gives readers time on a slide without sound", () => {
    expect(silentSeconds(newSlide())).toBe(5);
    expect(silentSeconds(newSlide({ text: "word ".repeat(30) }))).toBe(14);
  });
  it("lists every file, so unused ones can be removed", () => {
    expect(slideFiles([newSlide({ photo: "a.jpg", sound: "b.mp3" }), newSlide()])).toEqual(["a.jpg", "b.mp3"]);
  });
  it("is labelled on the cards", () => {
    expect(videoLabel({ video_url: null, slide_count: 6 })).toBe("Slide show, 6 slides");
    expect(videoLabel({ video_url: null, slide_count: 0 })).toBeNull();
  });
});

describe("the database has the same rules", () => {
  it("limits", () => {
    expect(sql).toContain(`> ${rules.MAX_SLIDES} THEN`);
    expect(sql).toContain(`length(_text) > ${rules.MAX_SLIDE_TEXT}`);
    expect(sql).toContain(`_secs > ${rules.MAX_SLIDE_SECONDS}`);
    expect(sql).toContain(`_total > ${rules.MAX_SHOW_SECONDS}`);
  });
  it("looks, layouts and colours", () => {
    for (const { value } of [...TEXT_LOOKS, ...rules.SLIDE_LOOKS, ...rules.SLIDE_COLORS]) expect(sql).toContain(`'${value}'`);
  });
});
