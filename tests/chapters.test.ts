import { describe, expect, it } from "vitest";
import { chapterLabelPrefix, estimateMinutes, getChapterAtPosition, parseChapters } from "../src/utils/chapters";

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

describe("parseChapters, other languages and weak headings", () => {
  it("finds Swedish and French chapter words", () => {
    const sv = parseChapters("Kapitel 1\nDet började.\n\nKapitel 2: Slutet\nDet slutade.");
    expect(sv.map((c) => c.title)).toEqual(["Kapitel 1", "Kapitel 2: Slutet"]);
    expect(sv.every((c) => c.kind === "chapter")).toBe(true);
    const fr = parseChapters("Chapitre un\nIl était une fois.\n\nÉpilogue\nFin.");
    expect(fr.map((c) => c.title)).toEqual(["Chapitre un", "Épilogue"]);
    expect(parseChapters("Förord\nText här.\n\nDel 2\nMer text.")).toHaveLength(2);
  });

  it("accepts lone Roman numerals and capital lines when there are at least two", () => {
    const text = "I\n\nThe first part of the tale.\n\nII\n\nThe second part of the tale.";
    expect(parseChapters(text).map((c) => c.title)).toEqual(["I", "II"]);
    const caps = "THE POND\n\nDucks swam.\n\nTHE WINTER\n\nIt froze.";
    expect(parseChapters(caps).map((c) => c.title)).toEqual(["THE POND", "THE WINTER"]);
  });

  it("ignores a single weak heading and numbered list items inside paragraphs", () => {
    const text = "Shopping list:\n1. Milk\n2. Bread\n\nThat was all for today.";
    expect(parseChapters(text).every((c) => c.kind === "section")).toBe(true);
  });
});

describe("parseChapters, automatic parts", () => {
  const paragraph = (n: number) => Array.from({ length: 100 }, (_, i) => `word${n}x${i}`).join(" ") + ".";

  it("splits long texts without headings into parts of about five minutes", () => {
    const text = Array.from({ length: 30 }, (_, n) => paragraph(n)).join("\n\n"); // 3000 words
    const parts = parseChapters(text);
    expect(parts.length).toBe(4);
    expect(parts.every((c) => c.kind === "part" && !c.isExplicit)).toBe(true);
    expect(parts[0].startPos).toBe(0);
    expect(parts.at(-1)!.endPos).toBe(text.length);
    for (let i = 1; i < parts.length; i++) expect(parts[i].startPos).toBe(parts[i - 1].endPos);
    expect(estimateMinutes(text.slice(parts[0].startPos, parts[0].endPos))).toBe(5);
  });

  it("keeps one section per paragraph for short texts", () => {
    const text = Array.from({ length: 5 }, (_, n) => paragraph(n)).join("\n\n"); // 500 words
    const sections = parseChapters(text);
    expect(sections).toHaveLength(5);
    expect(sections.every((c) => c.kind === "section")).toBe(true);
  });

  it("labels each kind", () => {
    expect(chapterLabelPrefix({ kind: "chapter" })).toBe("Ch.");
    expect(chapterLabelPrefix({ kind: "part" })).toBe("Part");
    expect(chapterLabelPrefix({ kind: "section" })).toBe("Sec.");
  });
});
