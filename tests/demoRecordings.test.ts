import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_STORIES } from "../src/data/demoStories";
import { hashCacheKey } from "../src/services/audioCacheDb";
import { getNextTextChunk } from "../src/utils/textChunking";
import { fingerprintText, sanitizeTtsText } from "../src/utils/ttsText";

const dir = join(__dirname, "../public/demo/kokoro");
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));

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
});
