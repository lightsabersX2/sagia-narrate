import { describe, expect, it } from "vitest";
import { withTocHeading } from "../src/utils/fileImport";
import { parseChapters } from "../src/utils/chapters";

describe("withTocHeading", () => {
  it("adds the table-of-contents title when the section has no heading", () => {
    expect(withTocHeading("It was a dark night.", "The Storm")).toBe("# The Storm\n\nIt was a dark night.");
  });

  it("keeps a section that already starts with a heading", () => {
    expect(withTocHeading("# Chapter 1\n\nText.", "Chapter One")).toBe("# Chapter 1\n\nText.");
  });

  it("turns a first line that matches the title into the heading instead of repeating it", () => {
    expect(withTocHeading("The Storm\n\nIt was a dark night.", "The Storm")).toBe("# The Storm\n\nIt was a dark night.");
  });

  it("leaves the text alone without a title", () => {
    expect(withTocHeading("Text.", undefined)).toBe("Text.");
    expect(withTocHeading("Text.", "   ")).toBe("Text.");
  });

  it("gives chapter navigation one chapter per spine section", () => {
    const content = [withTocHeading("Night fell.", "The Storm"), withTocHeading("Morning came.", "The Calm")].join("\n\n");
    expect(parseChapters(content).map((c) => c.title)).toEqual(["The Storm", "The Calm"]);
  });
});
