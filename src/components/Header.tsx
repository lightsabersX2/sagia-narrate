import React, { useState, useRef, useEffect } from "react";
import { Moon, Sun, Keyboard, Palette, Check, X, PanelRight, BookOpen, Menu } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { UsageMeter } from "./UsageMeter";
import { ThemeMode, ThemePresetId } from "../types";
import { PUBLIC_THEME_IDS, getThemePreset } from "../data/themes";

const LIBRARY_HINT_KEY = "sagia_voice_library_hint";

interface Props {
  totalTokens: number;
  theme: ThemeMode;
  palette?: ThemePresetId;
  onSelectPalette: (palette: ThemePresetId | undefined) => void;
  onToggleTheme: () => void;
  showLibraryToggle?: boolean;
  libraryOpen?: boolean;
  mobileLibraryOpen?: boolean;
  storyCount?: number;
  onToggleLibraryDesktop?: () => void;
  onToggleLibraryMobile?: () => void;
}

const SHORTCUTS = [
  { keys: "Space", action: "Play / Pause" },
  { keys: "← / →", action: "Skip ±10 seconds" },
  { keys: "Shift + ← / →", action: "Previous / Next chapter" },
  { keys: "[ / ]", action: "Slower / Faster speed" },
  { keys: "B", action: "Add bookmark" },
  { keys: "H", action: "Cycle highlight (Word / Sentence / Off)" },
  { keys: "Right-click", action: "Loop sentence, look up, or save word" },
];

