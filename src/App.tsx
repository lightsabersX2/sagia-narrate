import React, { useState, useEffect, useRef, useCallback, lazy, Suspense } from "react";
import { ActiveHighlight, GlossaryEntry, HighlightMode, LoopRange, ReadingPrefs, Story, WordClickMode } from "./types";
import {
  getStories,
  saveStory,
  deleteStory,
  getReadingPrefs,
  saveReadingPrefs,
} from "./services/storageService";
import { Header } from "./components/Header";
import { StoryEditor } from "./components/StoryEditor";
import { Player } from "./components/Player";
import { Bookmarks } from "./components/Bookmarks";
import { GlossaryModal } from "./components/GlossaryModal";
import { applyThemePresetToRoot } from "./data/themes";
import { motion, AnimatePresence } from "motion/react";

// The palette workbench is a development tool and stays out of production builds.
const DESIGN_SYSTEM_ENABLED = import.meta.env.DEV;
const DesignSystemPage = DESIGN_SYSTEM_ENABLED
  ? lazy(() => import("./components/DesignSystemPage").then((m) => ({ default: m.DesignSystemPage })))
  : null;

export default function App() {
  const [stories, setStories] = useState<Story[]>([]);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [totalTokens, setTotalTokens] = useState(0);
  const [readingPrefs, setReadingPrefs] = useState<ReadingPrefs>(() => getReadingPrefs());
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);
  const [seekRequest, setSeekRequest] = useState<{ pos: number; nonce: number } | null>(null);
  const [loopRange, setLoopRange] = useState<LoopRange | null>(null);
  const [speakRequest, setSpeakRequest] = useState<{ word: string; nonce: number } | null>(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [mobileLibraryOpen, setMobileLibraryOpen] = useState(false);
  const [showDesignSystem, setShowDesignSystem] = useState(
    () =>
      DESIGN_SYSTEM_ENABLED &&
      typeof window !== "undefined" &&
      window.location.hash === "#design-system",
  );
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const loaded = getStories();
    setStories(loaded);
    if (loaded.length > 0) {
      setActiveStoryId(loaded[0].id);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (readingPrefs.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    applyThemePresetToRoot(readingPrefs.palette, readingPrefs.theme);
    saveReadingPrefs(readingPrefs);
  }, [readingPrefs]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onHash = () =>
      setShowDesignSystem(DESIGN_SYSTEM_ENABLED && window.location.hash === "#design-system");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (showDesignSystem && window.location.hash !== "#design-system") {
      window.history.replaceState(null, "", "#design-system");
    } else if (!showDesignSystem && window.location.hash === "#design-system") {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, [showDesignSystem]);

  // Clear sentence loop whenever active story changes
  useEffect(() => {
    setLoopRange(null);
  }, [activeStoryId]);

  // Lock body scroll and listen for Escape while the mobile library drawer is open
  useEffect(() => {
    if (!mobileLibraryOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileLibraryOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileLibraryOpen]);

  const handleChangePrefs = useCallback((patch: Partial<ReadingPrefs>) => {
    setReadingPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleChangeHighlightMode = useCallback((highlightMode: HighlightMode) => {
    setReadingPrefs((prev) => ({ ...prev, highlightMode }));
  }, []);

  const handleChangeWordClickMode = useCallback((wordClickMode: WordClickMode) => {
    setReadingPrefs((prev) => ({ ...prev, wordClickMode }));
  }, []);

  const handleToggleTheme = useCallback(() => {
    setReadingPrefs((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }, []);

  const activeStory = stories.find((s) => s.id === activeStoryId) ?? null;

  const handleSaveStory = useCallback((story: Story) => {
    const updated = saveStory(story);
    setStories(updated);
    setActiveStoryId(story.id);
  }, []);

  const handlePatchStory = useCallback(
    (
      storyId: string,
      patch: Partial<Pick<Story, "lastReadPosition" | "lastPlayedAt" | "bookmarks" | "lexicon" | "glossary">>,
    ) => {
      setStories((prev) => {
        const target = prev.find((s) => s.id === storyId);
        if (!target) return prev;
        const merged: Story = {
          ...target,
          ...patch,
          updatedAt: Date.now(),
        };
        saveStory(merged);
        return prev.map((s) => (s.id === storyId ? merged : s));
      });
    },
    [],
  );

  const handleDeleteStory = useCallback((id: string) => {
    const updated = deleteStory(id);
    setStories(updated);
    setActiveStoryId((prev) => (prev === id ? null : prev));
  }, []);

  const handleLibraryRestored = useCallback((merged: Story[]) => {
    setStories(merged);
    if (merged.length > 0) {
      setActiveStoryId((prev) => (prev && merged.some((s) => s.id === prev) ? prev : merged[0].id));
    }
  }, []);

  const handleSeekFromReader = useCallback((pos: number) => {
    setSeekRequest((prev) => ({ pos, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleSpeakWord = useCallback((word: string) => {
    if (!word.trim()) return;
    setSpeakRequest((prev) => ({ word: word.trim(), nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const handleAddGlossaryEntry = useCallback(
    (draft: Omit<GlossaryEntry, "id" | "addedAt" | "learned" | "srsStep">) => {
      if (!activeStoryId) return;
      setStories((prev) => {
        const target = prev.find((s) => s.id === activeStoryId);
        if (!target) return prev;
        const existing = target.glossary ?? [];
        const key = draft.word.trim().toLowerCase();
        const foundIdx = existing.findIndex((e) => e.word.toLowerCase() === key);
        const nextGlossary =
          foundIdx >= 0
            ? existing.map((item, idx) =>
                idx === foundIdx
                  ? {
                      ...item,
                      definition: draft.definition || item.definition,
                      phonetic: draft.phonetic || item.phonetic,
                      partOfSpeech: draft.partOfSpeech || item.partOfSpeech,
                      contextSentence: draft.contextSentence || item.contextSentence,
                    }
                  : item,
              )
            : [
                {
                  ...draft,
                  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  addedAt: Date.now(),
                  learned: false,
                  srsStep: 0,
                },
                ...existing,
              ];
        const merged: Story = {
          ...target,
          glossary: nextGlossary,
          updatedAt: Date.now(),
        };
        saveStory(merged);
        return prev.map((s) => (s.id === activeStoryId ? merged : s));
      });
    },
    [activeStoryId],
  );

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        totalTokens={totalTokens}
        theme={readingPrefs.theme}
        palette={readingPrefs.palette}
        onSelectPalette={(palette) => handleChangePrefs({ palette })}
        onToggleTheme={handleToggleTheme}
        showLibraryToggle={!showDesignSystem}
        libraryOpen={readingPrefs.libraryOpen}
        mobileLibraryOpen={mobileLibraryOpen}
        storyCount={stories.length}
        onToggleLibraryDesktop={() =>
          handleChangePrefs({ libraryOpen: !readingPrefs.libraryOpen })
        }
        onToggleLibraryMobile={() => setMobileLibraryOpen((prev) => !prev)}
      />
      {showDesignSystem && DesignSystemPage ? (
        <main className="flex-grow">
          <Suspense fallback={null}>
          <DesignSystemPage
            appliedPalette={readingPrefs.palette}
            onApplyPalette={(palette) => handleChangePrefs({ palette })}
            onBack={() => setShowDesignSystem(false)}
          />
          </Suspense>
        </main>
      ) : (
        <main
          className={`flex-grow container mx-auto px-3 sm:px-4 py-4 sm:py-6 transition-[max-width] duration-300 ease-out ${
            readingPrefs.libraryOpen
              ? "max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              : "max-w-4xl"
          }`}
        >
          <motion.div
            layout="position"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className={`${readingPrefs.libraryOpen ? "lg:col-span-8" : ""} flex flex-col gap-5`}
          >
            <StoryEditor
              story={activeStory}
              textareaRef={editorTextareaRef}
              readingPrefs={readingPrefs}
              onChangePrefs={handleChangePrefs}
              highlight={activeHighlight}
              loopRange={loopRange}
              onLoopRange={setLoopRange}
              onClearLoop={() => setLoopRange(null)}
              glossaryCount={activeStory?.glossary?.length ?? 0}
              onOpenGlossary={() => setGlossaryOpen(true)}
              onAddGlossaryEntry={handleAddGlossaryEntry}
              onSpeakWord={handleSpeakWord}
              onExitFollowAlong={() => handleChangeHighlightMode("off")}
              onSeekToPosition={handleSeekFromReader}
              onSave={handleSaveStory}
              onClear={() => {
                setActiveHighlight(null);
                setLoopRange(null);
                setActiveStoryId(null);
              }}
            />
          </motion.div>

          {/* Desktop (lg+): M3 Standard Coplanar Collapsible Side Sheet */}
          <AnimatePresence initial={false}>
            {readingPrefs.libraryOpen && (
              <motion.aside
                key="desktop-library"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                aria-label="Story library"
                className="hidden lg:block lg:col-span-4"
              >
                <Bookmarks
                  stories={stories}
                  activeStoryId={activeStoryId}
                  onSelect={(id) => {
                    setActiveHighlight(null);
                    setLoopRange(null);
                    setActiveStoryId(id);
                  }}
                  onDelete={handleDeleteStory}
                  onLibraryRestored={handleLibraryRestored}
                />
              </motion.aside>
            )}
          </AnimatePresence>
        </main>
      )}

      {/* Mobile / Tablet (<lg): M3 Expressive Modal Side Sheet Drawer */}
      <AnimatePresence>
        {mobileLibraryOpen && !showDesignSystem && (
          <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Story library">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onClick={() => setMobileLibraryOpen(false)}
              className="fixed inset-0 bg-black/40 backdrop-blur-[2px]"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 36, mass: 0.9 }}
              className="fixed inset-y-0 right-0 w-[min(88vw,360px)] bg-surface-gray rounded-l-[32px] shadow-2xl flex flex-col overflow-hidden"
            >
              <Bookmarks
                stories={stories}
                activeStoryId={activeStoryId}
                inDrawer
                onCloseDrawer={() => setMobileLibraryOpen(false)}
                onSelect={(id) => {
                  setActiveHighlight(null);
                  setLoopRange(null);
                  setActiveStoryId(id);
                  setMobileLibraryOpen(false);
                }}
                onDelete={handleDeleteStory}
                onLibraryRestored={handleLibraryRestored}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.65 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className={`py-6 text-center text-xs flex flex-col gap-1 ${
          activeStory && !showDesignSystem ? "pb-32 sm:pb-36" : ""
        }`}
      >
        <p>Created by Adam, a curious developer in Stockholm.</p>
        <p className="flex flex-col items-center gap-1 sm:flex-row sm:justify-center sm:gap-4">
          <a
            href="https://github.com/lightsabersX2/sagia-narrate/issues"
            className="underline hover:text-accent-lime transition-colors"
          >
            Report a problem or suggest an idea
          </a>
          <a
            href="https://circuitgarden.dev/tools/"
            className="underline hover:text-accent-lime transition-colors"
          >
            More free tools from Circuit Garden
          </a>
        </p>
      </motion.footer>

      {activeStory && !showDesignSystem && (
        <>
          <Player
            story={activeStory}
            highlightMode={readingPrefs.highlightMode}
            wordClickMode={readingPrefs.wordClickMode}
            onChangeHighlightMode={handleChangeHighlightMode}
            onChangeWordClickMode={handleChangeWordClickMode}
            onHighlightChange={setActiveHighlight}
            seekRequest={seekRequest}
            loopRange={loopRange}
            onClearLoop={() => setLoopRange(null)}
            speakRequest={speakRequest}
            onOpenGlossary={() => setGlossaryOpen(true)}
            onPatchStory={handlePatchStory}
            onTokenUsage={(t) => setTotalTokens((prev) => prev + t)}
          />
          <GlossaryModal
            open={glossaryOpen}
            storyTitle={activeStory.title}
            language={activeStory.language}
            entries={activeStory.glossary ?? []}
            spacedRepetition={readingPrefs.spacedRepetition}
            onToggleSpacedRepetition={(enabled) =>
              handleChangePrefs({ spacedRepetition: enabled })
            }
            onUpdateEntries={(next) =>
              handlePatchStory(activeStory.id, {
                glossary: next.length > 0 ? next : undefined,
              })
            }
            onSpeakWord={handleSpeakWord}
            onClose={() => setGlossaryOpen(false)}
          />
        </>
      )}
    </div>
  );
}
