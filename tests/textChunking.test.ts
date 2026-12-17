import { describe, expect, it } from "vitest";
import { getNextTextChunk } from "../src/utils/textChunking";

describe("getNextTextChunk", () => {
  it("returns the whole text when it fits in one chunk", () => {
    const text = "A short story.";
    expect(getNextTextChunk(text, 0, true)).toEqual({ text, startPos: 0, endPos: text.length });
  });

  it("returns null at the end and for trailing whitespace", () => {
    expect(getNextTextChunk("Done.", 5, false)).toBeNull();
    expect(getNextTextChunk("Done.   \n", 5, false)).toBeNull();
  });

  it("keeps the first chunk under 260 characters and ends it on a sentence", () => {
    const sentence = "The swallow flew over the city at night. ";
    const text = sentence.repeat(20);
    const chunk = getNextTextChunk(text, 0, true)!;
    expect(chunk.text.length).toBeLessThanOrEqual(260);
    expect(chunk.text.trimEnd().endsWith(".")).toBe(true);
  });

  it("can bound every mobile chunk while preserving all text", () => {
    const text = "A sentence for a long synthetic story. ".repeat(1600);
    let position = 0;
    let count = 0;
    while (true) {
      const chunk = getNextTextChunk(text, position, count === 0, 260);
      if (!chunk) break;
      expect(chunk.text.length).toBeLessThanOrEqual(260);
      expect(chunk.text).toBe(text.slice(chunk.startPos, chunk.endPos));
      position = chunk.endPos;
      count++;
    }
    expect(position).toBe(text.length);
    expect(count).toBeGreaterThan(1);
  });

  it("covers the whole text without gaps or overlaps", () => {
    const text = "One sentence here. ".repeat(80) + "\n\n" + "Another paragraph follows. ".repeat(60);
    let pos = 0;
    let first = true;
    let rebuilt = "";
    for (;;) {
      const chunk = getNextTextChunk(text, pos, first);
      if (!chunk) break;
      expect(chunk.startPos).toBe(pos);
      expect(text.slice(chunk.startPos, chunk.endPos)).toBe(chunk.text);
      rebuilt += chunk.text;
      pos = chunk.endPos;
      first = false;
    }
    expect(rebuilt.trimEnd()).toBe(text.trimEnd());
  });
});
