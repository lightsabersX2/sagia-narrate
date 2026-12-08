import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  X,
  GraduationCap,
  BookMarked,
  Volume2,
  Trash2,
  Check,
  RotateCcw,
  Plus,
  Sparkles,
  Loader2,
  Eye,
  Clock,
  CheckCircle2,
  Quote,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GlossaryEntry } from "../types";
import {
  SRS_INTERVALS,
  formatNextReview,
  lookupWordDefinition,
} from "../utils/dictionary";

interface Props {
  open: boolean;
  storyTitle: string;
  language?: string;
  entries: GlossaryEntry[];
  spacedRepetition: boolean;
  onToggleSpacedRepetition: (enabled: boolean) => void;
  onUpdateEntries: (next: GlossaryEntry[]) => void;
  onSpeakWord: (word: string) => void;
  onClose: () => void;
}

type TabMode = "list" | "test";
type FilterMode = "learning" | "due" | "learned" | "all";

function isDueNow(entry: GlossaryEntry): boolean {
  if (entry.learned) return false;
  if (!entry.nextReviewAt) return true;
  return entry.nextReviewAt <= Date.now();
}

export function GlossaryModal({
  open,
  storyTitle,
  language,
  entries,
  spacedRepetition,
  onToggleSpacedRepetition,
  onUpdateEntries,
  onSpeakWord,
  onClose,
}: Props) {
  const [lookupMiss, setLookupMiss] = useState<string | null>(null);
  const [tab, setTab] = useState<TabMode>("list");
  const [filter, setFilter] = useState<FilterMode>("learning");

  // Manual add form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newWord, setNewWord] = useState("");
  const [newDef, setNewDef] = useState("");
  const [newPhonetic, setNewPhonetic] = useState("");
  const [newPos, setNewPos] = useState("");
  const [newContext, setNewContext] = useState("");
  const [lookingUp, setLookingUp] = useState(false);

  // Flashcard quiz session state
  const [deckIds, setDeckIds] = useState<string[]>([]);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [sessionMastered, setSessionMastered] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showClue, setShowClue] = useState(false);

  const learningCount = useMemo(() => entries.filter((e) => !e.learned).length, [entries]);
  const dueCount = useMemo(() => entries.filter(isDueNow).length, [entries]);
  const learnedCount = useMemo(() => entries.filter((e) => e.learned).length, [entries]);

  const filteredEntries = useMemo(() => {
    const sorted = [...entries].sort((a, b) => b.addedAt - a.addedAt);
    if (filter === "learning") return sorted.filter((e) => !e.learned);
    if (filter === "due") return sorted.filter(isDueNow);
    if (filter === "learned") return sorted.filter((e) => e.learned);
    return sorted;
  }, [entries, filter]);

  const startTestSession = useCallback(
    (includeAll = false) => {
      const pool = includeAll
        ? entries
        : spacedRepetition
          ? entries.filter(isDueNow)
          : entries.filter((e) => !e.learned);
      const ids = pool.map((e) => e.id);
      setDeckIds(ids);
      setSessionTotal(ids.length);
      setSessionMastered(0);
      setRevealed(false);
      setShowClue(false);
      setTab("test");
    },
    [entries, spacedRepetition],
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const currentCard = useMemo(() => {
    if (deckIds.length === 0) return null;
    return entries.find((e) => e.id === deckIds[0]) ?? null;
  }, [deckIds, entries]);

  const handleAutoDefine = async () => {
    if (!newWord.trim() || lookingUp) return;
    setLookingUp(true);
    setLookupMiss(null);
    const res = await lookupWordDefinition(newWord.trim(), language);
    if (res) {
      setNewDef(res.definition);
      setNewPhonetic(res.phonetic ?? "");
      setNewPos(res.partOfSpeech ?? "");
    } else {
      setLookupMiss(`No dictionary entry found for “${newWord.trim()}”. Write your own definition.`);
    }
    setLookingUp(false);
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const w = newWord.trim();
    if (!w) return;
    const exists = entries.some((item) => item.word.toLowerCase() === w.toLowerCase());
    if (exists) {
      onUpdateEntries(
        entries.map((item) =>
          item.word.toLowerCase() === w.toLowerCase()
            ? {
                ...item,
                definition: newDef.trim() || item.definition,
                phonetic: newPhonetic.trim() || item.phonetic,
                partOfSpeech: newPos.trim() || item.partOfSpeech,
                contextSentence: newContext.trim() || item.contextSentence,
              }
            : item,
        ),
      );
    } else {
      const entry: GlossaryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        word: w,
        definition: newDef.trim() || "No definition saved yet — click edit or auto-define.",
        phonetic: newPhonetic.trim() || undefined,
        partOfSpeech: newPos.trim() || undefined,
        contextSentence: newContext.trim() || undefined,
        addedAt: Date.now(),
        learned: false,
        srsStep: 0,
      };
      onUpdateEntries([entry, ...entries]);
    }
    setNewWord("");
    setNewDef("");
    setNewPhonetic("");
    setNewPos("");
    setNewContext("");
    setShowAddForm(false);
  };

  const handleToggleLearned = (id: string) => {
    onUpdateEntries(
      entries.map((e) =>
        e.id === id
          ? {
              ...e,
              learned: !e.learned,
              srsStep: !e.learned ? SRS_INTERVALS.length - 1 : 0,
              nextReviewAt: !e.learned ? undefined : Date.now(),
              lastReviewedAt: Date.now(),
            }
          : e,
      ),
    );
  };

  const handleDelete = (id: string) => {
    onUpdateEntries(entries.filter((e) => e.id !== id));
    setDeckIds((prev) => prev.filter((item) => item !== id));
  };

  // Flashcard grading handlers
  const handleStillLearning = () => {
    if (!currentCard) return;
    const now = Date.now();
    if (spacedRepetition) {
      onUpdateEntries(
        entries.map((e) =>
          e.id === currentCard.id
            ? {
                ...e,
                learned: false,
                srsStep: 0,
                nextReviewAt: now + SRS_INTERVALS[0].ms,
                lastReviewedAt: now,
              }
            : e,
        ),
      );
    }
    // Move to the back of the session deck so user keeps seeing it until learned
    setDeckIds((prev) => (prev.length <= 1 ? prev : [...prev.slice(1), prev[0]]));
    setRevealed(false);
    setShowClue(false);
  };

  const handleHardSrs = () => {
    if (!currentCard) return;
    const now = Date.now();
    const keepStep = Math.max(0, currentCard.srsStep);
    const interval = SRS_INTERVALS[Math.min(keepStep, SRS_INTERVALS.length - 1)];
    onUpdateEntries(
      entries.map((e) =>
        e.id === currentCard.id
          ? {
              ...e,
              learned: false,
              srsStep: keepStep,
              nextReviewAt: now + interval.ms,
              lastReviewedAt: now,
            }
          : e,
      ),
    );
    setDeckIds((prev) => prev.slice(1));
    setSessionMastered((m) => m + 1);
    setRevealed(false);
    setShowClue(false);
  };

  const handleIKnowThisWord = () => {
    if (!currentCard) return;
    const now = Date.now();
    if (spacedRepetition) {
      const nextStep = currentCard.srsStep + 1;
      const reachedEnd = nextStep >= SRS_INTERVALS.length;
      const interval = reachedEnd ? null : SRS_INTERVALS[nextStep];
      onUpdateEntries(
        entries.map((e) =>
          e.id === currentCard.id
            ? {
                ...e,
                learned: reachedEnd,
                srsStep: Math.min(nextStep, SRS_INTERVALS.length - 1),
                nextReviewAt: interval ? now + interval.ms : undefined,
                lastReviewedAt: now,
              }
            : e,
        ),
      );
    } else {
      onUpdateEntries(
        entries.map((e) =>
          e.id === currentCard.id ? { ...e, learned: true, lastReviewedAt: now } : e,
        ),
      );
    }
    setDeckIds((prev) => prev.slice(1));
    setSessionMastered((m) => m + 1);
    setRevealed(false);
    setShowClue(false);
  };

  const nextIntervalLabel = useMemo(() => {
    if (!currentCard) return "";
    const nextStep = currentCard.srsStep + 1;
    if (nextStep >= SRS_INTERVALS.length) return "Mastered";
    return SRS_INTERVALS[nextStep].shortLabel;
  }, [currentCard]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Vocabulary glossary for ${storyTitle}`}
            className="w-full max-w-2xl h-[min(640px,86vh)] bg-card-bg rounded-[32px] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-text-burgundy/10 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-semibold text-text-burgundy flex items-center gap-2">
                  <GraduationCap size={20} className="text-accent-lime shrink-0" />
                  <span className="truncate">Glossary &amp; Study</span>
                </h2>
                <p className="text-xs text-text-burgundy/55 truncate mt-0.5">
                  {storyTitle} · {learningCount} learning · {learnedCount} learned
                </p>
              </div>

              <div className="contents sm:flex sm:items-center sm:gap-2 sm:shrink-0">
                <div
                  className="order-last sm:order-none w-full sm:w-auto flex items-center gap-0.5 bg-surface-gray p-0.5 rounded-full border border-text-burgundy/8"
                  role="tablist"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "list"}
                    onClick={() => setTab("list")}
                    className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-full text-sm sm:text-xs font-semibold transition-all cursor-pointer ${
                      tab === "list"
                        ? "bg-white text-text-burgundy shadow-xs"
                        : "text-text-burgundy/60 hover:text-text-burgundy"
                    }`}
                  >
                    <BookMarked size={13} />
                    <span>Words ({entries.length})</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === "test"}
                    onClick={() => startTestSession(false)}
                    disabled={entries.length === 0}
                    className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 min-h-11 sm:min-h-0 sm:py-1.5 rounded-full text-sm sm:text-xs font-semibold transition-all disabled:opacity-40 cursor-pointer ${
                      tab === "test"
                        ? "bg-accent-lime shadow-xs"
                        : "text-text-burgundy/60 hover:text-text-burgundy"
                    }`}
                  >
                    <Sparkles size={13} />
                    <span>Take test</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close glossary"
                  className="w-11 h-11 sm:w-auto sm:h-auto sm:p-2 flex items-center justify-center rounded-full text-text-burgundy/55 hover:text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Spaced Repetition Toggle & Transparent Interval Ladder */}
            <div className="px-5 sm:px-6 py-3 sm:py-2.5 bg-surface-gray/70 border-b border-text-burgundy/8 flex flex-wrap items-center justify-between gap-2.5 text-sm sm:text-[11px]">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <button
                  type="button"
                  role="switch"
                  aria-checked={spacedRepetition}
                  onClick={() => onToggleSpacedRepetition(!spacedRepetition)}
                  className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                    spacedRepetition ? "bg-accent-lime" : "bg-text-burgundy/20"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                      spacedRepetition ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
                <span className="font-semibold text-text-burgundy">Spaced repetition</span>
              </label>

              {spacedRepetition ? (
                <div
                  className="flex flex-wrap items-center gap-1.5 sm:gap-1 text-xs sm:text-[10px] text-text-burgundy/65"
                  title="Review intervals used when Spaced Repetition is enabled"
                >
                  <Clock size={11} className="text-accent-lime mr-0.5" aria-hidden="true" />
                  <span className="mr-0.5 hidden sm:inline">Intervals:</span>
                  {SRS_INTERVALS.map((step, i) => (
                    <React.Fragment key={step.step}>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-text-burgundy/10 font-mono text-text-burgundy font-medium">
                        {step.shortLabel}
                      </span>
                      {i < SRS_INTERVALS.length - 1 && <span className="hidden sm:inline opacity-40">→</span>}
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <span className="text-[10px] text-text-burgundy/55">
                  Off — repeats unlearned cards until you click &ldquo;I know this word&rdquo;
                </span>
              )}
            </div>

            {/* Body with stable container height & smooth animated tab transitions */}
            <div className="flex-1 overflow-y-auto p-6">
              <AnimatePresence mode="wait" initial={false}>
              {tab === "list" ? (
                <motion.div
                  key="glossary-tab-list"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col gap-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 flex-nowrap sm:flex-wrap overflow-x-auto max-w-full -mx-1 px-1 [scrollbar-width:none]">
                      {(
                        [
                          { id: "learning", label: `Learning (${learningCount})` },
                          ...(spacedRepetition
                            ? [{ id: "due" as const, label: `Due (${dueCount})` }]
                            : []),
                          { id: "learned", label: `Learned (${learnedCount})` },
                          { id: "all", label: `All (${entries.length})` },
                        ] as Array<{ id: FilterMode; label: string }>
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFilter(f.id)}
                          className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                            filter === f.id
                              ? "bg-text-burgundy text-bg-beige"
                              : "bg-surface-gray text-text-burgundy/70 hover:text-text-burgundy"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowAddForm((prev) => !prev)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-gray hover:bg-accent-lime/15 text-text-burgundy text-xs font-semibold border border-text-burgundy/10 transition-colors cursor-pointer"
                    >
                      <Plus size={13} />
                      <span>Add word</span>
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {showAddForm && (
                      <motion.form
                        initial={{ opacity: 0, height: 0, marginTop: 0 }}
                        animate={{ opacity: 1, height: "auto", marginTop: 4 }}
                        exit={{ opacity: 0, height: 0, marginTop: 0 }}
                        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                        onSubmit={handleAddEntry}
                        className="bg-surface-gray/75 rounded-[22px] p-4 flex flex-col gap-2.5 overflow-hidden"
                      >
                        <div className="flex gap-2">
                          <input
                            type="text"
                            required
                            value={newWord}
                            onChange={(e) => {
                              setNewWord(e.target.value);
                              setLookupMiss(null);
                            }}
                            placeholder="Word or phrase..."
                            className="flex-1 bg-white px-3 py-2 rounded-xl text-xs border border-text-burgundy/10 outline-none focus:border-accent-lime text-text-burgundy"
                          />
                          <button
                            type="button"
                            onClick={() => void handleAutoDefine()}
                            disabled={!newWord.trim() || lookingUp}
                            className="px-3 py-2 rounded-xl bg-white hover:bg-bg-beige border border-text-burgundy/12 text-xs font-medium text-text-burgundy flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
                          >
                            {lookingUp ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Sparkles size={12} className="text-accent-lime" />
                            )}
                            <span>Auto-define</span>
                          </button>
                        </div>
                        {lookupMiss && (
                          <p role="status" className="text-[11px] text-text-burgundy/70 px-1">
                            {lookupMiss}
                          </p>
                        )}
                        <textarea
                          rows={2}
                          value={newDef}
                          onChange={(e) => setNewDef(e.target.value)}
                          placeholder="Meaning / definition..."
                          className="w-full bg-white px-3 py-2 rounded-xl text-xs border border-text-burgundy/10 outline-none focus:border-accent-lime resize-none text-text-burgundy"
                        />
                        <input
                          type="text"
                          value={newContext}
                          onChange={(e) => setNewContext(e.target.value)}
                          placeholder="Example sentence (optional)..."
                          className="w-full bg-white px-3 py-2 rounded-xl text-xs border border-text-burgundy/10 outline-none focus:border-accent-lime text-text-burgundy"
                        />
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setShowAddForm(false)}
                            className="px-3 py-1.5 rounded-full text-xs text-text-burgundy/65 hover:text-text-burgundy cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-4 py-1.5 rounded-full bg-accent-lime text-xs font-semibold cursor-pointer shadow-xs"
                          >
                            Save to glossary
                          </button>
                        </div>
                      </motion.form>
                    )}
                  </AnimatePresence>

                  {entries.length === 0 ? (
                    <div className="py-12 text-center flex flex-col items-center gap-2 text-text-burgundy/55">
                      <BookMarked size={28} className="opacity-45" />
                      <p className="text-sm font-medium text-text-burgundy/75">
                        No glossary words for this book yet
                      </p>
                      <p className="text-xs max-w-sm">
                        <span className="pointer-coarse:hidden">Right-click</span><span className="hidden pointer-coarse:inline">Long-press</span> any word while reading to look it up or save it here, then test
                        yourself with flashcards.
                      </p>
                    </div>
                  ) : filteredEntries.length === 0 ? (
                    <div className="py-10 text-center text-xs text-text-burgundy/55">
                      No words in this filter.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2.5">
                      {filteredEntries.map((entry) => {
                        const due = isDueNow(entry);
                        return (
                          <div
                            key={entry.id}
                            className={`rounded-2xl p-4 border transition-colors flex items-start justify-between gap-3 ${
                              entry.learned
                                ? "bg-surface-gray/45 border-text-burgundy/8 opacity-80"
                                : "bg-surface-gray/75 border-text-burgundy/10"
                            }`}
                          >
                            <div className="min-w-0 flex-1 flex flex-col gap-1">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <span className="font-serif text-base font-semibold text-text-burgundy">
                                  {entry.word}
                                </span>
                                {entry.phonetic && (
                                  <span className="font-mono text-[11px] text-text-burgundy/50">
                                    {entry.phonetic}
                                  </span>
                                )}
                                {entry.partOfSpeech && (
                                  <span className="text-[10px] italic px-1.5 py-0.5 rounded bg-white text-text-burgundy/65">
                                    {entry.partOfSpeech}
                                  </span>
                                )}
                                {entry.learned ? (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-accent-lime/15 text-accent-lime">
                                    Learned
                                  </span>
                                ) : spacedRepetition ? (
                                  <span
                                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                                      due
                                        ? "bg-accent-lavender/25 text-text-burgundy font-semibold"
                                        : "bg-white text-text-burgundy/60"
                                    }`}
                                  >
                                    {due ? "Due now" : `Next ${formatNextReview(entry.nextReviewAt)}`}
                                  </span>
                                ) : null}
                              </div>

                              <p className="text-xs text-text-burgundy/85 leading-relaxed">
                                {entry.definition}
                              </p>

                              {entry.contextSentence && (
                                <p className="text-[11px] italic text-text-burgundy/55 mt-1 pl-2.5 border-l-2 border-accent-lime/40 line-clamp-2">
                                  &ldquo;{entry.contextSentence}&rdquo;
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => onSpeakWord(entry.word)}
                                aria-label={`Pronounce ${entry.word}`}
                                title="Hear word"
                                className="p-1.5 rounded-lg text-text-burgundy/55 hover:text-text-burgundy hover:bg-white transition-colors cursor-pointer"
                              >
                                <Volume2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleLearned(entry.id)}
                                aria-label={
                                  entry.learned ? `Study ${entry.word} again` : `Mark ${entry.word} learned`
                                }
                                title={entry.learned ? "Move back to learning" : "Mark as learned"}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                  entry.learned
                                    ? "text-accent-lime hover:bg-white"
                                    : "text-text-burgundy/45 hover:text-accent-lime hover:bg-white"
                                }`}
                              >
                                {entry.learned ? <RotateCcw size={14} /> : <Check size={14} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(entry.id)}
                                aria-label={`Remove ${entry.word}`}
                                title="Remove from glossary"
                                className="p-1.5 rounded-lg text-text-burgundy/35 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              ) : (
                /* Flashcard Test View */
                <motion.div
                  key="glossary-tab-test"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col items-center gap-5 py-2"
                >
                  {!currentCard ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="py-10 text-center flex flex-col items-center gap-3 max-w-sm"
                    >
                      <div className="w-14 h-14 rounded-2xl bg-accent-lime/15 text-accent-lime flex items-center justify-center">
                        <CheckCircle2 size={30} />
                      </div>
                      <h3 className="text-2xl font-semibold text-text-burgundy">
                        {sessionTotal > 0 ? "Session complete!" : "All caught up!"}
                      </h3>
                      <p className="text-xs text-text-burgundy/65 leading-relaxed">
                        {sessionTotal > 0
                          ? `You reviewed ${sessionTotal} ${sessionTotal === 1 ? "word" : "words"} in this session.`
                          : spacedRepetition
                            ? "No words are due for review right now. Come back when your next interval arrives, or practice all words."
                            : "You’ve marked every word in this book as learned."}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          type="button"
                          onClick={() => startTestSession(true)}
                          className="px-4 py-2 rounded-full bg-accent-lime text-xs font-semibold cursor-pointer shadow-xs"
                        >
                          Practice all {entries.length} words
                        </button>
                        <button
                          type="button"
                          onClick={() => setTab("list")}
                          className="px-4 py-2 rounded-full bg-surface-gray text-text-burgundy text-xs font-medium cursor-pointer"
                        >
                          Back to list
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <>
                      {/* Session progress */}
                      <div className="w-full flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs text-text-burgundy/60">
                          <span className="tabular-nums">
                            {deckIds.length} remaining in deck
                          </span>
                          <span className="font-mono tabular-nums">
                            {sessionMastered} / {sessionTotal} done
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-gray overflow-hidden">
                          <motion.div
                            className="h-full bg-accent-lime rounded-full"
                            initial={false}
                            animate={{
                              width: `${
                                sessionTotal > 0
                                  ? Math.round((sessionMastered / sessionTotal) * 100)
                                  : 0
                              }%`,
                            }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>

                      {/* Interactive Reveal Card */}
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={currentCard.id}
                          initial={{ opacity: 0, x: 24, scale: 0.98 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -24, scale: 0.98 }}
                          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                          onClick={() => !revealed && setRevealed(true)}
                          className={`w-full min-h-[250px] rounded-3xl p-7 border border-text-burgundy/12 bg-surface-gray/75 flex flex-col items-center justify-center text-center gap-4 shadow-xs ${
                            !revealed ? "cursor-pointer hover:border-accent-lime/50 transition-colors" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-serif text-3xl sm:text-4xl font-semibold text-text-burgundy">
                              {currentCard.word}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSpeakWord(currentCard.word);
                              }}
                              aria-label={`Pronounce ${currentCard.word}`}
                              className="p-2 rounded-full bg-white text-text-burgundy/70 hover:text-accent-lime shadow-xs transition-colors cursor-pointer"
                            >
                              <Volume2 size={16} />
                            </button>
                          </div>

                          {(currentCard.phonetic || currentCard.partOfSpeech) && (
                            <div className="flex items-center gap-2 text-xs text-text-burgundy/55">
                              {currentCard.phonetic && (
                                <span className="font-mono">{currentCard.phonetic}</span>
                              )}
                              {currentCard.partOfSpeech && (
                                <span className="italic">{currentCard.partOfSpeech}</span>
                              )}
                            </div>
                          )}

                          {!revealed ? (
                            <div className="flex flex-col items-center gap-3 mt-2">
                              {currentCard.contextSentence &&
                                (showClue ? (
                                  <p className="text-xs italic text-text-burgundy/70 max-w-md bg-white/80 rounded-xl px-3.5 py-2 border border-text-burgundy/8">
                                    &ldquo;{currentCard.contextSentence}&rdquo;
                                  </p>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setShowClue(true);
                                    }}
                                    className="flex items-center gap-1.5 text-[11px] text-text-burgundy/55 hover:text-text-burgundy cursor-pointer"
                                  >
                                    <Quote size={11} />
                                    <span>Show sentence clue</span>
                                  </button>
                                ))}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setRevealed(true);
                                }}
                                className="mt-1 flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-bg-beige border border-text-burgundy/12 text-xs font-semibold text-text-burgundy shadow-xs cursor-pointer"
                              >
                                <Eye size={14} className="text-accent-lime" />
                                <span>Reveal meaning</span>
                              </button>
                            </div>
                          ) : (
                            <motion.div
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.2 }}
                              className="w-full pt-4 mt-1 border-t border-text-burgundy/10 flex flex-col items-center gap-2.5"
                            >
                              <p className="text-sm sm:text-base text-text-burgundy leading-relaxed max-w-lg">
                                {currentCard.definition}
                              </p>
                              {currentCard.contextSentence && (
                                <p className="text-xs italic text-text-burgundy/60 max-w-md">
                                  &ldquo;{currentCard.contextSentence}&rdquo;
                                </p>
                              )}
                            </motion.div>
                          )}
                        </motion.div>
                      </AnimatePresence>

                      {/* Grading Buttons */}
                      {revealed && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex flex-wrap items-center justify-center gap-2.5 w-full"
                        >
                          <button
                            type="button"
                            onClick={handleStillLearning}
                            className="px-4 py-2.5 rounded-full bg-surface-gray hover:bg-surface-gray/80 border border-text-burgundy/12 text-xs font-semibold text-text-burgundy transition-colors cursor-pointer"
                          >
                            {spacedRepetition ? "Again (10m)" : "Still learning"}
                          </button>

                          {spacedRepetition && (
                            <button
                              type="button"
                              onClick={handleHardSrs}
                              className="px-4 py-2.5 rounded-full bg-surface-gray hover:bg-surface-gray/80 border border-text-burgundy/12 text-xs font-semibold text-text-burgundy transition-colors cursor-pointer"
                            >
                              Hard ({SRS_INTERVALS[currentCard.srsStep]?.shortLabel ?? "10m"})
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={handleIKnowThisWord}
                            className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-accent-lime text-xs font-semibold shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                          >
                            <Check size={14} />
                            <span>
                              I know this word
                              {spacedRepetition ? ` (${nextIntervalLabel})` : ""}
                            </span>
                          </button>
                        </motion.div>
                      )}
                    </>
                  )}
                </motion.div>
              )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
