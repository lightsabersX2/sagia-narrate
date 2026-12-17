import { describe, expect, it } from "vitest";
import { markdownToText } from "../src/utils/markdownImport";
import { parseChapters } from "../src/utils/chapters";
import { importStoryFile } from "../src/utils/fileImport";

describe("Markdown import", () => {
  it("removes headings, emphasis and separators without losing their text or chapter navigation", async () => {
    const source = "# First heading\n\nSome **bold text** and *emphasis*.\n\n***\n\n### Second heading\n\n- One\n- Two";
    const imported = await importStoryFile(new File([source], "example.md"));
    expect(imported.title).toBe("First heading");
    expect(imported.content).toBe("First heading\n\nSome bold text and emphasis.\n\nSecond heading\n\nOne\nTwo");
    expect(imported.headingTitles).toEqual(["First heading", "Second heading"]);
    expect(parseChapters(imported.content, imported.headingTitles).map((c) => c.title)).toEqual(imported.headingTitles);
  });
  it("keeps literal Markdown symbols in code and link labels without a network request", () => {
    const parsed = markdownToText("A [useful link](https://example.invalid/path) and `x ** y`.");
    expect(parsed.content).toBe("A useful link (https://example.invalid/path) and x ** y.");
  });
  it("keeps image descriptions and destinations without loading them", () => {
    expect(markdownToText("![A map](images/map.png)").content).toBe("A map (images/map.png)");
  });
  it("recalculates heading offsets when the body text is edited", () => {
    const parsed = markdownToText("# One\n\nFirst\n\n## Two\n\nSecond");
    const updated = parsed.content.replace("First", "First with extra words");
    const chapters = parseChapters(updated, parsed.headingTitles);
    expect(chapters[1].startPos).toBe(updated.indexOf("Two"));
    const renamed = updated.replace("One", "Renamed");
    expect(parseChapters(renamed, parsed.headingTitles).map((chapter) => chapter.title)).toEqual(["Opening", "Two"]);
  });
  it("keeps the filename when the document has no top-level title", async () => {
    const imported = await importStoryFile(new File(["### Section\n\nText."], "my-notes.md"));
    expect(imported.title).toBe("my notes");
    expect(imported.headingTitles).toEqual(["Section"]);
  });
  it("rejects an empty Markdown document", async () => {
    await expect(importStoryFile(new File(["  \n"], "empty.md"))).rejects.toThrow("empty");
  });
});
