import { describe, expect, it } from "vitest";
import { draftAfterStoryChange } from "../src/utils/importDraft";
import type { Story } from "../src/types";

const story: Story = { id: "old", title: "Old", content: "Old text", bookmarks: [], updatedAt: 1 };

describe("importing while a story is open", () => {
  it("keeps the imported content after the old story is deselected", () => {
    const imported = { title: "New", content: "New text", headingTitles: ["New"], format: "md" as const };
    expect(draftAfterStoryChange(null, imported)).toMatchObject({ title: "New", content: "New text", headingTitles: ["New"] });
    expect(draftAfterStoryChange(null, null)).toMatchObject({ title: "", content: "" });
    expect(draftAfterStoryChange(story, imported)).toMatchObject({ title: "Old", content: "Old text" });
  });
});
