import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_STORIES } from "../src/data/demoStories";
import { hashCacheKey } from "../src/services/audioCacheDb";
import { getNextTextChunk } from "../src/utils/textChunking";
import { fingerprintText, sanitizeTtsText } from "../src/utils/ttsText";
import { isRecordedVoiceSelected } from "../src/services/demoAudio";
import { measuredWordTimeline } from "../src/utils/wordTiming";

const dir = join(__dirname, "../public/demo/kokoro");
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
const timings = JSON.parse(readFileSync(join(dir, "timings.json"), "utf8"));

// Fails when a sample story, the chunker or the text clean-up changed without `npm run render:demo`.
describe.each(DEMO_STORIES)("recording of $id", (story) => {
  it("matches the story text and the player's chunks", async () => {
    const rec = manifest.stories[story.id];
    expect([rec.engine, rec.voice]).toEqual([story.engine, story.voice]);
    expect(rec.fingerprint).toBe(fingerprintText(story.content));
    let pos = 0;
    let first = true;
    for (const [start, end] of rec.chunks) {
      const chunk = getNextTextChunk(story.content, pos, first)!;
      expect([chunk.startPos, chunk.endPos]).toEqual([start, end]);
      const key = await hashCacheKey(story.engine, story.voice, 1, sanitizeTtsText(chunk.text));
      expect(existsSync(join(dir, manifest.files[key]))).toBe(true);
      pos = end;
      first = false;
    }
    expect(getNextTextChunk(story.content, pos, first)).toBeNull();
  });

  // Fails when the recordings changed without `npm run align:demo`.
  it("has measured word times for every clip, in order", () => {
    const rec = manifest.stories[story.id];
    expect(timings.stories[story.id].fingerprint).toBe(rec.fingerprint);
    for (const [start, end] of rec.chunks) {
      const timeline = measuredWordTimeline(story.content.slice(start, end), timings.stories[story.id].clips[String(start)]);
      expect(timeline).not.toBeNull();
      for (let i = 1; i < timeline!.length; i++) expect(timeline![i].from).toBeGreaterThanOrEqual(timeline![i - 1].from);
    }
  });
});

describe("recorded voice label", () => {
  it("only appears for a real recording with the selected source", () => {
    expect(isRecordedVoiceSelected(null, "kokoro")).toBe(false);
    expect(isRecordedVoiceSelected({ engine: "kokoro" }, "device")).toBe(false);
    expect(isRecordedVoiceSelected({ engine: "kokoro" }, "kokoro")).toBe(true);
    expect(isRecordedVoiceSelected({ engine: "gemini" }, "gemini")).toBe(true);
  });
});
