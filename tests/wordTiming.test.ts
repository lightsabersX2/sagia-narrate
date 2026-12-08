import { describe, expect, it } from "vitest";
import { estimateWordTimeline, wordAtRatio, measuredWordTimeline, wordAtTime } from "../src/utils/wordTiming";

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

describe("measured word times", () => {
  it("builds a timeline in seconds when every word has a time", () => {
    const t = measuredWordTimeline("Once upon a time.", [30, 60, 62, 90, 92, 100, 102, 140]);
    expect(t?.map((w) => [w.from, w.to])).toEqual([[0.3, 0.6], [0.62, 0.9], [0.92, 1], [1.02, 1.4]]);
  });

  it("refuses times that do not fit the words", () => {
    expect(measuredWordTimeline("Once upon a time.", [30, 60])).toBeNull();
    expect(measuredWordTimeline("Once upon a time.", null)).toBeNull();
  });

  it("finds no word during the silence before the first one, then the word being spoken", () => {
    const t = measuredWordTimeline("Once upon a time.", [30, 60, 62, 90, 92, 100, 102, 140])!;
    expect(wordAtTime(t, 0.1)).toBeNull();
    expect(wordAtTime(t, 0.7)?.start).toBe(5);
    expect(wordAtTime(t, 5)?.start).toBe(12);
  });
});