export function Header({
  totalTokens,
  theme,
  palette,
  onSelectPalette,
  onToggleTheme,
  showLibraryToggle = false,
  libraryOpen = true,
  mobileLibraryOpen = false,
  storyCount = 0,
  onToggleLibraryDesktop,
  onToggleLibraryMobile,
}: Props) {
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showPaletteMenu, setShowPaletteMenu] = useState(false);
  const [showLibraryHint, setShowLibraryHint] = useState(() => {
    try {
      return (
        typeof window !== "undefined" &&
        window.matchMedia("(max-width: 1023px)").matches &&
        localStorage.getItem(LIBRARY_HINT_KEY) !== "seen"
      );
    } catch {
      return false;
    }
  });
  const dismissLibraryHint = () => {
    setShowLibraryHint(false);
    try {
      localStorage.setItem(LIBRARY_HINT_KEY, "seen");
    } catch {
      // The hint then shows again next visit.
    }
  };
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const paletteRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showShortcuts && !showPaletteMenu) return;
    const onDown = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setShowShortcuts(false);
      }
      if (paletteRef.current && !paletteRef.current.contains(e.target as Node)) {
        setShowPaletteMenu(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowShortcuts(false);
        setShowPaletteMenu(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showShortcuts, showPaletteMenu]);

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="sticky top-0 z-30 bg-bg-beige/90 backdrop-blur-md border-b border-text-burgundy/10"
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {/* Uniform solid emerald emblem pill with fine, balanced acoustic wave mark */}
          <motion.div
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-accent-lime flex items-center justify-center shadow-sm shrink-0"
            aria-hidden="true"
          >
            <svg viewBox="0 0 28 28" className="w-5 h-5" fill="none">
              <path
                d="M5 14V14M9.5 9.5V18.5M14 5.5V22.5M18.5 9.5V18.5M23 12V16"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <circle cx="5" cy="14" r="1.25" fill="currentColor" />
            </svg>
          </motion.div>

          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="text-lg sm:text-2xl font-semibold tracking-tight text-text-burgundy leading-tight break-words">
              Sagia Narrate
            </h1>
            <span className="hidden md:inline text-xs font-sans text-text-burgundy/55 truncate">
              Every story, read aloud
            </span>
          </div>
        </div>

        <div className="relative flex items-center gap-1.5 sm:gap-2 shrink-0">
          <UsageMeter tokens={totalTokens} />

          {showLibraryToggle && (
            <>
              {/* Desktop: toggles coplanar M3 Standard Side Sheet */}
              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={onToggleLibraryDesktop}
                aria-pressed={libraryOpen}
                aria-label={libraryOpen ? "Hide library sidebar" : "Show library sidebar"}
                title={libraryOpen ? "Hide library (focus reading)" : "Show library"}
                className={`hidden lg:inline-flex h-9 px-3 rounded-full items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  libraryOpen
                    ? "bg-primary-container text-on-primary-container"
                    : "bg-surface-gray hover:bg-primary-container text-text-burgundy"
                }`}
              >
                <PanelRight size={15} aria-hidden="true" />
                <span>Library</span>
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-card-bg/70 text-text-burgundy">
                  {storyCount}
                </span>
              </motion.button>

              {/* Mobile / Tablet: opens M3 Modal Side Sheet drawer */}
              <motion.button
                whileTap={{ scale: 0.94 }}
                type="button"
                onClick={() => {
                  dismissLibraryHint();
                  onToggleLibraryMobile?.();
                }}
                aria-expanded={mobileLibraryOpen}
                aria-label="Open story library"
                title="Open library"
                className="lg:hidden h-11 px-3.5 rounded-full inline-flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer bg-primary-container text-on-primary-container"
              >
                <BookOpen size={16} aria-hidden="true" />
                <span>Library</span>
                <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-full bg-card-bg/80 text-text-burgundy leading-none">
                  {storyCount}
                </span>
              </motion.button>
              <AnimatePresence>
                {showLibraryHint && !mobileLibraryOpen && !showPaletteMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1], delay: 0.6 }}
                    role="status"
                    className="lg:hidden absolute right-0 top-full mt-3 w-[min(18rem,calc(100vw-1.5rem))] bg-text-burgundy text-bg-beige rounded-[20px] shadow-xl p-4 z-50 flex flex-col gap-2"
                  >
                    <span aria-hidden="true" className="absolute -top-1.5 right-24 w-3 h-3 rotate-45 bg-text-burgundy" />
                    <p className="text-sm leading-snug">
                      Your stories are in the Library. Tap it to choose a story or add your own.
                    </p>
                    <button
                      type="button"
                      onClick={dismissLibraryHint}
                      className="self-end min-h-11 px-4 rounded-full bg-bg-beige text-text-burgundy text-sm font-semibold cursor-pointer"
                    >
                      Got It
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* Public end-user theme picker (compact popover, separate from internal design workbench) */}
          <div ref={paletteRef} className="relative">
            <motion.button
              whileTap={{ scale: 0.93 }}
              type="button"
              onClick={() => {
                setShowShortcuts(false);
                setShowPaletteMenu((prev) => !prev);
              }}
              aria-haspopup="menu"
              aria-expanded={showPaletteMenu}
              aria-label="Choose color theme"
              title="Color theme"
              className={`hidden sm:flex w-9 h-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
                showPaletteMenu
                  ? "bg-primary-container text-on-primary-container"
                  : "bg-surface-gray hover:bg-primary-container text-text-burgundy"
              }`}
            >
              <Palette size={16} aria-hidden="true" />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.93 }}
              type="button"
              onClick={() => {
                setShowShortcuts(false);
                setShowPaletteMenu((prev) => !prev);
              }}
              aria-haspopup="menu"
              aria-expanded={showPaletteMenu}
              aria-label="Menu"
              className={`sm:hidden w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                showPaletteMenu
                  ? "bg-primary-container text-on-primary-container"
                  : "bg-surface-gray text-text-burgundy"
              }`}
            >
              <Menu size={18} aria-hidden="true" />
            </motion.button>

            <AnimatePresence>
              {showPaletteMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  role="menu"
                  aria-label="Color theme"
                  className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-1.5rem)] bg-card-bg rounded-[24px] shadow-xl p-2 z-50 flex flex-col gap-0.5"
                >
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={theme === "dark"}
                    onClick={() => {
                      onToggleTheme();
                      setShowPaletteMenu(false);
                    }}
                    className="sm:hidden w-full flex items-center justify-between gap-2.5 px-2.5 min-h-11 rounded-[16px] text-sm font-medium text-text-burgundy hover:bg-surface-gray cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                      {theme === "dark" ? "Light Mode" : "Dark Mode"}
                    </span>
                  </button>
                  <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-burgundy/50">
                    Appearance
                  </div>
                  {PUBLIC_THEME_IDS.map((id) => {
                    const preset = getThemePreset(id);
                    const isSelected = (palette ?? "serafina") === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          onSelectPalette(id === "serafina" ? undefined : id);
                          setShowPaletteMenu(false);
                        }}
                        className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[16px] text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-primary-container text-on-primary-container font-semibold"
                            : "text-text-burgundy hover:bg-surface-gray"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-4 h-4 rounded-full shrink-0 overflow-hidden grid grid-cols-2 ring-1 ring-black/10"
                            aria-hidden="true"
                          >
                            <span style={{ backgroundColor: preset.seedColor }} />
                            <span style={{ backgroundColor: preset.companionColor }} />
                          </span>
                          <span className="truncate">{preset.name}</span>
                        </span>
                        {isSelected && <Check size={13} className="shrink-0" />}
                      </button>
                    );
                  })}
                  {palette && palette !== "serafina" && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectPalette(undefined);
                        setShowPaletteMenu(false);
                      }}
                      className="mt-1 pt-2 border-t border-text-burgundy/8 w-full text-left px-2.5 py-1.5 rounded-[14px] text-[11px] text-text-burgundy/60 hover:text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
                    >
                      Reset to default
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div ref={popoverRef} className="relative hidden sm:block">
            <motion.button
              whileTap={{ scale: 0.93 }}
              type="button"
              onClick={() => setShowShortcuts((prev) => !prev)}
              aria-expanded={showShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              className="w-9 h-9 rounded-full bg-surface-gray hover:bg-white border border-text-burgundy/10 flex items-center justify-center text-text-burgundy transition-colors cursor-pointer"
            >
              <Keyboard size={16} />
            </motion.button>

            <AnimatePresence>
              {showShortcuts && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  role="dialog"
                  aria-label="Keyboard shortcuts"
                  className="absolute right-0 mt-2 w-76 bg-white rounded-2xl shadow-xl border border-text-burgundy/10 p-4 z-50"
                >
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-text-burgundy/65">
                      Shortcuts
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowShortcuts(false)}
                      aria-label="Close shortcuts"
                      className="p-1 rounded-lg text-text-burgundy/50 hover:text-text-burgundy hover:bg-surface-gray cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <ul className="flex flex-col gap-1.5 text-xs">
                    {SHORTCUTS.map((s) => (
                      <li key={s.keys} className="flex items-center justify-between gap-2">
                        <span className="text-text-burgundy/75">{s.action}</span>
                        <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-gray border border-text-burgundy/10 text-text-burgundy shrink-0">
                          {s.keys}
                        </kbd>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[10px] text-text-burgundy/45 mt-2.5 pt-2 border-t border-text-burgundy/8">
                    Shortcuts pause while typing. Hold Shift + right-click for the browser menu.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.button
            whileTap={{ scale: 0.93 }}
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="hidden sm:flex w-9 h-9 rounded-full bg-surface-gray hover:bg-primary-container items-center justify-center text-text-burgundy transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </motion.button>
        </div>
      </div>
    </motion.header>
  );
}
