import React from "react";
import { ChevronLeft, ChevronRight, ListOrdered } from "lucide-react";
import { Chapter, chapterLabelPrefix, chapterNoun, estimateMinutes } from "../utils/chapters";

interface Props {
  chapters: Chapter[];
  content: string;
  activeChapter: Chapter | null;
  onJumpToChapter: (chapter: Chapter) => void;
}

export function ChapterBar({ chapters, content, activeChapter, onJumpToChapter }: Props) {
  if (chapters.length <= 1 || !activeChapter) return null;

  const labelPrefix = chapterLabelPrefix(activeChapter);
  const noun = chapterNoun(activeChapter);
  const showMinutes = activeChapter.kind === "part";
  const canPrev = activeChapter.index > 0;
  const canNext = activeChapter.index < chapters.length - 1;

  return (
    <div className="flex items-center gap-2 bg-bg-beige/70 border border-text-burgundy/8 rounded-2xl px-2.5 py-1.5">
      <button
        type="button"
        onClick={() => canPrev && onJumpToChapter(chapters[activeChapter.index - 1])}
        disabled={!canPrev}
        aria-label={`Previous ${noun}`}
        title={`Previous ${noun}`}
        className="p-1.5 rounded-xl text-text-burgundy/70 hover:text-text-burgundy hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors shrink-0"
      >
        <ChevronLeft size={16} />
      </button>

      <div className="flex items-center gap-2 flex-1 min-w-0">
        <ListOrdered size={14} className="text-accent-lavender shrink-0" aria-hidden="true" />
        <select
          aria-label={`Jump to ${noun}`}
          value={activeChapter.index}
          onChange={(e) => {
            const target = chapters[Number(e.target.value)];
            if (target) onJumpToChapter(target);
          }}
          className="w-full min-w-0 bg-transparent text-xs font-medium text-text-burgundy outline-none cursor-pointer truncate"
        >
          {chapters.map((chapter) => (
            <option key={chapter.index} value={chapter.index}>
              {labelPrefix} {chapter.index + 1}/{chapters.length}
              {showMinutes ? `, about ${estimateMinutes(content.slice(chapter.startPos, chapter.endPos))} min` : ""}: {chapter.title}
            </option>
          ))}
        </select>
      </div>

      <button
        type="button"
        onClick={() => canNext && onJumpToChapter(chapters[activeChapter.index + 1])}
        disabled={!canNext}
        aria-label={`Next ${noun}`}
        title={`Next ${noun}`}
        className="p-1.5 rounded-xl text-text-burgundy/70 hover:text-text-burgundy hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent transition-colors shrink-0"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
