import { describe, expect, it } from "vitest";
import { estimateWordTimeline, wordAtRatio } from "../src/utils/wordTiming";

describe("estimateWordTimeline", () => {
  const text = "High above the city, on a tall column. “Bonjour,” dit le Loup.";
  const timeline = estimateWordTimeline(text);

  it("finds every word with its offsets", () => {
    expect(timeline.map((w) => text.slice(w.start, w.end))).toEqual([
      "High", "above", "the", "city", "on", "a", "tall", "column", "Bonjour", "dit", "le", "Loup",
    ]);
  });

  it("covers the clip from start to end in order", () => {
    expect(timeline[0].from).toBe(0);
    expect(timeline.at(-1)!.to).toBeCloseTo(1);
    timeline.slice(1).forEach((w, i) => expect(w.from).toBeCloseTo(timeline[i].to));
  });

  it("gives a word before a full stop more time than the same word mid-sentence", () => {
    const [a, b] = estimateWordTimeline("tall tall.").map((w) => w.to - w.from);
    expect(b).toBeGreaterThan(a);
  });
});

describe("wordAtRatio", () => {
  it("returns the word playing at that point", () => {
    const timeline = estimateWordTimeline("one two three");
    expect(wordAtRatio(timeline, 0)!.start).toBe(0);
    expect(wordAtRatio(timeline, 0.99)!.start).toBe(8);
    expect(wordAtRatio([], 0.5)).toBeNull();
  });
});
