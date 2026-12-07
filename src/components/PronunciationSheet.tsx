import React, { useState, useMemo, useEffect } from "react";
import { X, Plus, Trash2, Volume2, BookMarked, Globe } from "lucide-react";
import { findWordCandidates } from "../utils/pronunciation";

interface Props {
  open: boolean;
  storyTitle: string;
  storyContent: string;
  storyLexicon: Record<string, string>;
  globalLexicon: Record<string, string>;
  onUpdateStoryLexicon: (next: Record<string, string>) => void;
  onUpdateGlobalLexicon: (next: Record<string, string>) => void;
  onTestWord: (spokenText: string) => void;
  /** Set when rules cannot affect this story, for example a pre-recorded sample on the web. */
  lockedReason?: string;
  onClose: () => void;
}

export function PronunciationSheet({
  open,
  storyTitle,
  storyContent,
  storyLexicon,
  globalLexicon,
  onUpdateStoryLexicon,
  onUpdateGlobalLexicon,
  onTestWord,
  lockedReason,
  onClose,
}: Props) {
  const [scope, setScope] = useState<"story" | "global">("story");
  const [word, setWord] = useState("");
  const [replacement, setReplacement] = useState("");

  const candidates = useMemo(
    () => (open ? findWordCandidates(storyContent, 20) : []),
    [open, storyContent],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeMap = scope === "story" ? storyLexicon : globalLexicon;
  const setActiveMap = scope === "story" ? onUpdateStoryLexicon : onUpdateGlobalLexicon;
  const entries = Object.entries(activeMap).sort((a, b) => a[0].localeCompare(b[0]));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const w = word.trim();
    const r = replacement.trim();
    if (!w || !r) return;
    setActiveMap({ ...activeMap, [w]: r });
    setWord("");
    setReplacement("");
  };

  const handleRemove = (key: string) => {
    const next = { ...activeMap };
    delete next[key];
    setActiveMap(next);
  };

  const existingLower = new Set(
    [...Object.keys(storyLexicon), ...Object.keys(globalLexicon)].map((k) => k.toLowerCase()),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-text-burgundy/25 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pronunciation dictionary"
    >
      <div
        className="bg-white rounded-3xl shadow-2xl border border-text-burgundy/10 w-full max-w-xl max-h-[85vh] flex flex-col overflow-hidden animate-fadeIn"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-text-burgundy/10 bg-bg-beige/50">
          <div>
            <h3 className="font-serif text-2xl text-text-burgundy font-medium">Pronunciation</h3>
            <p className="text-xs text-text-burgundy/65 mt-0.5">
              Fix character names &amp; unusual words once. Only chunks with changed words re-render.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pronunciation dictionary"
            className="p-2 rounded-full text-text-burgundy/60 hover:text-text-burgundy hover:bg-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5 overflow-y-auto">
          {lockedReason && (
            <p role="status" className="bg-surface-gray rounded-2xl px-4 py-3 text-sm text-text-burgundy">
              {lockedReason}
            </p>
          )}
          <fieldset disabled={Boolean(lockedReason)} className="flex flex-col gap-5 min-w-0 m-0 p-0 border-0 disabled:opacity-50">
          {/* Scope toggle */}
          <div className="flex items-center gap-1 bg-surface-gray p-1 rounded-xl w-fit border border-text-burgundy/5">
            <button
              type="button"
              onClick={() => setScope("story")}
              aria-pressed={scope === "story"}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                scope === "story"
                  ? "bg-white text-text-burgundy shadow-xs"
                  : "text-text-burgundy/60 hover:text-text-burgundy"
              }`}
            >
              <BookMarked size={13} aria-hidden="true" />
              <span className="max-w-[140px] truncate">{storyTitle}</span>
              <span className="opacity-60">({Object.keys(storyLexicon).length})</span>
            </button>
            <button
              type="button"
              onClick={() => setScope("global")}
              aria-pressed={scope === "global"}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                scope === "global"
                  ? "bg-white text-text-burgundy shadow-xs"
                  : "text-text-burgundy/60 hover:text-text-burgundy"
              }`}
            >
              <Globe size={13} aria-hidden="true" />
              <span>All Stories</span>
              <span className="opacity-60">({Object.keys(globalLexicon).length})</span>
            </button>
          </div>

          {/* Add rule form */}
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              placeholder="Word (e.g. Livesey)"
              aria-label="Word to replace"
              className="sm:col-span-5 bg-surface-gray/70 focus:bg-white px-3.5 py-2 rounded-xl text-sm border border-transparent focus:border-accent-lavender outline-none text-text-burgundy"
            />
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="Sounds like (e.g. Liv-see)"
              aria-label="Pronunciation respelling"
              className="sm:col-span-5 bg-surface-gray/70 focus:bg-white px-3.5 py-2 rounded-xl text-sm border border-transparent focus:border-accent-lavender outline-none text-text-burgundy"
            />
            <button
              type="submit"
              disabled={!word.trim() || !replacement.trim()}
              className="sm:col-span-2 flex items-center justify-center gap-1 bg-text-burgundy text-bg-beige rounded-xl py-2 px-3 text-sm font-medium hover:bg-text-burgundy-light transition-colors disabled:opacity-40"
            >
              <Plus size={15} aria-hidden="true" />
              <span>Set</span>
            </button>
          </form>

          {/* Saved rules */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-burgundy/55 mb-2">
              {scope === "story" ? "Story Rules (override global)" : "Global Rules"}
            </h4>
            {entries.length === 0 ? (
              <p className="text-xs text-text-burgundy/50 bg-bg-beige/50 rounded-xl px-4 py-3">
                No pronunciation overrides yet. Add one above or pick a word below.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {entries.map(([w, r]) => (
                  <div
                    key={w}
                    className="flex items-center justify-between gap-2 bg-surface-gray/60 border border-text-burgundy/5 rounded-xl px-3.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-text-burgundy truncate">{w}</span>
                      <span className="text-text-burgundy/40">→</span>
                      <span className="font-mono text-text-burgundy-light truncate">{r}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTestWord(r)}
                        aria-label={`Test pronunciation of ${w}`}
                        title="Test pronunciation"
                        className="p-1.5 rounded-lg text-text-burgundy/60 hover:text-text-burgundy hover:bg-white transition-colors"
                      >
                        <Volume2 size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemove(w)}
                        aria-label={`Remove rule for ${w}`}
                        title="Remove rule"
                        className="p-1.5 rounded-lg text-text-burgundy/40 hover:text-red-600 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Auto-detected words from story */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-text-burgundy/55 mb-2">
              Names &amp; Unusual Words in Story
            </h4>
            {candidates.length === 0 ? (
              <p className="text-xs text-text-burgundy/50">
                No unusual proper nouns or hyphenated words detected in this story.
              </p>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-52 overflow-y-auto pr-1">
                {candidates.map((cand) => {
                  const alreadyMapped = existingLower.has(cand.word.toLowerCase());
                  return (
                    <button
                      key={cand.word}
                      type="button"
                      onClick={() => {
                        setWord(cand.word);
                        setReplacement(activeMap[cand.word] ?? "");
                      }}
                      className="text-left bg-bg-beige/55 hover:bg-accent-lavender/20 border border-text-burgundy/5 rounded-xl px-3.5 py-2 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-text-burgundy">
                            {cand.word}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white text-text-burgundy/65">
                            {cand.count}×
                          </span>
                          {alreadyMapped && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-lime/50 text-text-burgundy">
                              Mapped
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-text-burgundy/55 line-clamp-1 mt-0.5 italic">
                          {cand.context}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          </fieldset>
        </div>
      </div>
    </div>
  );
}
