import React, { useState, useMemo, useRef, useEffect } from "react";
import { LibrarySortMode, Story } from "../types";
import {
  BookOpen,
  Trash2,
  Clock,
  Bookmark,
  Search,
  X,
  Download,
  Upload,
  MoreHorizontal,
  GraduationCap,
  ArrowUpDown,
  Globe,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  getLibraryStorageBytes,
  exportLibraryJson,
  importLibraryJson,
} from "../services/storageService";
import { triggerBlobDownload } from "../utils/wavExport";

const APPROX_STORAGE_QUOTA_BYTES = 5 * 1024 * 1024; // ~5 MB standard browser localStorage cap

interface Props {
  stories: Story[];
  activeStoryId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onLibraryRestored: (stories: Story[]) => void;
  inDrawer?: boolean;
  onCloseDrawer?: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function Bookmarks({
  stories,
  activeStoryId,
  onSelect,
  onDelete,
  onLibraryRestored,
  inDrawer = false,
  onCloseDrawer,
}: Props) {
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<LibrarySortMode>("lastPlayed");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const availableLanguages = useMemo(() => {
    const langs = new Set<string>();
    for (const s of stories) {
      if (s.language?.trim()) langs.add(s.language.trim());
    }
    return Array.from(langs).sort((a, b) => a.localeCompare(b));
  }, [stories]);

  useEffect(() => {
    if (languageFilter !== "all" && !availableLanguages.includes(languageFilter)) {
      setLanguageFilter("all");
    }
  }, [availableLanguages, languageFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = stories.filter((s) => {
      if (languageFilter !== "all" && s.language !== languageFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.author?.toLowerCase().includes(q) ?? false) ||
        (s.language?.toLowerCase().includes(q) ?? false)
      );
    });

    const sorted = [...list];
    if (sortMode === "alphabetical") {
      sorted.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    } else if (sortMode === "added") {
      sorted.sort((a, b) => (b.createdAt ?? b.updatedAt) - (a.createdAt ?? a.updatedAt));
    } else {
      sorted.sort((a, b) => (b.lastPlayedAt ?? b.updatedAt) - (a.lastPlayedAt ?? a.updatedAt));
    }
    return sorted;
  }, [stories, query, languageFilter, sortMode]);

  const usedBytes = useMemo(() => getLibraryStorageBytes(), [stories]);
  const usedPct = Math.min(100, (usedBytes / APPROX_STORAGE_QUOTA_BYTES) * 100);
  const isNearLimit = usedPct >= 75;

