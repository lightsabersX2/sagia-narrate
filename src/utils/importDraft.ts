import type { Story } from "../types";
import type { ImportedDocument } from "./fileImport";

/** Resolve a file imported while another story is being deselected. */
export function draftAfterStoryChange(story: Story | null, pending: ImportedDocument | null) {
  const imported = story ? null : pending;
  return {
    title: imported?.title ?? story?.title ?? "",
    author: imported?.author ?? story?.author ?? "",
    language: story?.language ?? "",
    content: imported?.content ?? story?.content ?? "",
    headingTitles: imported?.headingTitles ?? story?.importedHeadingTitles,
  };
}
