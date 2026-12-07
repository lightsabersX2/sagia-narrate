import React, { useState, useEffect } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  BookOpen,
  Clock,
  Bookmark,
  GraduationCap,
  Play,
  Pause,
  Headphones,
  Plus,
  Sparkles,
  Sun,
  Moon,
  Columns2,
  Volume2,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { motion } from "motion/react";
import { THEME_PRESETS, ThemePreset, ThemePresetId, ThemeTokens } from "../data/themes";

type PreviewMode = "split" | "light" | "dark";

interface Props {
  appliedPalette?: ThemePresetId;
  onApplyPalette: (id: ThemePresetId | undefined) => void;
  onBack: () => void;
}

const SAMPLE_BOOKS = [
  {
    id: "1",
    title: "The Ugly Duckling",
    author: "Hans Christian Andersen",
    language: "English",
    date: "Today",
    progress: 34,
    bookmarks: 3,
    glossary: 6,
  },
  {
    id: "2",
    title: "Le Petit Chaperon rouge",
    author: "Charles Perrault",
    language: "French",
    date: "Dec 4",
    progress: 68,
    bookmarks: 5,
    glossary: 14,
  },
  {
    id: "3",
    title: "Treasure Island",
    author: "Robert Louis Stevenson",
    language: "English",
    date: "Nov 28",
    progress: 0,
    bookmarks: 1,
    glossary: 0,
  },
] as const;

const SAMPLE_SENTENCE = ["Out", "tumbled", "the", "giant", "nestling,", "big,", "gray,", "and", "exceedingly", "curious."];

