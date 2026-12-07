import { describe, expect, it } from "vitest";
import { getChapterAtPosition, parseChapters } from "../src/utils/chapters";

describe("parseChapters", () => {
  it("finds explicit headings and an opening before them", () => {
    const text = "A long introduction that comes before any heading.\n\nChapter 1\nIt begins.\n\nChapter 2: The end\nIt ends.";
    const chapters = parseChapters(text);
    expect(chapters.map((c) => c.title)).toEqual(["Opening", "Chapter 1", "Chapter 2: The end"]);
    expect(chapters[1].startPos).toBe(text.indexOf("Chapter 1"));
    expect(chapters.at(-1)!.endPos).toBe(text.length);
  });

  it("strips Markdown heading marks", () => {
    expect(parseChapters("# Prologue\nText")[0].title).toBe("Prologue");
  });

  it("falls back to paragraph sections without headings", () => {
    const chapters = parseChapters("First paragraph of the tale.\n\nSecond paragraph of the tale.");
    expect(chapters).toHaveLength(2);
    expect(chapters.every((c) => !c.isExplicit)).toBe(true);
  });

  it("returns nothing for empty text", () => {
    expect(parseChapters("   ")).toEqual([]);
  });
});

describe("getChapterAtPosition", () => {
  it("returns the chapter that contains the position", () => {
    const text = "Chapter 1\nAlpha.\n\nChapter 2\nBeta.";
    const chapters = parseChapters(text);
    expect(getChapterAtPosition(chapters, text.indexOf("Beta"))!.title).toBe("Chapter 2");
    expect(getChapterAtPosition([], 3)).toBeNull();
  });
});