  const handleExportBackup = () => {
    setMenuOpen(false);
    const json = exportLibraryJson();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerBlobDownload(
      new Blob([json], { type: "application/json" }),
      `sagia-library-backup-${dateStamp}.json`,
    );
    setBackupNotice("Library backup downloaded.");
    setTimeout(() => setBackupNotice(null), 3000);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const merged = importLibraryJson(text);
      onLibraryRestored(merged);
      setBackupNotice(`Restored ${merged.length} ${merged.length === 1 ? "story" : "stories"}.`);
      setTimeout(() => setBackupNotice(null), 3500);
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : "Could not restore backup.");
      setTimeout(() => setBackupNotice(null), 4000);
    }
  };

  return (
    <div
      className={
        inDrawer
          ? "h-full p-5 flex flex-col gap-3.5 bg-transparent"
          : "bg-surface-gray rounded-[32px] p-4 sm:p-5 flex flex-col gap-3.5 lg:sticky lg:top-20"
      }
    >
      <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h3 className="text-[22px] font-semibold tracking-tight flex items-center gap-2 text-text-burgundy">
            <BookOpen size={19} className="text-accent-lime" aria-hidden="true" />
            <span>Library</span>
          </h3>
          <span className="text-xs font-sans tabular-nums text-text-burgundy/55">
            {stories.length} {stories.length === 1 ? "story" : "stories"}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
        {/* Overflow menu housing Backup, Restore & storage gauge */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Library options, backup and storage"
            title="Backup, restore & storage"
            className="w-9 h-9 rounded-full flex items-center justify-center text-text-burgundy/65 hover:text-text-burgundy hover:bg-card-bg/80 transition-colors cursor-pointer"
          >
            <MoreHorizontal size={17} />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.96 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                role="menu"
                aria-label="Library options"
                className="absolute right-0 mt-1.5 w-60 bg-card-bg rounded-[24px] shadow-xl p-1.5 z-40"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleExportBackup}
                  disabled={stories.length === 0}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-[18px] text-xs font-medium text-text-burgundy hover:bg-primary-container/60 transition-colors disabled:opacity-40 cursor-pointer"
                >
                  <Download size={14} className="text-accent-lime shrink-0" aria-hidden="true" />
                  <div>
                    <div>Backup library</div>
                    <div className="text-[10px] text-text-burgundy/55 font-normal">
                      Export stories, bookmarks &amp; glossary
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    restoreInputRef.current?.click();
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 rounded-[18px] text-xs font-medium text-text-burgundy hover:bg-primary-container/60 transition-colors cursor-pointer"
                >
                  <Upload size={14} className="text-accent-lavender shrink-0" aria-hidden="true" />
                  <div>
                    <div>Restore from backup</div>
                    <div className="text-[10px] text-text-burgundy/55 font-normal">
                      Merge a saved .json file
                    </div>
                  </div>
                </button>

                <div className="mt-1 pt-2.5 px-3 pb-2 border-t border-text-burgundy/8 flex flex-col gap-1.5 text-[10px]">
                  <div className="flex items-center justify-between text-text-burgundy/60">
                    <span>Browser storage</span>
                    <span
                      className={`font-mono tabular-nums ${
                        isNearLimit ? "text-amber-600 font-semibold" : ""
                      }`}
                    >
                      {formatSize(usedBytes)} / ~5 MB
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-gray overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isNearLimit ? "bg-amber-500" : "bg-accent-lime"
                      }`}
                      style={{ width: `${Math.max(usedBytes > 0 ? 3 : 0, usedPct)}%` }}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <input
            ref={restoreInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Restore library backup JSON"
            className="hidden"
            onChange={(e) => void handleRestoreFile(e)}
          />
        </div>

        {onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close library"
            title="Close library"
            className="w-9 h-9 rounded-full flex items-center justify-center text-text-burgundy/65 hover:text-text-burgundy hover:bg-card-bg/80 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        )}
        </div>
      </div>

      {isNearLimit && (
        <div className="text-[11px] bg-coral-container text-on-coral-container rounded-2xl px-3.5 py-2 flex items-center justify-between font-medium">
          <span>Storage nearly full</span>
          <span className="font-mono">{formatSize(usedBytes)} / ~5 MB</span>
        </div>
      )}

      {stories.length > 1 && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-text-burgundy/50">
            <ArrowUpDown size={11} aria-hidden="true" />
            <span>Sort</span>
          </span>
          <div
            className="flex items-center gap-0.5 bg-card-bg/65 p-0.5 rounded-full"
            role="group"
            aria-label="Sort library stories"
          >
            {(
              [
                { id: "lastPlayed", label: "Last played" },
                { id: "added", label: "Added" },
                { id: "alphabetical", label: "A–Z" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortMode(opt.id)}
                aria-pressed={sortMode === opt.id}
                className={`px-2 py-0.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                  sortMode === opt.id
                    ? "bg-primary-container text-on-primary-container font-semibold"
                    : "text-text-burgundy/60 hover:text-text-burgundy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {availableLanguages.length > 0 && (
        <div
          className="flex items-center gap-1 flex-wrap px-0.5"
          role="group"
          aria-label="Filter bookshelf by language"
        >
          <button
            type="button"
            onClick={() => setLanguageFilter("all")}
            aria-pressed={languageFilter === "all"}
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
              languageFilter === "all"
                ? "bg-text-burgundy text-bg-beige font-semibold"
                : "bg-card-bg/70 text-text-burgundy/70 hover:bg-card-bg hover:text-text-burgundy"
            }`}
          >
            All languages
          </button>
          {availableLanguages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguageFilter(lang)}
              aria-pressed={languageFilter === lang}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors cursor-pointer ${
                languageFilter === lang
                  ? "bg-text-burgundy text-bg-beige font-semibold"
                  : "bg-card-bg/70 text-text-burgundy/70 hover:bg-card-bg hover:text-text-burgundy"
              }`}
            >
              <Globe size={9} aria-hidden="true" />
              <span>{lang}</span>
            </button>
          ))}
        </div>
      )}

      {stories.length > 3 && (
        <div className="flex items-center gap-2 bg-card-bg/90 px-3.5 py-2 rounded-full focus-within:bg-card-bg transition-colors">
          <Search size={13} className="text-text-burgundy/45 shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by title, author or language..."
            aria-label="Filter library stories"
            className="w-full text-xs bg-transparent outline-none text-text-burgundy placeholder:text-text-burgundy/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear filter"
              className="text-text-burgundy/45 hover:text-text-burgundy cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      {stories.length === 0 ? (
        <div className="text-center text-text-burgundy/55 bg-card-bg/60 rounded-[24px] py-10 px-4 text-sm">
          <p>No stories saved yet.</p>
          <p className="text-xs mt-1">Click &ldquo;Add story&rdquo; or drop a book file.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center text-text-burgundy/55 bg-card-bg/60 rounded-[24px] py-8 px-4 text-xs">
          No stories match &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div
          className={`flex flex-col gap-1.5 overflow-y-auto ${
            inDrawer ? "flex-1 min-h-0 pr-0.5 pb-4" : "max-h-[500px]"
          }`}
        >
          {filtered.map((story, idx) => {
            const isActive = activeStoryId === story.id;
            const isFirst = idx === 0;
            const isLast = idx === filtered.length - 1;
            const isOnly = filtered.length === 1;
            const bookmarkCount = story.bookmarks.length;
            const glossaryCount = story.glossary?.length ?? 0;
            const progressPct = Math.round(
              ((story.lastReadPosition ?? 0) / Math.max(1, story.content.length)) * 100,
            );

            // Material 3 Expressive segmented list corners (concentric with outer rounded-[32px]):
            // Active card morphs smoothly to full rounded-[24px] tonal tile.
            const cornerClass =
              isActive || isOnly
                ? "rounded-[24px]"
                : isFirst
                  ? "rounded-t-[24px] rounded-b-[12px]"
                  : isLast
                    ? "rounded-t-[12px] rounded-b-[24px]"
                    : "rounded-[12px]";

            return (
              <motion.div
                key={story.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.28,
                  delay: Math.min(idx * 0.04, 0.24),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`px-4 py-3.5 ${cornerClass} transition-[background-color,border-radius,transform] duration-250 ease-out flex items-start justify-between gap-2 ${
                  isActive
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-card-bg/80 hover:bg-card-bg text-text-burgundy"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(story.id)}
                  aria-current={isActive ? "true" : undefined}
                  title={`Open "${story.title}"${story.author ? ` by ${story.author}` : ""}`}
                  className="text-left flex-1 min-w-0 cursor-pointer focus:outline-none"
                >
                  <h4
                    className={`font-serif text-[15px] font-semibold line-clamp-1 ${
                      isActive ? "text-on-primary-container" : "text-text-burgundy"
                    }`}
                  >
                    {story.title}
                  </h4>
                  <p
                    className={`text-xs line-clamp-1 mt-0.5 ${
                      isActive ? "text-on-primary-container/75" : "text-text-burgundy/60"
                    }`}
                  >
                    {story.author || "Unknown author"}
                    {story.language ? ` · ${story.language}` : ""}
                  </p>
                  <div
                    className={`flex flex-wrap items-center gap-2 text-[11px] mt-2 ${
                      isActive ? "text-on-primary-container/70" : "text-text-burgundy/55"
                    }`}
                  >
                    <span className="flex items-center gap-1 tabular-nums" title="Last updated">
                      <Clock size={11} aria-hidden="true" />
                      {new Date(story.updatedAt).toLocaleDateString()}
                    </span>
                    {progressPct > 0 && (
                      <span
                        className={`text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded-full ${
                          isActive
                            ? "bg-accent-coral/30 text-on-primary-container"
                            : "bg-surface-gray text-text-burgundy/75"
                        }`}
                        title="Listening progress"
                      >
                        {progressPct}%
                      </span>
                    )}
                    {bookmarkCount > 0 && (
                      <span
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium tabular-nums ${
                          isActive
                            ? "bg-card-bg/65 text-on-primary-container"
                            : "bg-secondary-container text-on-secondary-container"
                        }`}
                        title={`${bookmarkCount} saved ${bookmarkCount === 1 ? "bookmark" : "bookmarks"}`}
                      >
                        <Bookmark size={9} aria-hidden="true" />
                        {bookmarkCount}
                      </span>
                    )}
                    {glossaryCount > 0 && (
                      <span
                        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium tabular-nums ${
                          isActive
                            ? "bg-coral-container text-on-coral-container"
                            : "bg-coral-container/80 text-on-coral-container"
                        }`}
                        title={`${glossaryCount} glossary ${glossaryCount === 1 ? "word" : "words"}`}
                      >
                        <GraduationCap size={10} aria-hidden="true" />
                        {glossaryCount}
                      </span>
                    )}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(story.id)}
                  aria-label={`Delete ${story.title}`}
                  title={`Remove "${story.title}" from library`}
                  className={`p-1.5 rounded-full transition-colors shrink-0 cursor-pointer ${
                    isActive
                      ? "text-on-primary-container/45 hover:text-red-600 hover:bg-card-bg/60"
                      : "text-text-burgundy/35 hover:text-red-600 hover:bg-red-500/10"
                  }`}
                >
                  <Trash2 size={14} />
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {backupNotice && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            role="status"
            className="text-[11px] text-center text-accent-lime font-medium"
          >
            {backupNotice}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