function MiniSkipIcon({ direction }: { direction: "back" | "fwd" }) {
  const isBack = direction === "back";
  return (
    <svg viewBox="0 0 28 28" fill="none" className="w-[19px] h-[19px]" aria-hidden="true">
      <path
        d={isBack ? "M13.6 6.5A8.5 8.5 0 1 1 5.5 15" : "M14.4 6.5A8.5 8.5 0 1 0 22.5 15"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d={isBack ? "M14.4 3.6L11.2 6.5L14.4 9.4" : "M13.6 3.6L16.8 6.5L13.6 9.4"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="14"
        y="18.2"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.5"
        fontWeight="700"
        fontFamily="Outfit, ui-sans-serif, sans-serif"
      >
        10
      </text>
    </svg>
  );
}

function TokenSwatch({
  label,
  hex,
  textHex,
  copiedHex,
  onCopy,
}: {
  label: string;
  hex: string;
  textHex?: string;
  copiedHex: string | null;
  onCopy: (hex: string) => void;
}) {
  const isCopied = copiedHex === hex;
  return (
    <button
      type="button"
      onClick={() => onCopy(hex)}
      title={`Copy ${hex}`}
      className="group flex flex-col gap-1 text-left cursor-pointer focus:outline-none"
    >
      <div
        className="h-11 rounded-2xl flex items-end justify-between px-2.5 pb-1.5 transition-transform group-hover:scale-[1.03] shadow-xs"
        style={{
          backgroundColor: hex,
          color: textHex ?? "#222",
          boxShadow: "inset 0 0 0 1px rgba(128,128,128,0.16)",
        }}
      >
        <span className="text-[9px] font-mono uppercase opacity-80">{hex}</span>
        {isCopied ? (
          <Check size={11} className="opacity-95" />
        ) : (
          <Copy size={10} className="opacity-0 group-hover:opacity-75 transition-opacity" />
        )}
      </div>
      <span className="text-[10px] font-medium opacity-75 truncate px-0.5">{label}</span>
    </button>
  );
}

function ThemeCanvasSpecimen({
  tokens,
  modeLabel,
  isDark,
  copiedHex,
  onCopy,
}: {
  tokens: ThemeTokens;
  modeLabel: string;
  isDark: boolean;
  copiedHex: string | null;
  onCopy: (hex: string) => void;
}) {
  const [activeBookId, setActiveBookId] = useState<string>("1");
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [tappedIdx, setTappedIdx] = useState<number>(4);
  const [progress, setProgress] = useState<number>(42);

  return (
    <div
      className="rounded-[32px] p-4 sm:p-5 flex flex-col gap-4 transition-colors duration-300"
      style={{
        backgroundColor: tokens.bg,
        color: tokens.ink,
        boxShadow: isDark
          ? "0 18px 42px -14px rgba(0,0,0,0.6), inset 0 0 0 1px rgba(255,255,255,0.06)"
          : "0 14px 36px -14px rgba(20,16,12,0.14), inset 0 0 0 1px rgba(20,16,12,0.07)",
      }}
    >
      {/* Mode Badge + Mini Header */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: `${tokens.ink}14` }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-[11px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: tokens.primary, color: tokens.onPrimary }}
          >
            <svg viewBox="0 0 28 28" className="w-4 h-4" fill="none">
              <path
                d="M5 14V14M9.5 9.5V18.5M14 5.5V22.5M18.5 9.5V18.5M23 12V16"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle cx="5" cy="14" r="1.3" fill="currentColor" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-display text-sm font-semibold truncate leading-tight">
              Sagia Narrate
            </div>
            <div className="text-[10px]" style={{ color: tokens.inkMuted }}>
              {modeLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="px-2.5 py-1 rounded-full text-[10px] font-semibold inline-flex items-center gap-1"
            style={{
              backgroundColor: tokens.primaryContainer,
              color: tokens.onPrimaryContainer,
            }}
          >
            <Plus size={11} />
            Add story
          </span>
        </div>
      </div>

      {/* Interactive Reader + Segmented Library side-by-side / stacked */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        {/* Mini Reader Specimen */}
        <div
          className="sm:col-span-7 rounded-[26px] p-4 flex flex-col gap-3"
          style={{ backgroundColor: tokens.surface }}
        >
          <div>
            <div className="font-serif text-lg font-medium leading-tight">The Ugly Duckling</div>
            <div className="text-[11px] mt-0.5" style={{ color: tokens.inkMuted }}>
              Hans Christian Andersen
            </div>
          </div>

          <div
            className="flex flex-wrap items-center gap-1.5 py-1.5 border-y text-[10px]"
            style={{ borderColor: `${tokens.ink}12` }}
          >
            <span
              className="px-2 py-0.5 rounded-full font-medium"
              style={{ backgroundColor: tokens.card, color: tokens.ink }}
            >
              Serif
            </span>
            <span
              className="px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1"
              style={{
                backgroundColor: tokens.primaryContainer,
                color: tokens.onPrimaryContainer,
              }}
            >
              <Volume2 size={9} />
              Tap: Hear word
            </span>
            <span
              className="px-2 py-0.5 rounded-full font-medium inline-flex items-center gap-1 ml-auto"
              style={{ backgroundColor: tokens.card, color: tokens.ink }}
            >
              <GraduationCap size={10} style={{ color: tokens.primary }} />
              6
            </span>
          </div>

          <p className="font-serif text-[14px] leading-relaxed">
            <span style={{ color: tokens.inkMuted }}>At last, the great egg cracked. </span>
            <span
              className="rounded-md px-1 py-0.5"
              style={{ backgroundColor: `${tokens.secondaryAccent}1e` }}
            >
              {SAMPLE_SENTENCE.map((word, idx) => {
                const isSelected = idx === tappedIdx;
                return (
                  <React.Fragment key={idx}>
                    <button
                      type="button"
                      onClick={() => setTappedIdx(idx)}
                      className="cursor-pointer transition-all rounded-[5px] inline"
                      style={
                        isSelected
                          ? {
                              backgroundColor: tokens.wordPill,
                              borderBottom: `2px solid ${tokens.wordPillBorder}`,
                              padding: "0 3px",
                              fontWeight: 600,
                              color: tokens.ink,
                            }
                          : { padding: "0 1px", color: tokens.ink }
                      }
                      title="Click any word to test highlight contrast"
                    >
                      {word}
                    </button>
                    {idx < SAMPLE_SENTENCE.length - 1 ? " " : ""}
                  </React.Fragment>
                );
              })}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span
              className="px-2.5 py-1 rounded-full text-[10px] font-semibold"
              style={{ backgroundColor: tokens.primary, color: tokens.onPrimary }}
            >
              Primary CTA
            </span>
            <span
              className="px-2.5 py-1 rounded-full text-[10px] font-semibold"
              style={{ backgroundColor: tokens.heroAction, color: tokens.onHeroAction }}
            >
              Hero / Save
            </span>
            <span
              className="px-2.5 py-1 rounded-full text-[10px] font-medium"
              style={{
                backgroundColor: tokens.secondaryContainer,
                color: tokens.onSecondaryContainer,
              }}
            >
              Tonal chip
            </span>
          </div>
        </div>

        {/* Mini Segmented Library Specimen */}
        <div
          className="sm:col-span-5 rounded-[26px] p-3 flex flex-col gap-2"
          style={{ backgroundColor: tokens.surface }}
        >
          <div className="flex items-center justify-between px-1">
            <span className="font-display text-sm font-semibold inline-flex items-center gap-1.5">
              <BookOpen size={13} style={{ color: tokens.primary }} />
              Library
            </span>
            <span className="text-[10px]" style={{ color: tokens.inkMuted }}>
              3 stories
            </span>
          </div>
          <div className="flex flex-col gap-1">
            {SAMPLE_BOOKS.map((book, idx) => {
              const isActive = book.id === activeBookId;
              const isFirst = idx === 0;
              const isLast = idx === SAMPLE_BOOKS.length - 1;
              const radius = isActive
                ? "18px"
                : isFirst
                  ? "18px 18px 9px 9px"
                  : isLast
                    ? "9px 9px 18px 18px"
                    : "9px";

              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => setActiveBookId(book.id)}
                  className="text-left px-3 py-2 transition-all duration-200 cursor-pointer"
                  style={{
                    borderRadius: radius,
                    backgroundColor: isActive ? tokens.primaryContainer : tokens.card,
                    color: isActive ? tokens.onPrimaryContainer : tokens.ink,
                  }}
                >
                  <div className="font-serif text-xs font-semibold truncate">{book.title}</div>
                  <div className="text-[10px] opacity-70 truncate">
                    {book.author} · {book.language}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-[9px] opacity-80">
                    <span className="inline-flex items-center gap-0.5">
                      <Clock size={8} />
                      {book.date}
                    </span>
                    {book.progress > 0 && (
                      <span
                        className="px-1.5 py-0.2 rounded-full font-semibold tabular-nums"
                        style={{
                          backgroundColor: isActive ? `${tokens.heroAction}44` : tokens.surface,
                        }}
                      >
                        {book.progress}%
                      </span>
                    )}
                    {book.bookmarks > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Bookmark size={8} />
                        {book.bookmarks}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mini Floating Audio Dock Specimen */}
      <div
        className="rounded-[24px] px-3.5 pt-2 pb-2.5 flex flex-col gap-2"
        style={{
          backgroundColor: tokens.dockBg,
          boxShadow: isDark
            ? "0 12px 28px -8px rgba(0,0,0,0.65), inset 0 0 0 1px rgba(255,255,255,0.07)"
            : "0 10px 26px -8px rgba(20,16,12,0.14), inset 0 0 0 1px rgba(20,16,12,0.06)",
        }}
      >
        {/* Single-hue interactive scrubber */}
        <button
          type="button"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
            setProgress(Math.round(pct));
          }}
          aria-label="Test timeline scrubber color"
          className="relative w-full py-1.5 cursor-pointer group focus:outline-none"
        >
          <div
            className="relative h-1.5 rounded-full"
            style={{ backgroundColor: tokens.surfaceHigh }}
          >
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-all duration-150"
              style={{ width: `${progress}%`, backgroundColor: tokens.heroAction }}
            />
            <span
              className="absolute top-1/2 -translate-y-1/2 w-[3px] h-3.5 rounded-full"
              style={{
                left: `calc(${progress}% - 1.5px)`,
                backgroundColor: tokens.heroAction,
                boxShadow: `0 0 0 2px ${tokens.card}`,
              }}
            />
          </div>
        </button>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-8 h-8 flex items-center justify-center shrink-0 transition-all duration-300"
              style={{
                borderRadius: isPlaying ? "11px" : "9999px",
                backgroundColor: isPlaying ? tokens.heroContainer : tokens.primaryContainer,
                color: isPlaying ? tokens.onHeroContainer : tokens.onPrimaryContainer,
              }}
            >
              {isPlaying ? (
                <span className="flex items-end gap-[2px] h-3" aria-hidden="true">
                  <span
                    className="w-[2px] h-full rounded-full sagia-eq-bar"
                    style={{ backgroundColor: "currentColor" }}
                  />
                  <span
                    className="w-[2px] h-full rounded-full sagia-eq-bar"
                    style={{ backgroundColor: "currentColor", animationDelay: "0.2s" }}
                  />
                  <span
                    className="w-[2px] h-full rounded-full sagia-eq-bar"
                    style={{ backgroundColor: "currentColor", animationDelay: "0.4s" }}
                  />
                </span>
              ) : (
                <Headphones size={13} />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-serif text-xs font-semibold truncate">The Ugly Duckling</div>
              <div className="text-[10px] tabular-nums" style={{ color: tokens.inkMuted }}>
                4m left · {progress}%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setProgress((p) => Math.max(0, p - 10))}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{
                backgroundColor: tokens.secondaryContainer,
                color: tokens.onSecondaryContainer,
              }}
              aria-label="Preview skip back 10s"
            >
              <MiniSkipIcon direction="back" />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="h-9 w-13 flex items-center justify-center cursor-pointer active:scale-95 transition-all duration-300"
              style={{
                borderRadius: isPlaying ? "14px" : "9999px",
                backgroundColor: tokens.heroAction,
                color: tokens.onHeroAction,
              }}
              aria-label="Toggle preview play morph"
              title="Click to preview pill ↔ squircle morph"
            >
              {isPlaying ? (
                <Pause size={15} className="fill-current" />
              ) : (
                <Play size={15} className="ml-0.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setProgress((p) => Math.min(100, p + 10))}
              className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
              style={{
                backgroundColor: tokens.secondaryContainer,
                color: tokens.onSecondaryContainer,
              }}
              aria-label="Preview skip forward 10s"
            >
              <MiniSkipIcon direction="fwd" />
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1">
            <span
              className="px-2 py-1 rounded-full text-[10px] font-mono font-semibold"
              style={{ backgroundColor: tokens.surface, color: tokens.ink }}
            >
              1×
            </span>
            <span
              className="p-1.5 rounded-full"
              style={{ backgroundColor: tokens.surface, color: tokens.ink }}
            >
              <SlidersHorizontal size={11} />
            </span>
          </div>
        </div>
      </div>

      {/* Swatch Strip */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2 pt-1">
        <TokenSwatch
          label="Canvas"
          hex={tokens.bg}
          textHex={tokens.ink}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Surface"
          hex={tokens.surface}
          textHex={tokens.ink}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Card"
          hex={tokens.card}
          textHex={tokens.ink}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Primary"
          hex={tokens.primary}
          textHex={tokens.onPrimary}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Active tile"
          hex={tokens.primaryContainer}
          textHex={tokens.onPrimaryContainer}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Hero / Play"
          hex={tokens.heroAction}
          textHex={tokens.onHeroAction}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
        <TokenSwatch
          label="Ink"
          hex={tokens.ink}
          textHex={tokens.bg}
          copiedHex={copiedHex}
          onCopy={onCopy}
        />
      </div>
    </div>
  );
}

export function DesignSystemPage({ appliedPalette, onApplyPalette, onBack }: Props) {
  const [selectedId, setSelectedId] = useState<ThemePresetId>(appliedPalette ?? "serafina");
  const [previewMode, setPreviewMode] = useState<PreviewMode>("split");
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onBack]);

  const selected: ThemePreset =
    THEME_PRESETS.find((p) => p.id === selectedId) ?? THEME_PRESETS[0];
  const isApplied = appliedPalette === selected.id;

  const handleCopyHex = (hex: string) => {
    void navigator.clipboard?.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex((cur) => (cur === hex ? null : cur)), 1400);
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Design System Explorer"
      className="container mx-auto px-4 sm:px-6 py-6 max-w-6xl flex flex-col gap-6 pb-16"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-gray hover:bg-primary-container hover:text-on-primary-container text-xs font-semibold text-text-burgundy transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft size={14} />
            <span>Back to reader</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container">
                Internal workbench
              </span>
              <span className="font-mono text-[10px] text-text-burgundy/45">#design-system</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-burgundy truncate mt-1">
              Design System Explorer
            </h2>
            <p className="text-xs text-text-burgundy/60">
              Compare high-personality <strong>dual-tone</strong> M3 Expressive pairs against calm{" "}
              <strong>monochrome</strong> baselines. Separate from the public appearance menu.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {appliedPalette && (
            <button
              type="button"
              onClick={() => onApplyPalette(undefined)}
              title="Revert to default theme"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-surface-gray hover:bg-card-bg text-xs font-medium text-text-burgundy/75 hover:text-text-burgundy transition-colors cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Reset</span>
            </button>
          )}
          <div
            className="flex items-center gap-0.5 bg-surface-gray p-1 rounded-full"
            role="group"
            aria-label="Preview color mode"
          >
            {(
              [
                { id: "split", label: "Both", icon: Columns2 },
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreviewMode(id)}
                aria-pressed={previewMode === id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                  previewMode === id
                    ? "bg-card-bg text-text-burgundy shadow-xs font-semibold"
                    : "text-text-burgundy/60 hover:text-text-burgundy"
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 6-Theme Overview Strip (Dual-tone vs Monochrome) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {THEME_PRESETS.map((preset) => {
          const isSelected = preset.id === selectedId;
          const isLive = appliedPalette === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedId(preset.id)}
              className={`text-left rounded-[24px] p-3 transition-all cursor-pointer flex flex-col gap-2 ${
                isSelected
                  ? "bg-card-bg shadow-md ring-2 ring-accent-lime"
                  : "bg-surface-gray hover:bg-card-bg/85"
              }`}
            >
              {/* Dual light + dark visual preview strip */}
              <div className="h-11 rounded-2xl overflow-hidden grid grid-cols-2 shadow-xs">
                <div
                  className="p-1.5 flex items-center justify-between"
                  style={{ backgroundColor: preset.light.bg }}
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: preset.light.primary }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-md"
                    style={{ backgroundColor: preset.light.primaryContainer }}
                  />
                  <span
                    className="w-4 h-2.5 rounded-full"
                    style={{ backgroundColor: preset.light.heroAction }}
                  />
                </div>
                <div
                  className="p-1.5 flex items-center justify-between"
                  style={{ backgroundColor: preset.dark.bg }}
                >
                  <span
                    className="w-4 h-4 rounded-full"
                    style={{ backgroundColor: preset.dark.primary }}
                  />
                  <span
                    className="w-3.5 h-3.5 rounded-md"
                    style={{ backgroundColor: preset.dark.primaryContainer }}
                  />
                  <span
                    className="w-4 h-2.5 rounded-full"
                    style={{ backgroundColor: preset.dark.heroAction }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-xs font-semibold text-text-burgundy truncate">
                    {preset.name}
                  </span>
                  {isLive && (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-accent-lime shrink-0">
                      Active
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1 mt-1">
                  <span className="text-[9px] font-mono uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-bg-beige/80 text-text-burgundy/65">
                    {preset.category === "dual-tone" ? "Dual-tone" : "Mono"}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Theme Rationale + Trade-off + Sandbox Preview Toggle */}
      <div className="bg-surface-gray rounded-[28px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="w-4 h-4 rounded-full shrink-0 overflow-hidden grid grid-cols-2 ring-1 ring-black/10"
              aria-hidden="true"
            >
              <span style={{ backgroundColor: selected.seedColor }} />
              <span style={{ backgroundColor: selected.companionColor }} />
            </span>
            <h3 className="text-xl font-semibold text-text-burgundy">{selected.name}</h3>
            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-card-bg text-text-burgundy/70">
              {selected.category === "dual-tone" ? "Dual-tone tension" : "Monochrome"}
            </span>
            <span className="text-[11px] text-text-burgundy/55">{selected.mood}</span>
          </div>
          <p className="text-xs text-text-burgundy/80 leading-relaxed">{selected.whyItWorks}</p>
          <p className="text-[11px] text-text-burgundy/60 leading-relaxed">
            <strong className="font-semibold text-text-burgundy/75">Trade-off:</strong>{" "}
            {selected.tradeoff}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onApplyPalette(selected.id)}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer shrink-0 ${
            isApplied
              ? "bg-primary-container text-on-primary-container"
              : "bg-accent-lime hover:opacity-95 shadow-sm"
          }`}
        >
          {isApplied ? (
            <>
              <Check size={14} />
              <span>Previewing in app</span>
            </>
          ) : (
            <>
              <Sparkles size={14} />
              <span>Test locally in app</span>
            </>
          )}
        </button>
      </div>

      {/* Live Interactive Component Specimens */}
      <div
        className={`grid gap-5 ${
          previewMode === "split" ? "grid-cols-1 xl:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {(previewMode === "split" || previewMode === "light") && (
          <ThemeCanvasSpecimen
            tokens={selected.light}
            modeLabel="Light mode · Click books, words, Play & timeline"
            isDark={false}
            copiedHex={copiedHex}
            onCopy={handleCopyHex}
          />
        )}
        {(previewMode === "split" || previewMode === "dark") && (
          <ThemeCanvasSpecimen
            tokens={selected.dark}
            modeLabel="Dark mode · Click books, words, Play & timeline"
            isDark={true}
            copiedHex={copiedHex}
            onCopy={handleCopyHex}
          />
        )}
      </div>

      {/* Typography & Shape Grammar Reference */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface-gray rounded-[28px] p-5 flex flex-col gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-burgundy/55">
            Typography Roles
          </span>
          <div className="flex flex-col gap-2.5 text-text-burgundy">
            <div>
              <div className="font-display text-2xl font-semibold">Playfair Display — Headings</div>
              <div className="text-[10px] text-text-burgundy/55">Brand wordmark, section headers, modal titles</div>
            </div>
            <div>
              <div className="font-serif text-lg">Lora — Long-form reading &amp; book titles</div>
              <div className="text-[10px] text-text-burgundy/55">Tuned for warm readability at 14px–26px</div>
            </div>
            <div>
              <div className="font-sans text-sm font-medium">Outfit — UI controls, chips &amp; metadata</div>
              <div className="text-[10px] text-text-burgundy/55">Uses tabular-nums for clean percentages &amp; timers</div>
            </div>
            <div>
              <div className="font-mono text-xs">JetBrains Mono — 1.25× · /ˈlɪv.si/ · Shortcuts</div>
              <div className="text-[10px] text-text-burgundy/55">Reserved strictly for speed values, IPA &amp; keycaps</div>
            </div>
          </div>
        </div>

        <div className="bg-surface-gray rounded-[28px] p-5 flex flex-col gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-burgundy/55">
            M3 Expressive Shape Scale
          </span>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-card-bg rounded-[32px] p-3.5">
              <div className="font-semibold">32px Outer Panel</div>
              <div className="text-[10px] text-text-burgundy/55 mt-0.5">Reader, Library, Dock, Modals</div>
            </div>
            <div className="bg-primary-container text-on-primary-container rounded-[24px] p-3.5">
              <div className="font-semibold">24px Active Tile</div>
              <div className="text-[10px] opacity-70 mt-0.5">Concentric inside 32px container</div>
            </div>
            <div className="bg-card-bg rounded-[12px] p-3.5">
              <div className="font-semibold">12px Inner Seam</div>
              <div className="text-[10px] text-text-burgundy/55 mt-0.5">Inactive segmented list rows</div>
            </div>
            <div className="bg-accent-coral text-[var(--sagia-on-coral)] rounded-full p-3.5 text-center flex flex-col justify-center">
              <div className="font-semibold">Full Pill ↔ 18px</div>
              <div className="text-[10px] opacity-80 mt-0.5">Morphs on Play / Pause</div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
