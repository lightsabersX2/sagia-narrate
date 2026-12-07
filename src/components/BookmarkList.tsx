import React, { useState, useMemo } from "react";
import { Bookmark, Play, Trash2, ArrowUpDown, ChevronDown, ChevronUp, Pencil, Check } from "lucide-react";
import { BookmarkItem } from "../types";
import { Chapter, chapterLabelPrefix, getChapterAtPosition } from "../utils/chapters";

const INITIAL_VISIBLE_COUNT = 5;

interface Props {
  bookmarks: BookmarkItem[];
  content: string;
  chapters: Chapter[];
  onJump: (pos: number) => void;
  onRemove: (pos: number) => void;
  onRename: (pos: number, label: string) => void;
}

type SortMode = "position" | "newest";

function formatTimestamp(ms: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export function BookmarkList({
  bookmarks,
  content,
  chapters,
  onJump,
  onRemove,
  onRename,
}: Props) {
  const [sortMode, setSortMode] = useState<SortMode>("position");
  const [expanded, setExpanded] = useState(false);
  const [editingPos, setEditingPos] = useState<number | null>(null);
  const [draftLabel, setDraftLabel] = useState("");

  const sorted = useMemo(() => {
    const copy = [...bookmarks];
    if (sortMode === "newest") {
      copy.sort((a, b) => b.createdAt - a.createdAt || a.pos - b.pos);
    } else {
      copy.sort((a, b) => a.pos - b.pos);
    }
    return copy;
  }, [bookmarks, sortMode]);

  if (bookmarks.length === 0) return null;

  const hasOverflow = sorted.length > INITIAL_VISIBLE_COUNT;
  const visible = expanded ? sorted : sorted.slice(0, INITIAL_VISIBLE_COUNT);

  const commitRename = (pos: number) => {
    onRename(pos, draftLabel.trim());
    setEditingPos(null);
    setDraftLabel("");
  };

  return (
    <div className="pt-4 border-t border-text-burgundy/10 flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-bold uppercase tracking-wider text-text-burgundy/60 flex items-center gap-1.5">
          <Bookmark size={12} className="text-accent-lavender" aria-hidden="true" />
          <span>Bookmarks ({bookmarks.length})</span>
        </h4>

        {bookmarks.length > 1 && (
          <button
            type="button"
            onClick={() => setSortMode((prev) => (prev === "position" ? "newest" : "position"))}
            title={
              sortMode === "position"
                ? "Sorted by story position — click to sort by newest first"
                : "Sorted by newest first — click to sort by story position"
            }
            className="flex items-center gap-1 text-[11px] font-medium text-text-burgundy/65 hover:text-text-burgundy px-2 py-0.5 rounded-full bg-surface-gray hover:bg-bg-beige transition-colors cursor-pointer"
          >
            <ArrowUpDown size={11} aria-hidden="true" />
            <span>{sortMode === "position" ? "By position" : "Newest first"}</span>
          </button>
        )}
      </div>

      <ul
        className={`divide-y divide-text-burgundy/8 border border-text-burgundy/8 rounded-2xl bg-bg-beige/40 ${
          expanded ? "max-h-72 overflow-y-auto" : "overflow-hidden"
        }`}
      >
        {visible.map((item) => {
          const pct = Math.round((item.pos / Math.max(1, content.length)) * 100);
          const snippet = content
            .substring(item.pos, item.pos + 90)
            .replace(/\s+/g, " ")
            .trim();
          const excerpt = snippet
            ? `“${snippet}${content.length > item.pos + 90 ? "…" : ""}”`
            : `Position ${item.pos}`;
          const chapter = getChapterAtPosition(chapters, item.pos);
          const chapterTag = chapter
            ? `${chapterLabelPrefix(chapter)} ${chapter.index + 1}`
            : null;
          const isEditing = editingPos === item.pos;

          return (
            <li
              key={item.pos}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 hover:bg-surface-gray/70 transition-colors"
            >
              {isEditing ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    commitRename(item.pos);
                  }}
                  className="flex items-center gap-2 flex-1 min-w-0"
                >
                  <input
                    type="text"
                    autoFocus
                    value={draftLabel}
                    onChange={(e) => setDraftLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setEditingPos(null);
                    }}
                    placeholder="Bookmark note (optional)..."
                    aria-label="Bookmark note"
                    className="flex-1 min-w-0 text-xs bg-white px-2.5 py-1 rounded-lg border border-accent-lavender outline-none text-text-burgundy"
                  />
                  <button
                    type="submit"
                    aria-label="Save bookmark note"
                    className="p-1.5 rounded-lg bg-accent-lime cursor-pointer"
                  >
                    <Check size={12} />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => onJump(item.pos)}
                  title={`Play from ${pct}%${chapterTag ? ` (${chapterTag})` : ""}`}
                  className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer group focus:outline-none"
                >
                  <span className="mt-0.5 w-6 h-6 rounded-full bg-accent-lavender/30 group-hover:bg-accent-lime text-text-burgundy flex items-center justify-center shrink-0 transition-colors">
                    <Play size={10} className="ml-0.5 fill-current" aria-hidden="true" />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                      <span className="font-mono font-semibold text-text-burgundy-light">
                        {pct}%
                      </span>
                      {chapterTag && (
                        <span className="px-1.5 py-0.2 rounded bg-surface-gray text-text-burgundy/75 font-medium">
                          {chapterTag}
                        </span>
                      )}
                      {item.label && (
                        <span className="font-semibold text-text-burgundy truncate">
                          {item.label}
                        </span>
                      )}
                      <span
                        className="text-text-burgundy/45 ml-auto text-[10px] font-mono shrink-0"
                        title={`Saved ${new Date(item.createdAt).toLocaleString()}`}
                      >
                        {formatTimestamp(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-text-burgundy/80 line-clamp-1 italic mt-0.5">
                      {excerpt}
                    </p>
                  </div>
                </button>
              )}

              {!isEditing && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPos(item.pos);
                      setDraftLabel(item.label ?? "");
                    }}
                    aria-label={`Add or edit note for bookmark at ${pct}%`}
                    title="Add or edit note"
                    className="p-1.5 rounded-lg text-text-burgundy/35 hover:text-text-burgundy hover:bg-white/70 transition-colors cursor-pointer"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(item.pos)}
                    aria-label={`Remove bookmark at ${pct}%`}
                    title="Remove this bookmark"
                    className="p-1.5 rounded-lg text-text-burgundy/35 hover:text-red-600 hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {hasOverflow && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="self-center flex items-center gap-1 text-[11px] font-medium text-text-burgundy/65 hover:text-text-burgundy px-3 py-1 rounded-full bg-surface-gray hover:bg-bg-beige transition-colors cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronUp size={12} />
              <span>Show fewer</span>
            </>
          ) : (
            <>
              <ChevronDown size={12} />
              <span>Show all {sorted.length} bookmarks</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
