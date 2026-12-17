import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react";
import { ActiveHighlight, GlossaryEntry, LoopRange, ReaderFont, ReadingPrefs, Story } from "../types";
import {
  FileUp,
  Save,
  Plus,
  Loader2,
  Pencil,
  Check,
  ChevronDown,
  FilePlus2,
  LocateFixed,
  Repeat,
  Play,
  BookOpen,
  GraduationCap,
  Volume2,
  Globe,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { importStoryFile, type ImportedDocument } from "../utils/fileImport";
import { draftAfterStoryChange } from "../utils/importDraft";
import { FOLLOW_ANCHOR, MANUAL_SCROLL_KEYS, followScrollTarget } from "../utils/followScroll";
import {
  DictionaryResult,
  cleanWordToken,
  extractSentenceBounds,
  extractWordAtOffset,
  lookupWordDefinition,
} from "../utils/dictionary";

const SUPPORTED_FORMATS = [
  { label: "EPUB", hint: "DRM-free e-books" },
  { label: "TXT", hint: "Plain text files" },
  { label: "MD", hint: "Markdown documents" },
  { label: "HTML", hint: "Saved web articles" },
] as const;

const STORY_LANGUAGES = [
  "English",
  "Swedish",
  "Spanish",
  "French",
  "German",
  "Italian",
  "Portuguese",
  "Japanese",
  "Korean",
  "Mandarin",
  "Dutch",
  "Norwegian",
  "Danish",
  "Polish",
  "Arabic",
] as const;

interface ContextMenuState {
  x: number;
  y: number;
  selectedText: string;
  word: string | null;
  sentence: { start: number; end: number; text: string };
  seekPos: number;
  hasCustomSelection: boolean;
  selectionRange: { start: number; end: number } | null;
}

interface LookupCardState {
  word: string;
  contextSentence?: string;
  loading: boolean;
  result: DictionaryResult | null;
  saved: boolean;
}

interface Props {
  story: Story | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  readingPrefs: ReadingPrefs;
  onChangePrefs: (patch: Partial<ReadingPrefs>) => void;
  highlight: ActiveHighlight | null;
  loopRange: LoopRange | null;
  onLoopRange: (range: LoopRange) => void;
  onClearLoop: () => void;
  glossaryCount: number;
  onOpenGlossary: () => void;
  onAddGlossaryEntry: (entry: Omit<GlossaryEntry, "id" | "addedAt" | "learned" | "srsStep">) => void;
  onSpeakWord: (word: string, pos?: number) => void;
  onSeekToPosition: (pos: number) => void;
  onSave: (story: Story) => void;
  onClear: () => void;
}

function generateStoryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const FONT_CLASS: Record<ReaderFont, string> = {
  serif: "font-serif",
  sans: "font-sans",
  mono: "font-mono",
};

interface PillRect {
  x: number;
  y: number;
  w: number;
  h: number;
  visible: boolean;
}

export function StoryEditor({
  story,
  textareaRef,
  readingPrefs,
  onChangePrefs,
  highlight,
  loopRange,
  onLoopRange,
  onClearLoop,
  glossaryCount,
  onOpenGlossary,
  onAddGlossaryEntry,
  onSpeakWord,
  onSeekToPosition,
  onSave,
  onClear,
}: Props) {
  const [title, setTitle] = useState(story?.title ?? "");
  const [author, setAuthor] = useState(story?.author ?? "");
  const [language, setLanguage] = useState(story?.language ?? "");
  const [content, setContent] = useState(story?.content ?? "");
  const [importedHeadingTitles, setImportedHeadingTitles] = useState<string[] | undefined>(story?.importedHeadingTitles);
  const pendingImportRef = useRef<ImportedDocument | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [wordPill, setWordPill] = useState<PillRect>({ x: 0, y: 0, w: 0, h: 0, visible: false });
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [lookupCard, setLookupCard] = useState<LookupCardState | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [tappedWord, setTappedWord] = useState<{ start: number; end: number; nonce: number } | null>(null);
  const tappedWordTimerRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const addMenuRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const readerContainerRef = useRef<HTMLDivElement | null>(null);
  const activeWordRef = useRef<HTMLSpanElement | null>(null);
  const activeSentenceRef = useRef<HTMLSpanElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 2600);
  };

  // Close custom context menu on outside click / Escape / scroll
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onDown = (e: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
    };
  }, [contextMenu]);

  // Only reset draft inputs when switching stories (never during playback auto-save)
  useEffect(() => {
    const draft = draftAfterStoryChange(story, pendingImportRef.current);
    setTitle(draft.title);
    setAuthor(draft.author);
    setLanguage(draft.language);
    setContent(draft.content);
    setImportedHeadingTitles(draft.headingTitles);
    pendingImportRef.current = null;
    setTappedWord(null);
    setImportError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story?.id]);

  useEffect(() => {
    return () => {
      if (tappedWordTimerRef.current !== null) {
        window.clearTimeout(tappedWordTimerRef.current);
      }
    };
  }, []);

  // Close "+ Add story" menu on outside click / Escape
  useEffect(() => {
    if (!addMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [addMenuOpen]);

  const trimmedAuthor = author.trim();
  const trimmedLanguage = language.trim();
  const isDirty = story
    ? title !== story.title ||
      trimmedAuthor !== (story.author ?? "") ||
      trimmedLanguage !== (story.language ?? "") ||
      content !== story.content
    : title.trim() !== "" || trimmedAuthor !== "" || trimmedLanguage !== "" || content.trim() !== "";

  // Warn before closing/reloading tab with unsaved edits
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const [showTypeControls, setShowTypeControls] = useState(false);
  const typeControlsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!showTypeControls) return;
    const onDown = (e: PointerEvent) => {
      if (!typeControlsRef.current?.contains(e.target as Node)) setShowTypeControls(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowTypeControls(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [showTypeControls]);
  const [editing, setEditing] = useState(false);
  useEffect(() => setEditing(false), [story?.id]);
  const highlightMode = readingPrefs.highlightMode;
  const isPronounceMode = readingPrefs.wordClickMode === "pronounce";
  const showLiveReader = Boolean(
    story &&
      !isDirty &&
      !editing &&
      ((highlightMode !== "off" && highlight) || isPronounceMode),
  );

  const hasWordSpan =
    showLiveReader &&
    highlightMode === "word" &&
    highlight !== null &&
    typeof highlight.wordStart === "number" &&
    typeof highlight.wordEnd === "number" &&
    highlight.wordEnd > highlight.wordStart &&
    highlight.wordStart >= highlight.chunkStart &&
    highlight.wordEnd <= highlight.chunkEnd;

  // Measure active word span to drive smooth GPU-accelerated floating highlight pill
  useLayoutEffect(() => {
    const container = readerContainerRef.current;
    const wordEl = activeWordRef.current;
    if (!hasWordSpan || !container || !wordEl) {
      setWordPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const wordRect = wordEl.getBoundingClientRect();
    const padX = 3;
    const padY = 1;
    setWordPill({
      x: wordRect.left - containerRect.left + container.scrollLeft - padX,
      y: wordRect.top - containerRect.top + container.scrollTop - padY,
      w: wordRect.width + padX * 2,
      h: wordRect.height + padY * 2,
      visible: wordRect.width > 0 && wordRect.height > 0,
    });
  }, [
    hasWordSpan,
    highlight?.wordStart,
    highlight?.wordEnd,
    readingPrefs.font,
    readingPrefs.fontSize,
  ]);

  // Follow mode: the reader keeps the spoken word in view, like a karaoke line.
  // Scrolling by hand pauses it, and "Back to reading position" turns it on again.
  const [followPaused, setFollowPaused] = useState(false);

  const scrollReaderTo = useCallback((top: number, smooth: boolean) => {
    const container = readerContainerRef.current;
    if (!container) return;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top, behavior: smooth && !reduceMotion ? "smooth" : "auto" });
  }, []);

  const activeTargetGeometry = useCallback(() => {
    const target = hasWordSpan ? activeWordRef.current : activeSentenceRef.current;
    const container = readerContainerRef.current;
    if (!target || !container) return null;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    // The floating player covers the bottom of the reader on small screens; follow within what is visible.
    const player = document.querySelector('aside[aria-label="Audio narration player"] .sagia-floating-dock');
    const playerTop = player ? player.getBoundingClientRect().top : Infinity;
    const visibleBottom = Math.min(cRect.bottom, playerTop - 8, window.innerHeight);
    const viewHeight = Math.max(120, Math.min(container.clientHeight, visibleBottom - Math.max(cRect.top, 0)));
    return {
      viewHeight,
      scrollTop: container.scrollTop,
      scrollHeight: container.scrollHeight,
      targetTop: tRect.top - cRect.top + container.scrollTop,
      // A sentence can span many lines; follow its first line.
      targetHeight: Math.min(tRect.height, readingPrefs.fontSize * 2),
    };
  }, [hasWordSpan, readingPrefs.fontSize]);

  // While the timeline scrubber is dragged, jump straight to the line under the thumb.
  useEffect(() => {
    if (!showLiveReader || !highlight?.isScrubbing) return;
    const g = activeTargetGeometry();
    if (!g) return;
    scrollReaderTo(Math.max(0, g.targetTop - g.viewHeight * FOLLOW_ANCHOR), false);
  }, [showLiveReader, highlight?.isScrubbing, highlight?.chunkStart, highlight?.wordStart, hasWordSpan, activeTargetGeometry, scrollReaderTo]);

  // During playback, glide along with the word whenever it leaves the calm middle band.
  useEffect(() => {
    if (!showLiveReader || !highlight || highlight.isScrubbing || followPaused) return;
    const g = activeTargetGeometry();
    if (!g) return;
    const next = followScrollTarget(g);
    if (next !== null) scrollReaderTo(next, true);
  }, [showLiveReader, highlight, followPaused, activeTargetGeometry, scrollReaderTo]);

  // Leaving the live reader resets follow mode for the next time it opens.
  useEffect(() => {
    if (!showLiveReader) setFollowPaused(false);
  }, [showLiveReader]);

  const pauseFollow = () => {
    if (highlight && !followPaused) setFollowPaused(true);
  };

  // The return button only helps when the spoken word is out of sight. When the reader settles with the
  // word back in the calm band, following simply resumes.
  const [activeInView, setActiveInView] = useState(true);
  const settleTimerRef = useRef<number | null>(null);
  const measureActiveInView = useCallback(() => {
    const g = activeTargetGeometry();
    if (!g) return null;
    const top = g.targetTop - g.scrollTop;
    setActiveInView(top >= 0 && top + g.targetHeight <= g.viewHeight);
    return { top, g };
  }, [activeTargetGeometry]);

  useLayoutEffect(() => {
    if (followPaused) measureActiveInView();
    else setActiveInView(true);
  }, [followPaused, highlight?.wordStart, highlight?.chunkStart, measureActiveInView]);

  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    },
    [],
  );

  const handleReaderScroll = () => {
    if (!followPaused) return;
    measureActiveInView();
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null;
      const m = measureActiveInView();
      if (m && followScrollTarget(m.g) === null) setFollowPaused(false);
    }, 700);
  };

  const handleReaderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (MANUAL_SCROLL_KEYS.has(e.key)) pauseFollow();
  };

  const handleReaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // A press on the reader itself, not on the text, is a press on its scrollbar.
    if (e.target === e.currentTarget) pauseFollow();
  };

  // Scroll back to the spoken word and keep following it.
  const handleScrollToActive = () => {
    setFollowPaused(false);
    const g = activeTargetGeometry();
    if (!g) return;
    scrollReaderTo(Math.max(0, g.targetTop - g.viewHeight * FOLLOW_ANCHOR), true);
  };

  const handleSave = () => {
    if (!title.trim() || !content.trim()) return;
    const clampedBookmarks = (story?.bookmarks ?? []).filter((b) => b.pos <= content.length);
    const clampedPos = Math.min(story?.lastReadPosition ?? 0, content.length);

    onSave({
      id: story?.id ?? generateStoryId(),
      title: title.trim(),
      author: trimmedAuthor || undefined,
      language: trimmedLanguage || undefined,
      content,
      importedHeadingTitles,
      bookmarks: clampedBookmarks,
      lastReadPosition: clampedPos,
      lastPlayedAt: story?.lastPlayedAt,
      createdAt: story?.createdAt ?? Date.now(),
      lexicon: story?.lexicon,
      glossary: story?.glossary,
      updatedAt: Date.now(),
    });
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2400);
  };

  // Support Cmd/Ctrl + S to save unsaved edits quickly
  useEffect(() => {
    if (!isDirty) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (title.trim() && content.trim()) {
          handleSave();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const processImportedFile = async (file: File) => {
    setImporting(true);
    setImportError(null);
    setAddMenuOpen(false);
    try {
      const imported = await importStoryFile(file);
      if (story) {
        pendingImportRef.current = imported;
        onClear();
      } else {
        setTitle(imported.title || "");
        setAuthor(imported.author ?? "");
        setLanguage("");
        setContent(imported.content);
        setImportedHeadingTitles(imported.headingTitles);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Could not import this file.");
    } finally {
      setImporting(false);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await processImportedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processImportedFile(file);
  };

  // Click anywhere in the Follow-Along Reader to either jump narration or pronounce that single word
  const handleReaderClick = () => {
    if (contextMenu) return;
    const sel = window.getSelection();
    if (!sel || !sel.isCollapsed || !readerContainerRef.current) return;
    const anchorNode = sel.anchorNode;
    if (!anchorNode || !readerContainerRef.current.contains(anchorNode)) return;

    const range = document.createRange();
    range.setStart(readerContainerRef.current, 0);
    range.setEnd(anchorNode, sel.anchorOffset);
    const offset = range.toString().length;
    if (offset >= 0 && offset < content.length) {
      if (readingPrefs.wordClickMode === "pronounce") {
        const hit = extractWordAtOffset(content, offset);
        if (hit?.word) {
          setTappedWord({ start: hit.start, end: hit.end, nonce: Date.now() });
          if (tappedWordTimerRef.current !== null) {
            window.clearTimeout(tappedWordTimerRef.current);
          }
          tappedWordTimerRef.current = window.setTimeout(() => {
            setTappedWord(null);
            tappedWordTimerRef.current = null;
          }, 2200);
          onSpeakWord(hit.word, hit.start);
        }
        return;
      }
      let snapped = offset;
      while (snapped > 0 && /[\p{L}\p{N}’'-]/u.test(content[snapped - 1])) snapped -= 1;
      setFollowPaused(false);
      onSeekToPosition(snapped);
    }
  };

  // Resolve right-click offset in Follow-Along Reader
  const getReaderOffsetFromPoint = (clientX: number, clientY: number): number | null => {
    const container = readerContainerRef.current;
    if (!container) return null;
    const doc = document as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    let node: Node | null = null;
    let nodeOffset = 0;
    if (typeof doc.caretPositionFromPoint === "function") {
      const pos = doc.caretPositionFromPoint(clientX, clientY);
      if (pos) {
        node = pos.offsetNode;
        nodeOffset = pos.offset;
      }
    } else if (typeof doc.caretRangeFromPoint === "function") {
      const r = doc.caretRangeFromPoint(clientX, clientY);
      if (r) {
        node = r.startContainer;
        nodeOffset = r.startOffset;
      }
    }
    if (!node || !container.contains(node)) return null;
    const range = document.createRange();
    range.setStart(container, 0);
    range.setEnd(node, nodeOffset);
    return range.toString().length;
  };

  const openContextMenuAt = (
    e: React.MouseEvent,
    mode: "reader" | "textarea",
  ) => {
    // Allow Shift + right-click to open the native browser context menu
    if (e.shiftKey || !content.trim() || !story) return;
    e.preventDefault();

    let selStart = 0;
    let selEnd = 0;
    let selectedText = "";

    if (mode === "textarea" && textareaRef.current) {
      selStart = textareaRef.current.selectionStart ?? 0;
      selEnd = textareaRef.current.selectionEnd ?? selStart;
      selectedText = content.slice(selStart, selEnd).trim();
    } else if (mode === "reader" && readerContainerRef.current) {
      const sel = window.getSelection();
      if (
        sel &&
        !sel.isCollapsed &&
        sel.rangeCount > 0 &&
        readerContainerRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)
      ) {
        const r = sel.getRangeAt(0);
        const pre = document.createRange();
        pre.setStart(readerContainerRef.current, 0);
        pre.setEnd(r.startContainer, r.startOffset);
        selStart = pre.toString().length;
        selectedText = r.toString().trim();
        selEnd = Math.min(content.length, selStart + r.toString().length);
      } else {
        const offset = getReaderOffsetFromPoint(e.clientX, e.clientY);
        if (offset !== null) {
          selStart = offset;
          selEnd = offset;
        }
      }
    }

    const hasCustomSelection = selectedText.length > 0 && selEnd > selStart;
    const isSingleWord = hasCustomSelection && !/\s/.test(selectedText);
    const wordHit = isSingleWord
      ? cleanWordToken(selectedText)
      : !hasCustomSelection
        ? (extractWordAtOffset(content, selStart)?.word ?? null)
        : cleanWordToken(selectedText.split(/\s+/)[0] ?? "");

    const sentence = extractSentenceBounds(content, selStart);

    // Keep menu safely inside viewport bounds
    const menuW = 248;
    const menuH = 220;
    const x = Math.min(e.clientX, window.innerWidth - menuW - 12);
    const y = Math.min(e.clientY, window.innerHeight - menuH - 12);

    setContextMenu({
      x: Math.max(12, x),
      y: Math.max(12, y),
      selectedText,
      word: wordHit || null,
      sentence,
      seekPos: selStart,
      hasCustomSelection,
      selectionRange: hasCustomSelection ? { start: selStart, end: selEnd } : null,
    });
  };

  const handleLookupWord = async (word: string, contextSentence?: string) => {
    setContextMenu(null);
    const cleaned = cleanWordToken(word);
    if (!cleaned) return;
    const alreadySaved = Boolean(
      story?.glossary?.some((g) => g.word.toLowerCase() === cleaned.toLowerCase()),
    );
    setLookupCard({
      word: cleaned,
      contextSentence,
      loading: true,
      result: null,
      saved: alreadySaved,
    });
    const res = await lookupWordDefinition(cleaned, story?.language);
    setLookupCard((prev) =>
      prev && prev.word === cleaned ? { ...prev, loading: false, result: res } : prev,
    );
  };

  const handleQuickSaveGlossary = async (word: string, contextSentence?: string) => {
    setContextMenu(null);
    const cleaned = cleanWordToken(word);
    if (!cleaned) return;
    showToast(`Saved “${cleaned}” to glossary…`);
    const res = await lookupWordDefinition(cleaned, story?.language);
    onAddGlossaryEntry({
      word: res?.word || cleaned,
      definition: res?.definition || "Saved for review — add your own note in Glossary.",
      phonetic: res?.phonetic,
      partOfSpeech: res?.partOfSpeech,
      contextSentence,
    });
    showToast(`Added “${cleaned}” to glossary`);
  };

  const renderSegmentWithTappedWord = (segStart: number, segEnd: number): React.ReactNode => {
    if (segEnd <= segStart) return null;
    if (!tappedWord || tappedWord.end <= segStart || tappedWord.start >= segEnd) {
      return content.slice(segStart, segEnd);
    }
    const tStart = Math.max(segStart, tappedWord.start);
    const tEnd = Math.min(segEnd, tappedWord.end);
    return (
      <>
        {content.slice(segStart, tStart)}
        <span key={`tapped-${tappedWord.nonce}-${tStart}`} className="sagia-tapped-word">
          {content.slice(tStart, tEnd)}
        </span>
        {content.slice(tEnd, segEnd)}
      </>
    );
  };

  const renderHighlightedContent = () => {
    if (!highlight || highlightMode === "off") {
      return renderSegmentWithTappedWord(0, content.length);
    }
    const cStart = Math.max(0, Math.min(content.length, highlight.chunkStart));
    const cEnd = Math.max(cStart, Math.min(content.length, highlight.chunkEnd));

    const beforeChunk = renderSegmentWithTappedWord(0, cStart);
    const afterChunk = renderSegmentWithTappedWord(cEnd, content.length);

    if (hasWordSpan) {
      const wStart = highlight.wordStart!;
      const wEnd = highlight.wordEnd!;
      return (
        <>
          {beforeChunk}
          <span ref={activeSentenceRef} className="sagia-sentence-subtle">
            {renderSegmentWithTappedWord(cStart, wStart)}
            <span
              ref={activeWordRef}
              className={`relative z-10 text-text-burgundy font-semibold transition-colors duration-150 ${
                tappedWord && tappedWord.start < wEnd && tappedWord.end > wStart
                  ? "sagia-tapped-word"
                  : ""
              }`}
            >
              {content.slice(wStart, wEnd)}
            </span>
            {renderSegmentWithTappedWord(wEnd, cEnd)}
          </span>
          {afterChunk}
        </>
      );
    }

    return (
      <>
        {beforeChunk}
        <span
          key={`${cStart}-${cEnd}`}
          ref={activeSentenceRef}
          className="sagia-sentence-active"
        >
          {renderSegmentWithTappedWord(cStart, cEnd)}
        </span>
        {afterChunk}
      </>
    );
  };

  const wordCount = useMemo(() => content.trim() ? content.trim().split(/\s+/).length : 0, [content]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
      className={`bg-surface-gray rounded-[26px] sm:rounded-[32px] p-4 sm:p-7 relative overflow-hidden flex flex-col gap-3.5 sm:gap-4 transition-all ${
        isDragging ? "ring-2 ring-accent-lime/55" : ""
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute top-0 right-0 w-64 h-64 bg-primary-container/50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"
      />

      {isDragging && (
        <div className="absolute inset-0 z-30 bg-bg-beige/90 backdrop-blur-xs flex flex-col items-center justify-center gap-2 border-2 border-dashed border-accent-lavender rounded-3xl pointer-events-none animate-fadeIn">
          <FileUp size={32} className="text-accent-lavender" />
          <p className="font-serif text-lg font-medium text-text-burgundy">
            Drop file to import
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            {SUPPORTED_FORMATS.map((fmt) => (
              <span
                key={fmt.label}
                className="px-2 py-0.5 rounded-md bg-white/90 border border-text-burgundy/10 font-mono text-[10px] font-semibold tracking-wide text-text-burgundy/75"
              >
                {fmt.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Hidden file input shared by unified "+ Add story" menu */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".txt,.md,.markdown,.html,.htm,.epub,.pdf,text/plain,text/markdown,text/html,application/epub+zip"
        aria-label="Import TXT, Markdown, HTML, or EPUB file"
        className="hidden"
        onChange={(e) => void handleFileInputChange(e)}
      />

      {/* Title, Author & Unified Add Story Menu */}
      <div className="flex flex-col sm:flex-row items-start justify-between gap-3 relative z-20">
        <div className="w-full sm:w-auto flex-1 min-w-0 flex flex-col gap-1">
          <div className="relative grid min-w-0 text-2xl sm:text-3xl font-serif font-medium">
          <span aria-hidden="true" className="invisible whitespace-pre-wrap break-words [grid-area:1/1]">{title || "Story title..."}{" "}</span>
          <textarea
            rows={1}
            aria-label="Story title"
            placeholder="Story title..."
            value={title}
            onChange={(e) => setTitle(e.target.value.replace(/[\r\n]+/g, " "))}
            className="resize-none overflow-hidden bg-transparent border-none outline-none placeholder:text-text-burgundy/35 text-text-burgundy w-full h-full [grid-area:1/1]"
          />
          </div>
          <input
            type="text"
            aria-label="Author name"
            placeholder="Author (optional)..."
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="text-sm bg-transparent border-none outline-none placeholder:text-text-burgundy/35 text-text-burgundy/70 w-full"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start">
          {editing && story && (
            <button
              type="button"
              onClick={() => {
                if (isDirty) handleSave();
                setEditing(false);
              }}
              disabled={isDirty && (!title.trim() || !content.trim())}
              title="Finish editing and return to reading"
              className="flex items-center gap-1.5 min-h-11 sm:min-h-0 px-4 sm:px-3.5 py-2 rounded-full bg-text-burgundy text-bg-beige text-sm sm:text-xs font-semibold cursor-pointer disabled:opacity-45"
            >
              <Check size={14} aria-hidden="true" />
              <span>Done</span>
            </button>
          )}
          {/* Compact contextual Save pill — only appears when there are unsaved changes or right after saving */}
          <AnimatePresence mode="wait">
            {isDirty ? (
              <motion.button
                key="save-action"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                type="button"
                onClick={handleSave}
                disabled={!title.trim() || !content.trim()}
                title="Save edits to your library (⌘S / Ctrl+S)"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-accent-coral hover:bg-[var(--sagia-coral-hover)] text-[var(--sagia-on-coral)] text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-xs"
              >
                <Save size={13} aria-hidden="true" />
                <span>Save</span>
              </motion.button>
            ) : justSaved ? (
              <motion.span
                key="saved-flash"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.18 }}
                role="status"
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-primary-container text-on-primary-container text-[11px] font-medium"
              >
                <Check size={12} aria-hidden="true" />
                <span>Saved</span>
              </motion.span>
            ) : null}
          </AnimatePresence>

          <div ref={addMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setAddMenuOpen((prev) => !prev)}
              disabled={importing}
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              title="Start a blank story or import a book/file (.epub, .txt, .md, .html)"
              aria-label="Add story"
              className="flex items-center justify-center gap-1.5 min-h-11 px-3 sm:min-h-0 sm:px-3.5 sm:py-2 rounded-full bg-primary-container hover:brightness-[0.97] dark:hover:brightness-110 text-sm sm:text-xs font-semibold text-on-primary-container transition-all cursor-pointer disabled:opacity-60"
            >
              {importing ? (
                <Loader2 size={14} className="animate-spin text-accent-lime" />
              ) : (
                <Plus size={20} className="sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              )}
              <span>{importing ? "Importing…" : "Add story"}</span>
              <ChevronDown
                size={13}
                className={`hidden sm:inline opacity-65 transition-transform ${addMenuOpen ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>

          <AnimatePresence>
          {addMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              role="menu"
              aria-label="Add story options"
              className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[min(15rem,calc(100vw-3rem))] bg-white rounded-2xl shadow-xl border border-text-burgundy/10 p-1.5 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  setImportError(null);
                  onClear();
                  setTitle("");
                  setAuthor("");
                  setContent("");
                  setImportedHeadingTitles(undefined);
                  setTimeout(() => textareaRef.current?.focus(), 20);
                }}
                className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-xl hover:bg-surface-gray transition-colors cursor-pointer"
              >
                <FilePlus2 size={16} className="text-accent-lavender mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-text-burgundy">
                    Write or paste text
                  </div>
                  <div className="text-[10px] text-text-burgundy/55">
                    Open a blank story canvas
                  </div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAddMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="w-full text-left flex items-start gap-2.5 px-3 py-2.5 rounded-xl hover:bg-surface-gray transition-colors cursor-pointer"
              >
                <FileUp size={16} className="text-accent-lavender mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-text-burgundy">
                    Import a file
                  </div>
                  <div className="text-[10px] text-text-burgundy/55">
                    Choose from device or drag &amp; drop
                  </div>
                </div>
              </button>

              <div className="mt-1 pt-2 px-3 pb-1.5 border-t border-text-burgundy/8 flex items-center justify-between gap-2">
                <span className="text-[9px] uppercase tracking-wider font-semibold text-text-burgundy/45">
                  Formats
                </span>
                <div className="flex items-center gap-1">
                  {SUPPORTED_FORMATS.map((fmt) => (
                    <span
                      key={fmt.label}
                      title={fmt.hint}
                      className="px-1.5 py-0.5 rounded bg-surface-gray text-[9px] font-mono font-semibold text-text-burgundy/65"
                    >
                      {fmt.label}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
          </AnimatePresence>
          </div>
        </div>
      </div>

      {importError && (
        <div
          role="alert"
          className="relative z-10 text-xs text-red-600 bg-red-50 border border-red-200/60 rounded-xl px-3.5 py-2"
        >
          {importError}
        </div>
      )}

      {/* Compact Reading Typography Bar */}
      <div className={`relative ${showTypeControls ? "z-30" : "z-10"} flex flex-wrap items-center justify-between gap-2 border-y border-text-burgundy/8 py-2.5 sm:py-2 text-sm sm:text-xs`}>
        <div ref={typeControlsRef} className="relative flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTypeControls((v) => !v)}
            aria-expanded={showTypeControls}
            aria-label="Text style and size"
            className={`sm:hidden min-h-11 px-3.5 rounded-lg border border-text-burgundy/8 text-sm font-semibold cursor-pointer ${
              showTypeControls ? "bg-primary-container text-on-primary-container" : "bg-bg-beige/80 text-text-burgundy"
            }`}
          >
            Aa
          </button>
          <div
            role={showTypeControls ? "dialog" : undefined}
            aria-label="Text style and size"
            className={`${showTypeControls ? "flex" : "hidden"} absolute left-0 top-full mt-2 z-40 w-max max-w-[calc(100vw-3rem)] flex-col items-start gap-3 p-3 rounded-2xl bg-card-bg shadow-xl border border-text-burgundy/10 sm:static sm:flex sm:flex-row sm:items-center sm:gap-2 sm:p-0 sm:mt-0 sm:w-auto sm:max-w-none sm:rounded-none sm:bg-transparent sm:shadow-none sm:border-0`}
          >
          <div
            className="flex items-center gap-0.5 bg-bg-beige/80 p-0.5 rounded-lg border border-text-burgundy/8"
            role="group"
            aria-label="Reading font style"
          >
            {(
              [
                { id: "serif", label: "Serif" },
                { id: "sans", label: "Sans" },
                { id: "mono", label: "Mono" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangePrefs({ font: opt.id })}
                aria-pressed={readingPrefs.font === opt.id}
                title={`Use ${opt.label} font for reading`}
                className={`min-h-11 sm:min-h-0 px-3.5 sm:px-2 sm:py-0.5 rounded-md text-sm sm:text-[11px] font-medium transition-colors cursor-pointer ${
                  readingPrefs.font === opt.id
                    ? "bg-white text-text-burgundy shadow-xs"
                    : "text-text-burgundy/60 hover:text-text-burgundy"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className="flex items-center gap-1 bg-bg-beige/80 px-1.5 py-0.5 rounded-lg border border-text-burgundy/8"
            role="group"
            aria-label="Text size"
          >
            <button
              type="button"
              onClick={() =>
                onChangePrefs({ fontSize: Math.max(14, readingPrefs.fontSize - 1) })
              }
              disabled={readingPrefs.fontSize <= 14}
              aria-label="Decrease text size"
              title="Decrease text size"
              className="min-h-11 sm:min-h-0 min-w-11 sm:min-w-0 px-1.5 sm:py-0.5 text-sm sm:text-[11px] font-semibold text-text-burgundy/75 hover:text-text-burgundy disabled:opacity-30 cursor-pointer"
            >
              A−
            </button>
            <span className="font-mono text-xs sm:text-[10px] text-text-burgundy/60 w-9 sm:w-7 text-center">
              {readingPrefs.fontSize}px
            </span>
            <button
              type="button"
              onClick={() =>
                onChangePrefs({ fontSize: Math.min(26, readingPrefs.fontSize + 1) })
              }
              disabled={readingPrefs.fontSize >= 26}
              aria-label="Increase text size"
              title="Increase text size"
              className="min-h-11 sm:min-h-0 min-w-11 sm:min-w-0 px-1.5 sm:py-0.5 text-sm sm:text-[11px] font-semibold text-text-burgundy/75 hover:text-text-burgundy disabled:opacity-30 cursor-pointer"
            >
              A+
            </button>
          </div>
          </div>
          <label
            className="min-h-11 sm:min-h-0 inline-flex items-center gap-1.5 sm:gap-1 bg-bg-beige/80 hover:bg-white px-3 sm:px-2 sm:py-0.5 rounded-lg border border-text-burgundy/8 text-sm sm:text-[11px] font-medium text-text-burgundy/75 transition-colors cursor-pointer"
            title="Tag this story's language for bookshelf filtering"
          >
            <Globe size={14} className="text-accent-lime shrink-0 sm:w-[11px] sm:h-[11px]" aria-hidden="true" />
            <select
              aria-label="Story language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent outline-none text-sm sm:text-[11px] font-medium text-text-burgundy cursor-pointer"
            >
              <option value="">Language</option>
              {STORY_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm sm:text-[11px] text-text-burgundy/55">
          {readingPrefs.wordClickMode === "pronounce" && showLiveReader && (
            <button
              type="button"
              onClick={() => onChangePrefs({ wordClickMode: "jump" })}
              title="Tap-to-hear mode is on: clicking any word pronounces it. Click to switch back to jump."
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-[10px] font-semibold cursor-pointer"
            >
              <Volume2 size={10} aria-hidden="true" />
              <span>Tap: Hear word</span>
            </button>
          )}
          {loopRange && (
            <button
              type="button"
              onClick={onClearLoop}
              title="Stop looping selected sentence"
              className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-lime text-[10px] font-semibold cursor-pointer shadow-xs"
            >
              <Repeat size={10} aria-hidden="true" />
              <span>Looping</span>
              <X size={10} aria-hidden="true" />
            </button>
          )}
          {story && (
            <button
              type="button"
              onClick={onOpenGlossary}
              aria-label="Glossary"
              title="Open this book's saved words & flashcard quiz (right-click any word to add)"
              className="flex items-center justify-center gap-1.5 sm:gap-1 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2 sm:py-0.5 rounded-full bg-white text-text-burgundy/85 hover:text-text-burgundy font-medium border border-text-burgundy/10 hover:bg-bg-beige cursor-pointer"
            >
              <GraduationCap size={18} className="text-accent-lime sm:w-3 sm:h-3" aria-hidden="true" />
              <span className="hidden sm:inline">Glossary</span>
              {glossaryCount > 0 && (
                <span className="font-mono text-[10px] text-accent-lime font-semibold tabular-nums">
                  {glossaryCount}
                </span>
              )}
            </button>
          )}
          {showLiveReader && (
            <>
              {highlight && highlightMode !== "off" && (
                <button
                  type="button"
                  onClick={handleScrollToActive}
                  title="Scroll back to the currently spoken line"
                  className="hidden sm:flex items-center gap-1.5 sm:gap-1 min-h-11 sm:min-h-0 px-3.5 sm:px-2 sm:py-0.5 rounded-full bg-white text-text-burgundy/80 hover:text-text-burgundy font-medium border border-text-burgundy/10 hover:bg-bg-beige cursor-pointer"
                >
                  <LocateFixed size={11} aria-hidden="true" />
                  <span>Locate</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setTappedWord(null);
                  if (isPronounceMode) onChangePrefs({ wordClickMode: "jump" });
                  setEditing(true);
                }}
                title="Switch back to editable text"
                aria-label="Edit"
                className="flex items-center justify-center gap-1.5 sm:gap-1 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2 sm:py-0.5 rounded-full bg-white text-text-burgundy font-medium border border-text-burgundy/10 hover:bg-bg-beige cursor-pointer"
              >
                <Pencil size={18} className="sm:w-[11px] sm:h-[11px]" aria-hidden="true" />
                <span className="hidden sm:inline">Edit</span>
              </button>
            </>
          )}
          <span className="hidden sm:inline font-sans tabular-nums" title="Approximate word count">
            {wordCount.toLocaleString()} {wordCount === 1 ? "word" : "words"}
          </span>
        </div>
      </div>

      {/* Editor or Live Smooth-Animated Follow-Along Reader */}
      {showLiveReader ? (
        <div className="relative">
        <div
          ref={readerContainerRef}
          onClick={handleReaderClick}
          onContextMenu={(e) => openContextMenuAt(e, "reader")}
          onWheel={pauseFollow}
          onTouchMove={pauseFollow}
          onScroll={handleReaderScroll}
          onKeyDown={handleReaderKeyDown}
          onPointerDown={handleReaderPointerDown}
          tabIndex={0}
          className={`relative w-full h-[calc(100dvh-19rem)] sm:h-[52vh] min-h-[22rem] max-h-[640px] overflow-y-auto whitespace-pre-wrap rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-text-burgundy/40 leading-relaxed text-text-burgundy z-10 pr-2 cursor-pointer select-text ${FONT_CLASS[readingPrefs.font]}`}
          style={{ fontSize: `${readingPrefs.fontSize}px` }}
          aria-live="off"
          aria-label="Follow-along story reader — click to jump, right-click to loop sentence or look up words"
        >
          {/* GPU-accelerated gliding word highlight pill */}
          <span
            aria-hidden="true"
            className="sagia-word-pill"
            style={{
              transform: `translate3d(${wordPill.x}px, ${wordPill.y}px, 0)`,
              width: `${wordPill.w}px`,
              height: `${wordPill.h}px`,
              opacity: wordPill.visible ? 1 : 0,
            }}
          />
          <span className="relative z-10">{renderHighlightedContent()}</span>
        </div>
        {followPaused && !activeInView && highlight && highlightMode !== "off" && (
          <button
            type="button"
            onClick={handleScrollToActive}
            aria-label="Back to reading position"
            className="sagia-follow-return absolute top-2 right-3 z-20 whitespace-nowrap flex items-center gap-1.5 min-h-10 sm:min-h-9 px-3 rounded-full bg-text-burgundy/90 text-bg-beige text-xs font-semibold shadow-md backdrop-blur-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-burgundy"
          >
            <LocateFixed size={14} aria-hidden="true" />
            <span>Back to reading</span>
          </button>
        )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          aria-label="Story content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onContextMenu={(e) => openContextMenuAt(e, "textarea")}
          placeholder="Paste or type your story here — or drop a book file anywhere on this card..."
          className={`w-full h-[calc(100dvh-19rem)] sm:h-[52vh] min-h-[22rem] max-h-[640px] bg-transparent border-none outline-none resize-none leading-relaxed placeholder:text-text-burgundy/35 text-text-burgundy relative z-10 ${FONT_CLASS[readingPrefs.font]}`}
          style={{ fontSize: `${readingPrefs.fontSize}px` }}
        />
      )}

      {/* Subtle toast feedback (e.g. saved to glossary) */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            role="status"
            className="absolute bottom-16 right-6 z-30 bg-text-burgundy text-bg-beige text-xs font-medium px-3.5 py-2 rounded-full shadow-lg"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Dictionary Lookup Card */}
      <AnimatePresence>
        {lookupCard && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-label={`Definition of ${lookupCard.word}`}
            className="fixed bottom-24 right-4 sm:right-6 z-50 w-80 max-w-[calc(100vw-2rem)] bg-white rounded-3xl shadow-2xl border border-text-burgundy/12 p-4 flex flex-col gap-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-serif text-lg font-semibold text-text-burgundy truncate">
                    {lookupCard.result?.word ?? lookupCard.word}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSpeakWord(lookupCard.word)}
                    aria-label={`Pronounce ${lookupCard.word}`}
                    className="p-1 rounded-full text-text-burgundy/55 hover:text-accent-lime hover:bg-surface-gray cursor-pointer"
                  >
                    <Volume2 size={14} />
                  </button>
                </div>
                {lookupCard.result?.phonetic && (
                  <span className="font-mono text-[11px] text-text-burgundy/50">
                    {lookupCard.result.phonetic}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLookupCard(null)}
                aria-label="Close definition"
                className="p-1 rounded-full text-text-burgundy/45 hover:text-text-burgundy hover:bg-surface-gray cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            {lookupCard.loading ? (
              <div className="py-5 flex items-center justify-center gap-2 text-xs text-text-burgundy/55">
                <Loader2 size={14} className="animate-spin text-accent-lime" />
                <span>Looking up definition…</span>
              </div>
            ) : lookupCard.result ? (
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto pr-1 text-xs">
                {lookupCard.result.allMeanings.slice(0, 3).map((m, i) => (
                  <div key={i} className="flex flex-col gap-0.5">
                    {m.partOfSpeech && (
                      <span className="text-[10px] italic font-medium text-accent-lavender">
                        {m.partOfSpeech}
                      </span>
                    )}
                    <p className="text-text-burgundy/90 leading-relaxed">{m.definition}</p>
                    {m.example && (
                      <p className="text-[11px] italic text-text-burgundy/50">
                        &ldquo;{m.example}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
                <p className="text-[10px] text-text-burgundy/60 leading-snug">
                  Definitions come from dictionaryapi.dev or Wiktionary. Sagia sends only the word you tapped.
                </p>
              </div>
            ) : (
              <p className="text-xs text-text-burgundy/60 py-2">
                No dictionary entry found for &ldquo;{lookupCard.word}&rdquo;. You can still
                save it to this book&apos;s glossary with your own definition.
              </p>
            )}

            <div className="pt-2 border-t border-text-burgundy/8 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setLookupCard(null);
                  onOpenGlossary();
                }}
                className="text-[11px] text-text-burgundy/60 hover:text-text-burgundy underline cursor-pointer"
              >
                Open glossary
              </button>
              <button
                type="button"
                disabled={lookupCard.saved}
                onClick={() => {
                  onAddGlossaryEntry({
                    word: lookupCard.result?.word || lookupCard.word,
                    definition:
                      lookupCard.result?.definition ||
                      "Saved for review — edit definition in Glossary.",
                    phonetic: lookupCard.result?.phonetic,
                    partOfSpeech: lookupCard.result?.partOfSpeech,
                    contextSentence: lookupCard.contextSentence,
                  });
                  setLookupCard((prev) => (prev ? { ...prev, saved: true } : null));
                  showToast(`Added “${lookupCard.word}” to glossary`);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  lookupCard.saved
                    ? "bg-surface-gray text-accent-lime cursor-default"
                    : "bg-accent-lime shadow-xs hover:opacity-95"
                }`}
              >
                {lookupCard.saved ? <Check size={12} /> : <GraduationCap size={12} />}
                <span>{lookupCard.saved ? "Saved" : "Save to glossary"}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Right-Click Context Menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            ref={contextMenuRef}
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            role="menu"
            aria-label="Reader text actions"
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed z-50 w-62 bg-white rounded-2xl shadow-2xl border border-text-burgundy/12 p-1.5 flex flex-col gap-0.5"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target =
                  contextMenu.hasCustomSelection && contextMenu.selectionRange
                    ? {
                        start: contextMenu.selectionRange.start,
                        end: contextMenu.selectionRange.end,
                        text: contextMenu.selectedText,
                      }
                    : contextMenu.sentence;
                setContextMenu(null);
                if (target.text.trim()) {
                  onLoopRange(target);
                }
              }}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
            >
              <Repeat size={14} className="text-accent-lime shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="truncate">
                  {contextMenu.hasCustomSelection ? "Loop selection" : "Loop this sentence"}
                </div>
                <div className="text-[10px] text-text-burgundy/45 truncate font-normal">
                  &ldquo;
                  {(contextMenu.hasCustomSelection
                    ? contextMenu.selectedText
                    : contextMenu.sentence.text
                  ).slice(0, 42)}
                  …&rdquo;
                </div>
              </div>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const pos = contextMenu.seekPos;
                setContextMenu(null);
                onClearLoop();
                onSeekToPosition(pos);
              }}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
            >
              <Play size={14} className="text-accent-lavender shrink-0" />
              <span>Read from here</span>
            </button>

            {contextMenu.word && (
              <>
                <div className="my-0.5 border-t border-text-burgundy/8" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    void handleLookupWord(contextMenu.word!, contextMenu.sentence.text)
                  }
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
                >
                  <BookOpen size={14} className="text-accent-lime shrink-0" />
                  <span className="truncate">Look up &ldquo;{contextMenu.word}&rdquo;</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() =>
                    void handleQuickSaveGlossary(contextMenu.word!, contextMenu.sentence.text)
                  }
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
                >
                  <GraduationCap size={14} className="text-accent-lavender shrink-0" />
                  <span className="truncate">Save &ldquo;{contextMenu.word}&rdquo; to glossary</span>
                </button>
              </>
            )}

            <div className="mt-0.5 pt-1.5 px-3 pb-1 border-t border-text-burgundy/8 text-[9px] text-text-burgundy/40">
              Shift + right-click for browser menu
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtle whisper hint at the bottom — no bulky always-on Save button */}
      <div className="flex items-center justify-between gap-2 relative z-10 text-[11px] text-text-burgundy/45">
        <span>
          {isDirty
            ? "Unsaved changes — press Save above or ⌘S / Ctrl+S."
            : story
              ? (
                  <>
                    <span className="pointer-coarse:hidden">Right-click any word to loop, look up, or save to glossary.</span>
                    <span className="hidden pointer-coarse:inline">Tap any word to continue reading from there.</span>
                  </>
                )
              : "Add a title and text, then save to your library."}
        </span>
      </div>
    </div>
  );
}
