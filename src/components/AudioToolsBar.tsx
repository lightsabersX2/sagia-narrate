import React from "react";
import {
  SpellCheck2,
  Download,
  Database,
  Trash2,
  AlertTriangle,
  RotateCw,
  Check,
  X,
  Loader2,
  Highlighter,
  Timer,
  GraduationCap,
  Volume2,
} from "lucide-react";
import { AudioCacheStats } from "../services/audioCacheDb";
import { FlaggedChunk } from "../utils/audioQuality";
import { VoiceEngine } from "../data/voices";
import { HighlightMode, WordClickMode } from "../types";

export type SleepTimerMode = "off" | "5m" | "15m" | "30m" | "chapter";

interface ExportProgress {
  current: number;
  total: number;
}

interface Props {
  voiceSource: VoiceEngine;
  highlightMode: HighlightMode;
  wordClickMode: WordClickMode;
  sleepTimerMode: SleepTimerMode;
  sleepRemainingSec: number | null;
  lexiconCount: number;
  glossaryCount: number;
  cacheStats: AudioCacheStats;
  exportProgress: ExportProgress | null;
  flaggedChunks: FlaggedChunk[];
  showReview: boolean;
  rerenderingId: string | null;
  onChangeHighlightMode: (mode: HighlightMode) => void;
  onChangeWordClickMode: (mode: WordClickMode) => void;
  onCycleSleepTimer: () => void;
  onOpenPronunciation: () => void;
  onOpenGlossary: () => void;
  onExportWav: () => void;
  onCancelExport: () => void;
  onClearCache: () => void;
  onToggleReview: () => void;
  onJumpToFlagged: (pos: number) => void;
  onRerenderFlagged: (chunk: FlaggedChunk) => void;
  onDismissFlagged: (id: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function AudioToolsBar({
  voiceSource,
  highlightMode,
  wordClickMode,
  sleepTimerMode,
  sleepRemainingSec,
  lexiconCount,
  glossaryCount,
  cacheStats,
  exportProgress,
  flaggedChunks,
  showReview,
  rerenderingId,
  onChangeHighlightMode,
  onChangeWordClickMode,
  onCycleSleepTimer,
  onOpenPronunciation,
  onOpenGlossary,
  onExportWav,
  onCancelExport,
  onClearCache,
  onToggleReview,
  onJumpToFlagged,
  onRerenderFlagged,
  onDismissFlagged,
}: Props) {
  const canExport = voiceSource === "gemini" || voiceSource === "kokoro";

  const sleepLabel =
    sleepTimerMode === "off"
      ? "Sleep"
      : sleepTimerMode === "chapter"
        ? "End of ch."
        : sleepRemainingSec !== null
          ? formatCountdown(sleepRemainingSec)
          : sleepTimerMode;

  return (
    <div className="flex flex-col gap-3 pt-3 border-t border-text-burgundy/8">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Highlight mode selector: Off | Word | Sentence */}
          <div
            className="flex items-center gap-0.5 bg-surface-gray p-0.5 rounded-full border border-text-burgundy/8"
            role="group"
            aria-label="Follow-along highlight mode"
            title="Choose follow-along highlighting: Word (live word-by-word on Device TTS), Sentence, or Off (shortcut: H)"
          >
            <span className="pl-2 pr-1 text-accent-lavender flex items-center" aria-hidden="true">
              <Highlighter size={13} />
            </span>
            {(
              [
                { id: "word", label: "Word" },
                { id: "sentence", label: "Sentence" },
                { id: "off", label: "Off" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeHighlightMode(opt.id)}
                aria-pressed={highlightMode === opt.id}
                className={`px-2 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                  highlightMode === opt.id
                    ? "bg-white text-text-burgundy shadow-xs font-semibold"
                    : "text-text-burgundy/60 hover:text-text-burgundy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Language learner word-click toggle: Jump vs Hear word */}
          <div
            className="flex items-center gap-0.5 bg-surface-gray p-0.5 rounded-full border border-text-burgundy/8"
            role="group"
            aria-label="Reader word tap action"
            title="Choose what happens when you click a word while reading: jump narration there, or just hear that single word pronounced"
          >
            <span className="pl-2 pr-1 text-accent-lime flex items-center" aria-hidden="true">
              <Volume2 size={13} />
            </span>
            {(
              [
                { id: "jump", label: "Jump" },
                { id: "pronounce", label: "Hear word" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeWordClickMode(opt.id)}
                aria-pressed={wordClickMode === opt.id}
                className={`px-2 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                  wordClickMode === opt.id
                    ? "bg-primary-container text-on-primary-container shadow-xs font-semibold"
                    : "text-text-burgundy/60 hover:text-text-burgundy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenPronunciation}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-gray hover:bg-white border border-transparent hover:border-text-burgundy/10 text-text-burgundy font-medium transition-all cursor-pointer"
            title="Fix pronunciation of character names and unusual words"
          >
            <SpellCheck2 size={14} className="text-accent-lavender" aria-hidden="true" />
            <span>Pronunciation</span>
            {lexiconCount > 0 && (
              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded-full bg-accent-lavender/25">
                {lexiconCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenGlossary}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-gray hover:bg-white border border-transparent hover:border-text-burgundy/10 text-text-burgundy font-medium transition-all cursor-pointer"
            title="Open saved vocabulary words & flashcard test for this book"
          >
            <GraduationCap size={14} className="text-accent-lime" aria-hidden="true" />
            <span>Glossary</span>
            {glossaryCount > 0 && (
              <span className="font-mono text-[10px] px-1.5 rounded-full bg-accent-lime/15 text-accent-lime font-semibold">
                {glossaryCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onCycleSleepTimer}
            aria-pressed={sleepTimerMode !== "off"}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium transition-all border cursor-pointer ${
              sleepTimerMode !== "off"
                ? "bg-accent-lavender text-text-burgundy border-accent-lavender shadow-xs"
                : "bg-surface-gray hover:bg-white border-transparent hover:border-text-burgundy/10 text-text-burgundy"
            }`}
            title="Cycle sleep timer: Off → 5m → 15m → 30m → End of chapter"
          >
            <Timer
              size={13}
              className={sleepTimerMode !== "off" ? "text-text-burgundy" : "text-accent-lavender"}
              aria-hidden="true"
            />
            <span className={sleepRemainingSec !== null ? "font-mono" : ""}>{sleepLabel}</span>
          </button>

          {canExport && (
            <button
              type="button"
              onClick={exportProgress ? onCancelExport : onExportWav}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-gray hover:bg-white border border-transparent hover:border-text-burgundy/10 text-text-burgundy font-medium transition-all cursor-pointer"
              title="Render and download the full story as a single WAV file (reuses cached chunks)"
            >
              {exportProgress ? (
                <>
                  <Loader2 size={13} className="animate-spin text-accent-lavender" />
                  <span>
                    Exporting {exportProgress.current}/{exportProgress.total}
                  </span>
                  <X size={12} className="opacity-60" />
                </>
              ) : (
                <>
                  <Download size={14} className="text-accent-lavender" aria-hidden="true" />
                  <span>Export WAV</span>
                </>
              )}
            </button>
          )}

          {flaggedChunks.length > 0 && (
            <button
              type="button"
              onClick={onToggleReview}
              aria-expanded={showReview}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100/80 border border-amber-200/70 text-amber-900 font-medium transition-all cursor-pointer"
            >
              <AlertTriangle size={13} aria-hidden="true" />
              <span>
                {flaggedChunks.length} flagged {flaggedChunks.length === 1 ? "chunk" : "chunks"}
              </span>
            </button>
          )}
        </div>

        {cacheStats.count > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-text-burgundy/55">
            <Database size={12} aria-hidden="true" />
            <span className="font-mono" title="Audio chunks saved in browser IndexedDB">
              {cacheStats.count} cached ({formatBytes(cacheStats.totalBytes)})
            </span>
            <button
              type="button"
              onClick={onClearCache}
              aria-label="Clear cached audio"
              title="Clear saved audio cache"
              className="p-1 rounded-md hover:bg-red-500/10 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 size={12} />
            </button>
          </div>
        )}
      </div>

      {exportProgress && (
        <div className="w-full h-1.5 bg-surface-gray rounded-full overflow-hidden">
          <div
            className="h-full bg-accent-lime transition-all duration-200"
            style={{
              width: `${Math.round((exportProgress.current / Math.max(1, exportProgress.total)) * 100)}%`,
            }}
          />
        </div>
      )}

      {showReview && flaggedChunks.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200/60 rounded-2xl p-3 flex flex-col gap-2 animate-fadeIn">
          <div className="text-[11px] font-semibold text-amber-900">
            Audio quality checks flagged {flaggedChunks.length}{" "}
            {flaggedChunks.length === 1 ? "chunk" : "chunks"}
          </div>
          {flaggedChunks.map((chunk) => {
            const isRerendering = rerenderingId === chunk.id;
            return (
              <div
                key={chunk.id}
                className="bg-white/90 border border-amber-200/50 rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onJumpToFlagged(chunk.startPos)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                  title="Jump to this chunk"
                >
                  <div className="flex flex-wrap gap-1 mb-1">
                    {chunk.issues.map((issue) => (
                      <span
                        key={issue.code}
                        className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900"
                      >
                        {issue.label} ({issue.detail})
                      </span>
                    ))}
                  </div>
                  <p className="text-[11px] text-text-burgundy/75 line-clamp-1 italic">
                    &ldquo;{chunk.text.trim().slice(0, 90)}…&rdquo;
                  </p>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRerenderFlagged(chunk)}
                    disabled={isRerendering}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-gray hover:bg-accent-lavender/30 text-text-burgundy font-medium disabled:opacity-50 transition-colors cursor-pointer"
                    title="Re-render chunk bypassing cache"
                  >
                    <RotateCw size={11} className={isRerendering ? "animate-spin" : ""} />
                    <span>{isRerendering ? "Retrying…" : "Re-render"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissFlagged(chunk.id)}
                    aria-label="Accept and dismiss flagged chunk"
                    title="Accept as is"
                    className="p-1.5 rounded-lg text-text-burgundy/50 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                  >
                    <Check size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
