import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { ActiveHighlight, HighlightMode, LoopRange, Story, WordClickMode } from "../types";
import {
  Play,
  Pause,
  Loader2,
  BookmarkPlus,
  X,
  RefreshCw,
  ChevronUp,
  SlidersHorizontal,
  Headphones,
  Repeat,
  Cloud,
} from "lucide-react";

function Replay10Icon({ className = "w-[22px] h-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M13.6 6.5A8.5 8.5 0 1 1 5.5 15"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
      />
      <path
        d="M14.4 3.6L11.2 6.5L14.4 9.4"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="14"
        y="18.2"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.7"
        fontWeight="700"
        fontFamily="Outfit, ui-sans-serif, system-ui, sans-serif"
        letterSpacing="-0.03em"
      >
        10
      </text>
    </svg>
  );
}

function Forward10Icon({ className = "w-[22px] h-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14.4 6.5A8.5 8.5 0 1 0 22.5 15"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
      />
      <path
        d="M13.6 3.6L16.8 6.5L13.6 9.4"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="14"
        y="18.2"
        textAnchor="middle"
        fill="currentColor"
        fontSize="8.7"
        fontWeight="700"
        fontFamily="Outfit, ui-sans-serif, system-ui, sans-serif"
        letterSpacing="-0.03em"
      >
        10
      </text>
    </svg>
  );
}
import { motion, AnimatePresence } from "motion/react";
import { getVoicePrefs, saveVoicePrefs } from "../services/storageService";
import {
  generateGeminiTTS,
  generateKokoroTTS,
  checkKokoroStatus,
  invalidateCachedChunk,
  clearAllAudioCache,
  getAudioCacheStats,
  KokoroStatus,
  TtsError,
} from "../services/ttsService";
import { AudioCacheStats } from "../services/audioCacheDb";
import { IS_STATIC_DEMO, demoChunkAt, getDemoRecording, isRecordedVoiceSelected, loadDemoManifest } from "../services/demoAudio";
import {
  BROWSER_KOKORO_DOWNLOAD_MB,
  enableBrowserKokoro,
  isBrowserKokoroEnabled,
  removeBrowserKokoro,
  onBrowserKokoroProgress,
} from "../services/browserKokoro";
import { getNextTextChunk, TextChunk } from "../utils/textChunking";
import { estimateWordTimeline, measuredWordTimeline, TimedWord, wordAtRatio, wordAtTime } from "../utils/wordTiming";
import { browserKokoroLanguageIssue, deviceVoiceFor, languageTag, voiceMatchesLanguage } from "../utils/language";
import { hashCacheKey } from "../services/audioCacheDb";
import { demoWordTimes, fetchDemoAudio, loadDemoTimings, prefetchDemoStory, toWav } from "../services/demoAudio";
import { sanitizeTtsText } from "../utils/ttsText";
import { parseChapters, getChapterAtPosition, chapterLabelPrefix, Chapter } from "../utils/chapters";
import {
  getGlobalLexicon,
  saveGlobalLexicon,
  mergeLexicons,
  applyPronunciationLexicon,
} from "../utils/pronunciation";
import { analyzeWavQuality, FlaggedChunk } from "../utils/audioQuality";
import {
  stitchWavBlobs,
  sanitizeFilename,
  triggerBlobDownload,
  acquireWakeLock,
} from "../utils/wavExport";
import {
  VoiceEngine,
  GEMINI_VOICES,
  KOKORO_VOICES,
  groupItems,
  groupDeviceVoices,
} from "../data/voices";
import { VoicePicker } from "./VoicePicker";
import { ChapterBar } from "./ChapterBar";
import { AudioToolsBar, SleepTimerMode } from "./AudioToolsBar";
import { PronunciationSheet } from "./PronunciationSheet";
import { BookmarkList } from "./BookmarkList";
import { SpeedSliderPopover } from "./SpeedSliderPopover";
import { extractSentenceBounds, extractWordAtOffset } from "../utils/dictionary";

const SLEEP_MODES: SleepTimerMode[] = ["off", "5m", "15m", "30m", "chapter"];

function formatRemainingTime(remainingChars: number, rate: number): string {
  if (remainingChars <= 0) return "Done";
  // Natural English narration averages ~15 chars/sec at 1x speed
  const totalSec = Math.max(1, Math.round(remainingChars / (15 * Math.max(0.5, rate))));
  // Whole minutes are enough for an estimate and fit the mini player on a phone.
  if (totalSec < 60) return `${totalSec} s left`;
  const totalMin = Math.ceil(totalSec / 60);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours > 0) return mins > 0 ? `${hours} h ${mins} min left` : `${hours} h left`;
  return `${totalMin} min left`;
}

const SPEEDS = [0.8, 1, 1.2, 1.5, 2] as const;
// One line under the engine switch saying where the voice comes from; recorded is true for a sample story's recording.
const ENGINE_CAPTION: Record<VoiceEngine, (recorded: boolean) => string> = {
  kokoro: (recorded) =>
    recorded
      ? "Kokoro is an open voice model. This story was recorded with it in advance."
      : IS_STATIC_DEMO
        ? "Kokoro can generate speech for English text in your browser."
        : "Kokoro is an open voice model that runs on your computer.",
  gemini: (recorded) =>
    recorded ? "Gemini voices come from Google. This story was recorded with them in advance." : "Gemini voices come from Google's cloud. Your text is sent to Google.",
  device: () => "System voices are provided by your phone or computer.",
};

const MAX_QUEUE_SIZE = 2; // Keep prefetch lean to respect API rate limits
// Recordings cost nothing to fetch, so buffer further ahead; a locked phone may delay fetching.
const RECORDING_QUEUE_SIZE = 5;
// Leave some audio ready for screen-off playback, without retaining minutes of WAV on phones.
const BROWSER_KOKORO_QUEUE_SIZE = 12;
const MOBILE_BROWSER_KOKORO_QUEUE_SIZE = 3;
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

interface QueuedChunk {
  url: string | null;
  text: string;
  originalText: string;
  startPos: number;
  endPos: number;
  isOffline: boolean;
  /** Rate for a normal-speed recording that stands in for another speed. */
  playbackRate?: number;
}

interface Props {
  story: Story;
  highlightMode: HighlightMode;
  wordClickMode: WordClickMode;
  onChangeHighlightMode: (mode: HighlightMode) => void;
  onChangeWordClickMode: (mode: WordClickMode) => void;
  onHighlightChange: (highlight: ActiveHighlight | null) => void;
  seekRequest: { pos: number; nonce: number } | null;
  loopRange: LoopRange | null;
  onClearLoop: () => void;
  speakRequest: { word: string; pos?: number; nonce: number } | null;
  onOpenGlossary: () => void;
  onPatchStory: (
    storyId: string,
    patch: Partial<Pick<Story, "lastReadPosition" | "lastPlayedAt" | "bookmarks" | "lexicon" | "glossary">>,
  ) => void;
  onTokenUsage: (tokens: number) => void;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (err instanceof Error && (err.name === "AbortError" || err.message === "AbortError"))
  );
}

export function Player({
  story,
  highlightMode,
  wordClickMode,
  onChangeHighlightMode,
  onChangeWordClickMode,
  onHighlightChange,
  seekRequest,
  loopRange,
  onClearLoop,
  speakRequest,
  onOpenGlossary,
  onPatchStory,
  onTokenUsage,
}: Props) {
  const initialVoicePrefs = useMemo(() => getVoicePrefs(), []);
  const [voiceSource, setVoiceSource] = useState<VoiceEngine>(
    IS_STATIC_DEMO && initialVoicePrefs.voiceSource === "gemini" ? "kokoro" : initialVoicePrefs.voiceSource,
  );
  const [selectedGeminiVoice, setSelectedGeminiVoice] = useState(initialVoicePrefs.geminiVoice);
  const [selectedKokoroVoice, setSelectedKokoroVoice] = useState(initialVoicePrefs.kokoroVoice);
  const [selectedDeviceVoice, setSelectedDeviceVoice] = useState(initialVoicePrefs.deviceVoice);
  const [favoriteVoiceKeys, setFavoriteVoiceKeys] = useState<string[]>(initialVoicePrefs.favorites);
  const [speechSynthesisVoices, setSpeechSynthesisVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [kokoroStatus, setKokoroStatus] = useState<KokoroStatus | null>(null);
  const [checkingKokoro, setCheckingKokoro] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(initialVoicePrefs.playbackRate);
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<{
    title: string;
    body: string;
    short: string;
    offerBrowserKokoro?: boolean;
  } | null>(null);
  const [browserKokoro, setBrowserKokoro] = useState({ loaded: 0, total: 0, ready: false, error: undefined as string | undefined });
  useEffect(() => onBrowserKokoroProgress(setBrowserKokoro), []);
  const [demoReady, setDemoReady] = useState(false);
  const activeClipRateRef = useRef<number | null>(null);
  const fellBackFromDemoRef = useRef(false);
  // `measured` timelines are in seconds from the recording; the others are shares of the clip's length.
  const activeClipRef = useRef<{ startPos: number; endPos: number; timeline: TimedWord[]; measured: boolean } | null>(null);
  const lastWordStartRef = useRef<number | null>(null);
  const [currentPos, setCurrentPos] = useState(story.lastReadPosition ?? 0);
  const [scrubPos, setScrubPos] = useState<number | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const isScrubbingRef = useRef(false);
  const wasPlayingBeforeScrubRef = useRef(false);
  const scrubbedInsideAudioChunkRef = useRef(false);
  const lastScrubVoiceAtRef = useRef(0);
  const lastScrubWordRef = useRef("");

  // Persist last used voice engine, per-engine voice selection, speed, and favorite voices
  useEffect(() => {
    saveVoicePrefs({
      voiceSource,
      geminiVoice: selectedGeminiVoice,
      kokoroVoice: selectedKokoroVoice,
      deviceVoice: selectedDeviceVoice,
      playbackRate,
      favorites: favoriteVoiceKeys,
    });
  }, [
    voiceSource,
    selectedGeminiVoice,
    selectedKokoroVoice,
    selectedDeviceVoice,
    playbackRate,
    favoriteVoiceKeys,
  ]);

  const favoriteIdsForEngine = useMemo(() => {
    const prefix = `${voiceSource}:`;
    return favoriteVoiceKeys
      .filter((k) => k.startsWith(prefix))
      .map((k) => k.slice(prefix.length));
  }, [favoriteVoiceKeys, voiceSource]);

  const handleToggleFavoriteVoice = useCallback(
    (voiceId: string) => {
      const key = `${voiceSource}:${voiceId}`;
      setFavoriteVoiceKeys((prev) =>
        prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
      );
    },
    [voiceSource],
  );

  // Sleep timer state
  const [sleepTimerMode, setSleepTimerMode] = useState<SleepTimerMode>("off");
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const sleepTimerModeRef = useRef<SleepTimerMode>("off");
  sleepTimerModeRef.current = sleepTimerMode;
  const sleepStartChapterIdxRef = useRef<number | null>(null);

  // Pronunciation lexicon, audio cache stats, quality review & WAV export state
  const [globalLexicon, setGlobalLexicon] = useState<Record<string, string>>(() =>
    getGlobalLexicon(),
  );
  const [showPronunciation, setShowPronunciation] = useState(false);
  const [cacheStats, setCacheStats] = useState<AudioCacheStats>({ count: 0, totalBytes: 0 });
  const [flaggedChunks, setFlaggedChunks] = useState<FlaggedChunk[]>([]);
  const [showReview, setShowReview] = useState(false);
  const [rerenderingId, setRerenderingId] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const exportAbortRef = useRef<AbortController | null>(null);

  // On the web build a recorded story plays its recording, which a pronunciation change cannot alter.
  const isRecordedOnWeb = IS_STATIC_DEMO && demoReady && Boolean(getDemoRecording(story.id, story.content));
  const mobilePlayback = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
  const maxQueueSize = () =>
    getDemoRecording(storyRef.current.id, storyRef.current.content)
      ? RECORDING_QUEUE_SIZE
      : IS_STATIC_DEMO && voiceSourceRef.current === "kokoro"
        ? (mobilePlayback ? MOBILE_BROWSER_KOKORO_QUEUE_SIZE : BROWSER_KOKORO_QUEUE_SIZE)
        : MAX_QUEUE_SIZE;
  const mergedLexicon = useMemo(
    () => (isRecordedOnWeb ? {} : mergeLexicons(globalLexicon, story.lexicon)),
    [globalLexicon, story.lexicon, isRecordedOnWeb],
  );
  const mergedLexiconRef = useRef(mergedLexicon);
  mergedLexiconRef.current = mergedLexicon;

  // Voice preview state
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewBlobUrlRef = useRef<string | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);

  // Chapters derived from story content
  const chapters = useMemo(() => parseChapters(story.content, story.importedHeadingTitles), [story.content, story.importedHeadingTitles]);
  const displayPos = scrubPos ?? currentPos;
  const activeChapter = useMemo(
    () => getChapterAtPosition(chapters, displayPos),
    [chapters, displayPos],
  );
  const progress = (displayPos / Math.max(1, story.content.length)) * 100;

  const scrubPreview = useMemo(() => {
    if (scrubPos === null || !story.content.length) return null;
    const sentence = extractSentenceBounds(story.content, scrubPos);
    const wordHit = extractWordAtOffset(story.content, scrubPos);
    return {
      sentence: sentence.text,
      word: wordHit?.word ?? null,
    };
  }, [scrubPos, story.content]);

  // Grouped & sorted voices for VoicePicker
  const geminiGroups = useMemo(() => groupItems(GEMINI_VOICES), []);
  const kokoroGroups = useMemo(() => groupItems(KOKORO_VOICES), []);
  const deviceGroups = useMemo(
    () => groupDeviceVoices(IS_STATIC_DEMO ? speechSynthesisVoices.filter((voice) => voiceMatchesLanguage(voice, story.language)) : speechSynthesisVoices),
    [speechSynthesisVoices, story.language],
  );

  // Refs synced with latest props/state to avoid stale closures in async loops & Media Session
  const storyRef = useRef(story);
  storyRef.current = story;
  const chaptersRef = useRef(chapters);
  chaptersRef.current = chapters;
  const activeChapterRef = useRef(activeChapter);
  activeChapterRef.current = activeChapter;
  const voiceSourceRef = useRef(voiceSource);
  voiceSourceRef.current = voiceSource;
  const selectedGeminiVoiceRef = useRef(selectedGeminiVoice);
  selectedGeminiVoiceRef.current = selectedGeminiVoice;
  const selectedKokoroVoiceRef = useRef(selectedKokoroVoice);
  selectedKokoroVoiceRef.current = selectedKokoroVoice;
  const selectedDeviceVoiceRef = useRef(selectedDeviceVoice);
  selectedDeviceVoiceRef.current = selectedDeviceVoice;
  const speechVoicesRef = useRef(speechSynthesisVoices);
  speechVoicesRef.current = speechSynthesisVoices;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const loopRangeRef = useRef<LoopRange | null>(loopRange);
  loopRangeRef.current = loopRange;
  const onHighlightChangeRef = useRef(onHighlightChange);
  onHighlightChangeRef.current = onHighlightChange;
  const onPatchStoryRef = useRef(onPatchStory);
  onPatchStoryRef.current = onPatchStory;
  const onTokenUsageRef = useRef(onTokenUsage);
  onTokenUsageRef.current = onTokenUsage;

  // Playback engine refs
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const isUnlockingAudioRef = useRef(false);
  const queueRef = useRef<QueuedChunk[]>([]);
  const isGeneratingRef = useRef(false);
  const shouldPlayRef = useRef(false);
  const isPlayingOfflineRef = useRef(false);
  const activeChunkStartRef = useRef(story.lastReadPosition ?? 0);
  const activeChunkEndRef = useRef(story.lastReadPosition ?? 0);
  const nextBufferPosRef = useRef(story.lastReadPosition ?? 0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const sessionIdRef = useRef(0);

  const stopPreview = useCallback(() => {
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.removeAttribute("src");
      previewAudioRef.current = null;
    }
    if (previewBlobUrlRef.current) {
      URL.revokeObjectURL(previewBlobUrlRef.current);
      previewBlobUrlRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis && !isPlayingOfflineRef.current) {
      window.speechSynthesis.cancel();
    }
    setPreviewingId(null);
    setPreviewLoadingId(null);
  }, []);

  const revokeActiveBlobUrl = useCallback(() => {
    if (activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
  }, []);

  const clearQueue = useCallback(() => {
    for (const item of queueRef.current) {
      if (item.url) URL.revokeObjectURL(item.url);
    }
    queueRef.current = [];
  }, []);

  const stopPlayback = useCallback(() => {
    sessionIdRef.current += 1;
    shouldPlayRef.current = false;
    isPlayingOfflineRef.current = false;
    isGeneratingRef.current = false;
    isUnlockingAudioRef.current = false;
    setIsPlaying(false);
    setIsLoading(false);
    setIsBuffering(false);

    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    revokeActiveBlobUrl();

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    clearQueue();
    nextBufferPosRef.current = activeChunkStartRef.current;
    onHighlightChangeRef.current(null);
  }, [clearQueue, revokeActiveBlobUrl]);

  // Probe Kokoro server status when switching to Kokoro tab
  const refreshKokoroStatus = useCallback(async () => {
    setCheckingKokoro(true);
    const status = await checkKokoroStatus();
    setKokoroStatus(status);
    setCheckingKokoro(false);
  }, []);

  useEffect(() => {
    if (voiceSource === "kokoro") {
      void refreshKokoroStatus();
    }
  }, [voiceSource, refreshKokoroStatus]);

  // Load browser speech synthesis voices safely with cleanup
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;

    const loadVoices = () => {
      const voices = synth.getVoices();
      setSpeechSynthesisVoices(voices);
      if (voices.length > 0) {
        const saved = selectedDeviceVoiceRef.current;
        const stillExists = saved && voices.some((v) => v.name === saved);
        if (!stillExists) {
          const grouped = groupDeviceVoices(voices);
          const topVoice = grouped[0]?.voices[0]?.id ?? voices[0].name;
          setSelectedDeviceVoice(topVoice);
        }
      }
    };

    loadVoices();
    synth.addEventListener("voiceschanged", loadVoices);
    return () => {
      synth.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  const refreshCacheStats = useCallback(async () => {
    setCacheStats(await getAudioCacheStats());
  }, []);

  useEffect(() => {
    void refreshCacheStats();
  }, [refreshCacheStats]);

  // Once a recording plays, fetch the rest of its clips while the screen is on.
  useEffect(() => {
    if (!isPlaying) return;
    const rec = getDemoRecording(story.id, story.content);
    if (!rec || voiceSource !== rec.engine) return;
    void prefetchDemoStory(
      story.id,
      story.content,
      (text) => hashCacheKey(rec.engine, rec.voice, 1, sanitizeTtsText(text)),
      activeChunkStartRef.current,
    );
  }, [isPlaying, voiceSource, story.id, story.content, demoReady]);

  useEffect(() => {
    let alive = true;
    void Promise.all([loadDemoManifest(), loadDemoTimings()]).then(() => {
      if (alive) setDemoReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // On the web build, a sample story plays in the voice it was recorded in.
  useEffect(() => {
    if (!IS_STATIC_DEMO || !demoReady) return;
    const rec = getDemoRecording(story.id, story.content);
    if (!rec) return;
    if (voiceSourceRef.current !== rec.engine) {
      fellBackFromDemoRef.current = false;
      voiceSourceRef.current = rec.engine;
      setVoiceSource(rec.engine);
      setFallbackNotice(null);
    }
    if (rec.engine === "kokoro" && selectedKokoroVoiceRef.current !== rec.voice) {
      selectedKokoroVoiceRef.current = rec.voice;
      setSelectedKokoroVoice(rec.voice);
    }
    if (rec.engine === "gemini" && selectedGeminiVoiceRef.current !== rec.voice) {
      selectedGeminiVoiceRef.current = rec.voice;
      setSelectedGeminiVoice(rec.voice);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id, demoReady]);

  // Reset playback when switching stories
  useEffect(() => {
    const startPos = Math.max(
      0,
      Math.min(story.content.length, story.lastReadPosition ?? 0),
    );
    activeChunkStartRef.current = startPos;
    activeChunkEndRef.current = startPos;
    nextBufferPosRef.current = startPos;
    setCurrentPos(startPos);
    setError(null);
    setFlaggedChunks([]);
    setShowReview(false);
    exportAbortRef.current?.abort();
    stopPreview();
    stopPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      exportAbortRef.current?.abort();
      stopPreview();
      stopPlayback();
    };
  }, [stopPlayback, stopPreview]);

  const highlightChunk = useCallback(
    (
      chunkStart: number,
      chunkEnd: number,
      wordStart?: number,
      wordEnd?: number,
      isScrubbing?: boolean,
    ) => {
      onHighlightChangeRef.current({ chunkStart, chunkEnd, wordStart, wordEnd, isScrubbing });
    },
    [],
  );

  // Recordings come with measured word times; other clips estimate the word from the clip's progress.
  useEffect(() => {
    if (!isPlaying || highlightMode !== "word") return;
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const audio = audioRef.current;
      const clip = activeClipRef.current;
      if (!audio || !clip || audio.paused || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      if (isScrubbingRef.current || isPlayingOfflineRef.current) return;
      const word = clip.measured
        ? wordAtTime(clip.timeline, audio.currentTime)
        : wordAtRatio(clip.timeline, audio.currentTime / audio.duration);
      if (!word || word.start === lastWordStartRef.current) return;
      lastWordStartRef.current = word.start;
      highlightChunk(clip.startPos, clip.endPos, clip.startPos + word.start, clip.startPos + word.end);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, highlightMode, highlightChunk]);

  const updateReadPosition = useCallback((pos: number) => {
    const currentStory = storyRef.current;
    const clamped = Math.max(0, Math.min(currentStory.content.length, pos));
    setCurrentPos(clamped);
    onPatchStoryRef.current(currentStory.id, {
      lastReadPosition: clamped,
      lastPlayedAt: Date.now(),
    });
  }, []);

  const generateNextChunkRef = useRef<() => Promise<void>>(async () => {});

  // Measured word times apply only while the clip playing is the story's own recording.
  const recordedWordTimes = (startPos: number, text: string): TimedWord[] | null => {
    const st = storyRef.current;
    const rec = getDemoRecording(st.id, st.content);
    if (!rec || voiceSourceRef.current !== rec.engine) return null;
    const voice = rec.engine === "kokoro" ? selectedKokoroVoiceRef.current : selectedGeminiVoiceRef.current;
    if (voice !== rec.voice) return null;
    return measuredWordTimeline(text, demoWordTimes(st.id, st.content, startPos));
  };

  const playNext = useCallback(() => {
    if (!shouldPlayRef.current) return;
    const currentStory = storyRef.current;

    if (queueRef.current.length === 0) {
      if (nextBufferPosRef.current < currentStory.content.length) {
        setIsLoading(true);
        void generateNextChunkRef.current();
      } else {
        activeChunkStartRef.current = currentStory.content.length;
        updateReadPosition(currentStory.content.length);
        stopPlayback();
      }
      return;
    }

    const next = queueRef.current.shift()!;

    // Honor "End of chapter" sleep timer when crossing into the next chapter
    if (sleepTimerModeRef.current === "chapter" && sleepStartChapterIdxRef.current !== null) {
      const nextChapter = getChapterAtPosition(chaptersRef.current, next.startPos);
      if (nextChapter && nextChapter.index > sleepStartChapterIdxRef.current) {
        activeChunkStartRef.current = next.startPos;
        updateReadPosition(next.startPos);
        setSleepTimerMode("off");
        sleepStartChapterIdxRef.current = null;
        if (next.url) URL.revokeObjectURL(next.url);
        stopPlayback();
        return;
      }
    }

    activeChunkStartRef.current = next.startPos;
    activeChunkEndRef.current = next.endPos;
    setIsLoading(false);
    updateReadPosition(next.startPos);
    highlightChunk(next.startPos, next.endPos);

    if (next.isOffline) {
      setIsPlaying(true);
      isPlayingOfflineRef.current = true;

      if (typeof window !== "undefined" && window.speechSynthesis) {
        const session = sessionIdRef.current;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(next.text);
        const matchVoice = deviceVoiceFor(speechVoicesRef.current, selectedDeviceVoiceRef.current, storyRef.current.language);
        if (matchVoice) utterance.voice = matchVoice;
        const tag = languageTag(storyRef.current.language);
        if (tag) utterance.lang = matchVoice?.lang ?? tag;
        utterance.rate = playbackRateRef.current;

        // Live word-by-word highlight tracking for local Device TTS
        utterance.onboundary = (event) => {
          if (session !== sessionIdRef.current) return;
          if (event.name && event.name !== "word") return;

          const spokenText = next.text;
          const origText = next.originalText;
          const rawIdx = Math.max(0, Math.min(spokenText.length, event.charIndex));

          if (spokenText.length === origText.length) {
            let len = typeof event.charLength === "number" && event.charLength > 0 ? event.charLength : 0;
            if (len === 0) {
              const m = origText.slice(rawIdx).match(/^[\p{L}\p{N}’'-]+/u);
              len = m ? m[0].length : 1;
            }
            highlightChunk(
              next.startPos,
              next.endPos,
              next.startPos + rawIdx,
              Math.min(next.endPos, next.startPos + rawIdx + len),
            );
          } else {
            // Lexicon changed text length; map char position proportionally and snap to word bounds
            const ratio = spokenText.length > 0 ? rawIdx / spokenText.length : 0;
            let approx = Math.floor(ratio * origText.length);
            while (approx > 0 && /[\p{L}\p{N}]/u.test(origText[approx - 1])) approx -= 1;
            const m = origText.slice(approx).match(/^[\p{L}\p{N}’'-]+/u);
            const len = m ? m[0].length : 1;
            highlightChunk(
              next.startPos,
              next.endPos,
              next.startPos + approx,
              Math.min(next.endPos, next.startPos + approx + len),
            );
          }
        };

        utterance.onend = () => {
          if (session !== sessionIdRef.current) return;
          isPlayingOfflineRef.current = false;
          const activeLoop = loopRangeRef.current;
          if (activeLoop && shouldPlayRef.current && next.endPos >= activeLoop.end) {
            activeChunkStartRef.current = activeLoop.start;
            nextBufferPosRef.current = activeLoop.start;
            clearQueue();
            void generateNextChunkRef.current();
            return;
          }
          activeChunkStartRef.current = next.endPos;
          updateReadPosition(next.endPos);
          if (shouldPlayRef.current) {
            playNext();
          }
        };

        utterance.onerror = (event) => {
          if (session !== sessionIdRef.current) return;
          isPlayingOfflineRef.current = false;
          if (event.error === "canceled" || event.error === "interrupted") return;
          setError("Device speech engine encountered an error.");
          stopPlayback();
        };

        window.speechSynthesis.speak(utterance);
      }
    } else if (audioRef.current && next.url) {
      revokeActiveBlobUrl();
      activeBlobUrlRef.current = next.url;
      isUnlockingAudioRef.current = false;
      audioRef.current.src = next.url;
      activeClipRateRef.current = next.playbackRate ?? null;
      const measured = recordedWordTimes(next.startPos, next.originalText);
      activeClipRef.current = {
        startPos: next.startPos,
        endPos: next.endPos,
        timeline: measured ?? estimateWordTimeline(next.originalText),
        measured: Boolean(measured),
      };
      lastWordStartRef.current = null;
      audioRef.current.playbackRate =
        next.playbackRate ?? (voiceSourceRef.current === "kokoro" ? 1 : playbackRateRef.current);
      audioRef.current
        .play()
        .then(() => {
          if (shouldPlayRef.current) setIsPlaying(true);
        })
        .catch((err) => {
          if (!isAbortError(err)) {
            setError("Playback was blocked by the browser. Click Play again.");
            stopPlayback();
          }
        });
    }

    if (shouldPlayRef.current && queueRef.current.length < maxQueueSize()) {
      void generateNextChunkRef.current();
    }
  }, [highlightChunk, mobilePlayback, revokeActiveBlobUrl, stopPlayback, updateReadPosition]);

  const generateNextChunk = useCallback(async () => {
    if (!shouldPlayRef.current) return;
    if (isGeneratingRef.current || queueRef.current.length >= maxQueueSize()) return;

    const currentStory = storyRef.current;
    const activeLoop = loopRangeRef.current;
    const isFirstChunk =
      queueRef.current.length === 0 &&
      !isPlayingOfflineRef.current &&
      audioRef.current?.paused !== false;

    let chunk: TextChunk | null = null;
    if (activeLoop && activeLoop.end > activeLoop.start) {
      if (nextBufferPosRef.current >= activeLoop.end || nextBufferPosRef.current < activeLoop.start) {
        nextBufferPosRef.current = activeLoop.start;
      }
      const sliceText = currentStory.content.slice(activeLoop.start, activeLoop.end).trim();
      if (sliceText) {
        chunk = {
          text: sliceText,
          startPos: activeLoop.start,
          endPos: activeLoop.end,
        };
      }
    } else {
      const engine = voiceSourceRef.current;
      chunk =
        (engine !== "device" &&
          demoChunkAt(
            currentStory.id,
            currentStory.content,
            engine,
            engine === "kokoro" ? selectedKokoroVoiceRef.current : selectedGeminiVoiceRef.current,
            nextBufferPosRef.current,
          )) ||
        getNextTextChunk(
          currentStory.content, nextBufferPosRef.current, isFirstChunk,
          IS_STATIC_DEMO && engine === "kokoro" && mobilePlayback ? 260 : undefined,
        );
    }

    if (!chunk) {
      nextBufferPosRef.current = currentStory.content.length;
      if (
        queueRef.current.length === 0 &&
        !isPlayingOfflineRef.current &&
        (audioRef.current?.paused ?? true)
      ) {
        activeChunkStartRef.current = currentStory.content.length;
        updateReadPosition(currentStory.content.length);
        stopPlayback();
      }
      return;
    }

    const session = sessionIdRef.current;
    const currentSource = voiceSourceRef.current;
    const resolvedText = applyPronunciationLexicon(chunk.text, mergedLexiconRef.current);

    if (IS_STATIC_DEMO && !languageTag(currentStory.language) && !getDemoRecording(currentStory.id, currentStory.content)) {
      setError("Choose a story language and save the story before playing.");
      stopPlayback();
      return;
    }

    if (currentSource === "device") {
      if (languageTag(currentStory.language) && !deviceVoiceFor(speechVoicesRef.current, selectedDeviceVoiceRef.current, currentStory.language)) {
        setError(`No device voice is available for ${currentStory.language}. Check your device voices and try again.`);
        stopPlayback();
        return;
      }
      nextBufferPosRef.current = chunk.endPos;
      queueRef.current.push({
        url: null,
        text: resolvedText,
        originalText: chunk.text,
        startPos: chunk.startPos,
        endPos: chunk.endPos,
        isOffline: true,
      });

      if (shouldPlayRef.current && !isPlayingOfflineRef.current) {
        playNext();
      }
      return;
    }

    isGeneratingRef.current = true;
    setIsBuffering(true);
    if (queueRef.current.length === 0 && (audioRef.current?.paused ?? true)) {
      setIsLoading(true);
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    let switchedToOffline = false;

    try {
      // Kokoro in the browser has English voices only, so it never reads other languages with an English accent.
      const storyTag = languageTag(currentStory.language);
      if (
        IS_STATIC_DEMO &&
        currentSource === "kokoro" &&
        storyTag &&
        storyTag !== "en" &&
        !demoChunkAt(currentStory.id, currentStory.content, "kokoro", selectedKokoroVoiceRef.current, chunk.startPos)
      ) {
        setError("Kokoro in this browser supports English. Choose System voices for other languages.");
        stopPlayback();
        return;
      }
      const result =
        currentSource === "kokoro"
          ? await generateKokoroTTS(
              resolvedText,
              selectedKokoroVoiceRef.current,
              playbackRateRef.current,
              controller.signal,
            )
          : await generateGeminiTTS(
              resolvedText,
              selectedGeminiVoiceRef.current,
              controller.signal,
            );

      if (session !== sessionIdRef.current || !shouldPlayRef.current) return;

      nextBufferPosRef.current = chunk.endPos;

      if (result) {
        if (!result.fromCache && result.tokenCount > 0) {
          onTokenUsageRef.current(result.tokenCount);
        }
        if (!result.fromCache) {
          void refreshCacheStats();
          void analyzeWavQuality(
            result.blob,
            resolvedText,
            currentSource === "kokoro" ? playbackRateRef.current : 1,
          ).then((issues) => {
            if (issues.length === 0 || session !== sessionIdRef.current) return;
            setFlaggedChunks((prev) => {
              if (prev.some((f) => f.id === result.cacheKey)) return prev;
              return [
                ...prev,
                {
                  id: result.cacheKey,
                  startPos: chunk.startPos,
                  endPos: chunk.endPos,
                  text: chunk.text,
                  resolvedText,
                  issues,
                },
              ];
            });
          });
        }
        const url = URL.createObjectURL(result.blob);
        queueRef.current.push({
          url,
          text: resolvedText,
          originalText: chunk.text,
          startPos: chunk.startPos,
          endPos: chunk.endPos,
          isOffline: false,
          playbackRate: result.playbackRate,
        });

        const audioIdle =
          !audioRef.current || audioRef.current.paused || isUnlockingAudioRef.current;
        if (shouldPlayRef.current && audioIdle) {
          playNext();
        }
      }
    } catch (err: unknown) {
      if (isAbortError(err) || session !== sessionIdRef.current) return;

      const isQuotaError = err instanceof TtsError && err.isQuotaError;
      const isDemoMiss = err instanceof TtsError && err.isDemoMiss;
      const isOffline = IS_STATIC_DEMO && typeof navigator !== "undefined" && navigator.onLine === false;
      if (isOffline && !isDemoMiss) {
        switchedToOffline = true;
        voiceSourceRef.current = "device";
        setVoiceSource("device");
        fellBackFromDemoRef.current = true;
        setFallbackNotice({
          title: "Switched to your device's voices",
          body: "You are offline, so the recording cannot load. Your device's voice reads on.",
          short: "You are offline, so your device's voice reads on.",
        });
        setError(null);
      } else if ((isQuotaError && !IS_STATIC_DEMO && voiceSourceRef.current === "gemini") || isDemoMiss) {
        switchedToOffline = true;
        voiceSourceRef.current = "device";
        setVoiceSource("device");
        fellBackFromDemoRef.current = isDemoMiss;
        setFallbackNotice(
          isDemoMiss
            ? {
                title: "Switched to your device's voices",
                body: err.message,
                short: "Sagia switched to your device's voice.",
                offerBrowserKokoro:
                  currentSource === "kokoro" && !isBrowserKokoroEnabled(),
              }
            : {
                title: "Gemini Cloud quota reached",
                body: "Sagia switched to your browser's offline speech engine.",
                short: "Gemini quota reached, so your device's voice reads on.",
              },
        );
        setError(null);
      } else {
        setError(err instanceof Error ? err.message : "Failed to generate audio.");
        if (currentSource === "kokoro") {
          setKokoroStatus((prev) => (prev ? { ...prev, reachable: false } : prev));
        }
        stopPlayback();
      }
    } finally {
      if (session === sessionIdRef.current) {
        isGeneratingRef.current = false;
        setIsBuffering(false);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        if (switchedToOffline && shouldPlayRef.current) {
          setIsLoading(false);
          void generateNextChunkRef.current();
        } else if (
          shouldPlayRef.current &&
          queueRef.current.length < maxQueueSize() &&
          nextBufferPosRef.current < storyRef.current.content.length
        ) {
          void generateNextChunkRef.current();
        } else if (!shouldPlayRef.current) {
          setIsLoading(false);
        }
      }
    }
  }, [mobilePlayback, playNext, stopPlayback, updateReadPosition]);

  generateNextChunkRef.current = generateNextChunk;

  const handleAudioEnded = () => {
    if (isUnlockingAudioRef.current) {
      isUnlockingAudioRef.current = false;
      return;
    }
    const activeLoop = loopRangeRef.current;
    if (activeLoop && shouldPlayRef.current && activeChunkEndRef.current >= activeLoop.end) {
      // Seamlessly replay the cached loop clip without re-requesting TTS
      if (audioRef.current && activeBlobUrlRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {
          stopPlayback();
        });
        return;
      }
      revokeActiveBlobUrl();
      activeChunkStartRef.current = activeLoop.start;
      nextBufferPosRef.current = activeLoop.start;
      clearQueue();
      void generateNextChunkRef.current();
      return;
    }
    revokeActiveBlobUrl();
    activeChunkStartRef.current = activeChunkEndRef.current;
    updateReadPosition(activeChunkEndRef.current);
    if (shouldPlayRef.current) {
      playNext();
    }
  };

  const handleJumpToPosition = useCallback(
    (pos: number, autoPlay: boolean) => {
      const clamped = Math.max(0, Math.min(storyRef.current.content.length, pos));
      activeChunkStartRef.current = clamped;
      activeChunkEndRef.current = clamped;
      nextBufferPosRef.current = clamped;
      stopPlayback();
      updateReadPosition(clamped);

      if (autoPlay && clamped < storyRef.current.content.length) {
        shouldPlayRef.current = true;
        void generateNextChunkRef.current();
      }
    },
    [stopPlayback, updateReadPosition],
  );

  const handleSkip = useCallback(
    (deltaChars: number) => {
      const newPos = Math.max(
        0,
        Math.min(storyRef.current.content.length, activeChunkStartRef.current + deltaChars),
      );
      handleJumpToPosition(newPos, shouldPlayRef.current);
    },
    [handleJumpToPosition],
  );

  const handleTogglePlay = useCallback(() => {
    stopPreview();
    setError(null);

    if (shouldPlayRef.current || isPlaying) {
      shouldPlayRef.current = false;
      setIsPlaying(false);
      if (voiceSourceRef.current === "device") {
        sessionIdRef.current += 1;
        isPlayingOfflineRef.current = false;
        window.speechSynthesis?.cancel();
        clearQueue();
        nextBufferPosRef.current = activeChunkStartRef.current;
      } else {
        audioRef.current?.pause();
      }
      return;
    }

    if (activeChunkStartRef.current >= storyRef.current.content.length) {
      activeChunkStartRef.current = 0;
      activeChunkEndRef.current = 0;
      nextBufferPosRef.current = 0;
      updateReadPosition(0);
    }

    shouldPlayRef.current = true;

    if (voiceSourceRef.current === "device") {
      nextBufferPosRef.current = activeChunkStartRef.current;
      void generateNextChunkRef.current();
      return;
    }

    const audio = audioRef.current;
    const hasLoadedClip =
      Boolean(audio?.src) &&
      Boolean(activeBlobUrlRef.current) &&
      audio!.paused &&
      !isUnlockingAudioRef.current;

    if (hasLoadedClip && audio) {
      audio.playbackRate =
        activeClipRateRef.current ??
        (voiceSourceRef.current === "kokoro" ? 1 : playbackRateRef.current);
      audio
        .play()
        .then(() => {
          if (shouldPlayRef.current) {
            setIsPlaying(true);
            void generateNextChunkRef.current();
          }
        })
        .catch(() => {
          setError("Could not resume audio playback.");
          stopPlayback();
        });
      return;
    }

    if (audio) {
      isUnlockingAudioRef.current = true;
      audio.src = SILENT_WAV_DATA_URI;
      audio.play().catch(() => {
        isUnlockingAudioRef.current = false;
      });
    }
    void generateNextChunkRef.current();
  }, [clearQueue, isPlaying, stopPlayback, stopPreview, updateReadPosition]);

  // OS Media Session API (macOS Now Playing, Control Center, keyboard media keys, AirPods)
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;

    const voiceLabel =
      voiceSource === "gemini"
        ? `${selectedGeminiVoice} · Gemini`
        : voiceSource === "kokoro"
          ? `${selectedKokoroVoice} · Kokoro`
          : `${selectedDeviceVoice || "System Voice"} · Offline`;

    const chapterLabel = activeChapter
      ? `${chapterLabelPrefix(activeChapter)} ${activeChapter.index + 1}/${chapters.length}: ${activeChapter.title}`
      : "Sagia Narrate";

    if (typeof MediaMetadata !== "undefined") {
      ms.metadata = new MediaMetadata({
        title: story.title,
        artist: story.author ? `${story.author} · ${voiceLabel}` : voiceLabel,
        album: chapterLabel,
      });
    }
    ms.playbackState = isPlaying ? "playing" : "paused";
  }, [
    story.title,
    story.author,
    activeChapter,
    chapters.length,
    isPlaying,
    voiceSource,
    selectedGeminiVoice,
    selectedKokoroVoice,
    selectedDeviceVoice,
  ]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null,
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported actions in older browsers
      }
    };

    safeSetHandler("play", () => {
      if (!shouldPlayRef.current) handleTogglePlay();
    });
    safeSetHandler("pause", () => {
      if (shouldPlayRef.current) handleTogglePlay();
    });
    safeSetHandler("stop", () => stopPlayback());
    safeSetHandler("seekbackward", () => handleSkip(-150));
    safeSetHandler("seekforward", () => handleSkip(150));
    safeSetHandler("previoustrack", () => {
      const list = chaptersRef.current;
      const cur = activeChapterRef.current;
      if (cur && cur.index > 0) {
        handleJumpToPosition(list[cur.index - 1].startPos, shouldPlayRef.current);
      } else {
        handleJumpToPosition(0, shouldPlayRef.current);
      }
    });
    safeSetHandler("nexttrack", () => {
      const list = chaptersRef.current;
      const cur = activeChapterRef.current;
      if (cur && cur.index < list.length - 1) {
        handleJumpToPosition(list[cur.index + 1].startPos, shouldPlayRef.current);
      }
    });

    return () => {
      safeSetHandler("play", null);
      safeSetHandler("pause", null);
      safeSetHandler("stop", null);
      safeSetHandler("seekbackward", null);
      safeSetHandler("seekforward", null);
      safeSetHandler("previoustrack", null);
      safeSetHandler("nexttrack", null);
    };
  }, [handleJumpToPosition, handleSkip, handleTogglePlay, stopPlayback]);

  // One-click voice preview inside VoicePicker (reads the opening sentence of the story)
  const handlePreviewVoice = useCallback(
    async (voiceId: string) => {
      stopPreview();
      if (isPlaying) stopPlayback();

      const sampleRaw = storyRef.current.content.trim().slice(0, 120);
      const sentenceMatch = sampleRaw.match(/^[\s\S]*?[.!?](?=\s|$)/);
      const sampleText =
        sentenceMatch?.[0]?.trim() ||
        sampleRaw ||
        "It was so beautiful in the country. It was summer.";

      if (voiceSourceRef.current === "device") {
        if (typeof window === "undefined" || !window.speechSynthesis) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(sampleText);
        const match = speechVoicesRef.current.find((v) => v.name === voiceId);
        if (match) utterance.voice = match;
        utterance.rate = playbackRateRef.current;
        setPreviewingId(voiceId);
        utterance.onend = () => setPreviewingId(null);
        utterance.onerror = () => setPreviewingId(null);
        window.speechSynthesis.speak(utterance);
        return;
      }

      const controller = new AbortController();
      previewAbortRef.current = controller;
      setPreviewLoadingId(voiceId);

      try {
        const result =
          voiceSourceRef.current === "kokoro"
            ? await generateKokoroTTS(sampleText, voiceId, playbackRateRef.current, controller.signal)
            : await generateGeminiTTS(sampleText, voiceId, controller.signal);

        if (controller.signal.aborted || !result) {
          setPreviewLoadingId(null);
          return;
        }
        if (result.tokenCount > 0) onTokenUsageRef.current(result.tokenCount);

        const url = URL.createObjectURL(result.blob);
        previewBlobUrlRef.current = url;
        const previewAudio = new Audio(url);
        previewAudioRef.current = previewAudio;
        setPreviewLoadingId(null);
        setPreviewingId(voiceId);
        previewAudio.onended = () => stopPreview();
        previewAudio.onerror = () => stopPreview();
        await previewAudio.play();
      } catch (err) {
        if (!isAbortError(err)) {
          setError(err instanceof Error ? err.message : "Could not preview voice.");
        }
        stopPreview();
      }
    },
    [isPlaying, stopPlayback, stopPreview],
  );

  const [kokoroConsentOpen, setKokoroConsentOpen] = useState(false);
  const [browserKokoroOn, setBrowserKokoroOn] = useState(() => isBrowserKokoroEnabled());
  const handleUseBrowserKokoro = () => setKokoroConsentOpen(true);
  const handleRemoveBrowserKokoro = async () => {
    await removeBrowserKokoro();
    setBrowserKokoroOn(false);
    stopPlayback();
  };
  const confirmBrowserKokoro = () => {
    setKokoroConsentOpen(false);
    enableBrowserKokoro();
    setBrowserKokoroOn(true);
    setFallbackNotice(null);
    fellBackFromDemoRef.current = false;
    if (!/^[ab][fm]_/.test(selectedKokoroVoiceRef.current)) {
      selectedKokoroVoiceRef.current = "af_heart";
      setSelectedKokoroVoice("af_heart");
    }
    voiceSourceRef.current = "kokoro";
    setVoiceSource("kokoro");
    stopPlayback();
  };

  // On the web, a sample story offers its recording and the device voices; other text offers Kokoro in the
  // browser and the device voices. Gemini is only offered when Sagia runs on your own computer.
  const webRecording = IS_STATIC_DEMO && demoReady ? getDemoRecording(story.id, story.content) : null;
  const recordedVoiceName = webRecording
    ? ((webRecording.engine === "kokoro" ? KOKORO_VOICES : GEMINI_VOICES).find((v) => v.id === webRecording.voice)?.name ??
      webRecording.voice)
    : "";
  const engineOptions: { id: VoiceEngine; label: string; Icon?: typeof Headphones }[] = IS_STATIC_DEMO
    ? [
        webRecording
          ? { id: webRecording.engine, label: `Recorded: ${recordedVoiceName}`, Icon: Headphones }
          : { id: "kokoro", label: "Kokoro" },
        { id: "device", label: "System voices" },
      ]
    : [
        { id: "kokoro", label: "Kokoro" },
        { id: "gemini", label: "Gemini", Icon: Cloud },
        { id: "device", label: "System voices" },
      ];
  const kokoroLanguageIssue = IS_STATIC_DEMO && !webRecording ? browserKokoroLanguageIssue(story.language) : null;
  const kokoroLanguageHelp = kokoroLanguageIssue === "unknown"
    ? "Choose a story language and save the story to use Kokoro."
    : kokoroLanguageIssue === "unsupported"
      ? "Kokoro in this browser supports English. Choose System voices for other languages."
      : null;
  const recordedVoiceSelected = isRecordedVoiceSelected(webRecording, voiceSource);
  const showVoicePicker = !recordedVoiceSelected && !(voiceSource === "kokoro" && kokoroLanguageIssue);

  const handleVoiceSourceSwitch = (nextSource: VoiceEngine) => {
    if (nextSource === "kokoro" && kokoroLanguageIssue) return;
    if (nextSource === voiceSource) return;
    stopPreview();
    voiceSourceRef.current = nextSource;
    setVoiceSource(nextSource);
    setError(null);
    stopPlayback();
  };

  const handleSelectVoice = (voiceId: string) => {
    const currentId =
      voiceSource === "gemini"
        ? selectedGeminiVoice
        : voiceSource === "kokoro"
          ? selectedKokoroVoice
          : selectedDeviceVoice;
    if (voiceId === currentId) return;

    const wasPlaying = shouldPlayRef.current || isPlaying;
    const resumePos = activeChunkStartRef.current;

    // Update ref synchronously so immediate restart uses the newly selected voice
    if (voiceSource === "gemini") {
      selectedGeminiVoiceRef.current = voiceId;
      setSelectedGeminiVoice(voiceId);
    } else if (voiceSource === "kokoro") {
      selectedKokoroVoiceRef.current = voiceId;
      setSelectedKokoroVoice(voiceId);
    } else {
      selectedDeviceVoiceRef.current = voiceId;
      setSelectedDeviceVoice(voiceId);
    }

    stopPlayback();

    if (wasPlaying && resumePos < storyRef.current.content.length) {
      activeChunkStartRef.current = resumePos;
      activeChunkEndRef.current = resumePos;
      nextBufferPosRef.current = resumePos;
      shouldPlayRef.current = true;
      void generateNextChunk();
    }
  };

  const handleSpeedLiveChange = useCallback((newSpeed: number) => {
    playbackRateRef.current = newSpeed;
    setPlaybackRate(newSpeed);
    if (voiceSourceRef.current === "gemini" && audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  }, []);

  const handleSpeedCommit = useCallback(
    (newSpeed: number) => {
      playbackRateRef.current = newSpeed;
      setPlaybackRate(newSpeed);
      if (voiceSourceRef.current === "gemini" && audioRef.current) {
        audioRef.current.playbackRate = newSpeed;
      } else if (shouldPlayRef.current) {
        // Kokoro & Device TTS synthesize at the requested rate; restart current chunk cleanly
        const pos = activeChunkStartRef.current;
        stopPlayback();
        activeChunkStartRef.current = pos;
        nextBufferPosRef.current = pos;
        shouldPlayRef.current = true;
        void generateNextChunkRef.current();
      }
    },
    [stopPlayback],
  );

  const handleJumpToChapter = (chapter: Chapter) => {
    handleJumpToPosition(chapter.startPos, isPlaying);
  };

  const resolveScrubOffset = (clientX: number): number => {
    const el = scrubberRef.current;
    if (!el || story.content.length === 0) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.floor(ratio * Math.max(0, story.content.length - 1));
  };

  const applyLiveScrub = (rawPos: number, isMove: boolean) => {
    const content = storyRef.current.content;
    if (!content.length) return;
    const pos = Math.max(0, Math.min(content.length - 1, rawPos));
    setScrubPos(pos);

    // Live sentence + word highlight in the reader while dragging (tracks scroll only while scrubbing)
    const sentence = extractSentenceBounds(content, pos);
    const wordHit = extractWordAtOffset(content, pos);
    if (wordHit && wordHit.start >= sentence.start && wordHit.end <= sentence.end) {
      highlightChunk(sentence.start, sentence.end, wordHit.start, wordHit.end, true);
    } else {
      highlightChunk(sentence.start, sentence.end, undefined, undefined, true);
    }

    // Live audio.currentTime scrubbing when dragging within the currently loaded Gemini/Kokoro clip
    const audio = audioRef.current;
    const cStart = activeChunkStartRef.current;
    const cEnd = activeChunkEndRef.current;
    if (
      voiceSourceRef.current !== "device" &&
      audio &&
      activeBlobUrlRef.current &&
      Number.isFinite(audio.duration) &&
      audio.duration > 0 &&
      cEnd > cStart &&
      pos >= cStart &&
      pos <= cEnd
    ) {
      const localRatio = (pos - cStart) / (cEnd - cStart);
      audio.currentTime = Math.max(0, Math.min(audio.duration - 0.05, localRatio * audio.duration));
      scrubbedInsideAudioChunkRef.current = true;
    } else {
      scrubbedInsideAudioChunkRef.current = false;
    }

    // Free, instant throttled word cue while dragging on Device (Offline) TTS
    if (
      isMove &&
      voiceSourceRef.current === "device" &&
      wordHit &&
      wordHit.word !== lastScrubWordRef.current &&
      typeof window !== "undefined" &&
      window.speechSynthesis
    ) {
      const now = Date.now();
      if (now - lastScrubVoiceAtRef.current >= 260) {
        lastScrubVoiceAtRef.current = now;
        lastScrubWordRef.current = wordHit.word;
        window.speechSynthesis.cancel();
        const cue = new SpeechSynthesisUtterance(wordHit.word);
        const voices = speechVoicesRef.current;
        const match =
          voices.find((v) => v.name === selectedDeviceVoiceRef.current) ?? voices[0];
        if (match) cue.voice = match;
        cue.rate = Math.min(2.2, Math.max(1.15, playbackRateRef.current * 1.15));
        cue.volume = 0.7;
        window.speechSynthesis.speak(cue);
      }
    }
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isScrubbingRef.current = true;
    wasPlayingBeforeScrubRef.current = shouldPlayRef.current || isPlaying;
    scrubbedInsideAudioChunkRef.current = false;
    lastScrubWordRef.current = "";

    // Silence ongoing offline speech so live scrubbing feels crisp
    if (voiceSourceRef.current === "device" && typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const pos = resolveScrubOffset(e.clientX);
    applyLiveScrub(pos, false);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    const pos = resolveScrubOffset(e.clientX);
    applyLiveScrub(pos, true);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbingRef.current) return;
    isScrubbingRef.current = false;
    const rawPos = resolveScrubOffset(e.clientX);
    const content = storyRef.current.content;
    const wordHit = extractWordAtOffset(content, rawPos);
    const snappedPos = wordHit ? wordHit.start : rawPos;
    const shouldResume = wasPlayingBeforeScrubRef.current;
    const stayedInsideAudioChunk = scrubbedInsideAudioChunkRef.current;

    setScrubPos(null);

    const activeLoop = loopRangeRef.current;
    if (activeLoop && (snappedPos < activeLoop.start || snappedPos > activeLoop.end)) {
      onClearLoop();
    }

    if (stayedInsideAudioChunk && shouldResume && audioRef.current && !audioRef.current.paused) {
      updateReadPosition(snappedPos);
      return;
    }

    handleJumpToPosition(snappedPos, shouldResume);
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = Math.max(1, Math.floor(story.content.length * 0.05));
    if (e.key === "ArrowRight") {
      e.preventDefault();
      handleSkip(step);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      handleSkip(-step);
    } else if (e.key === "Home") {
      e.preventDefault();
      handleJumpToPosition(0, isPlaying);
    } else if (e.key === "End") {
      e.preventDefault();
      handleJumpToPosition(story.content.length, false);
    }
  };

  const handleAddBookmark = () => {
    const pos = activeChunkStartRef.current;
    if (!story.bookmarks.some((b) => b.pos === pos)) {
      const updated = [...story.bookmarks, { pos, createdAt: Date.now() }].sort(
        (a, b) => a.pos - b.pos,
      );
      onPatchStory(story.id, { bookmarks: updated });
    }
  };

  const handleRemoveBookmark = (pos: number) => {
    onPatchStory(story.id, {
      bookmarks: story.bookmarks.filter((b) => b.pos !== pos),
    });
  };

  const handleRenameBookmark = (pos: number, label: string) => {
    onPatchStory(story.id, {
      bookmarks: story.bookmarks.map((b) =>
        b.pos === pos ? { ...b, label: label || undefined } : b,
      ),
    });
  };

  const handleCycleSleepTimer = useCallback(() => {
    setSleepTimerMode((prev) => {
      const next = SLEEP_MODES[(SLEEP_MODES.indexOf(prev) + 1) % SLEEP_MODES.length];
      if (next === "5m") setSleepRemainingSec(5 * 60);
      else if (next === "15m") setSleepRemainingSec(15 * 60);
      else if (next === "30m") setSleepRemainingSec(30 * 60);
      else setSleepRemainingSec(null);

      sleepStartChapterIdxRef.current =
        next === "chapter" ? (activeChapterRef.current?.index ?? 0) : null;
      return next;
    });
  }, []);

  // Countdown tick for timed sleep timer
  useEffect(() => {
    if (!isPlaying || sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      setSleepTimerMode("off");
      setSleepRemainingSec(null);
      stopPlayback();
      return;
    }
    const id = setTimeout(() => {
      setSleepRemainingSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(id);
  }, [isPlaying, sleepRemainingSec, stopPlayback]);

  // Respond to click-to-seek events from the Follow-Along Reader
  const lastSeekNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!seekRequest || seekRequest.nonce === lastSeekNonceRef.current) return;
    lastSeekNonceRef.current = seekRequest.nonce;
    handleJumpToPosition(seekRequest.pos, true);
  }, [seekRequest, handleJumpToPosition]);

  // Immediately begin playing when user triggers a sentence loop from context menu
  const prevLoopRef = useRef<LoopRange | null>(null);
  useEffect(() => {
    if (
      loopRange &&
      (prevLoopRef.current?.start !== loopRange.start ||
        prevLoopRef.current?.end !== loopRange.end)
    ) {
      prevLoopRef.current = loopRange;
      handleJumpToPosition(loopRange.start, true);
    } else if (!loopRange) {
      prevLoopRef.current = null;
    }
  }, [loopRange, handleJumpToPosition]);

  // Global keyboard shortcuts (automatically ignored when typing in inputs/textarea/select)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === "Space") {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === "ArrowLeft" && e.shiftKey) {
        e.preventDefault();
        const cur = activeChapterRef.current;
        if (cur && cur.index > 0) {
          handleJumpToPosition(chaptersRef.current[cur.index - 1].startPos, shouldPlayRef.current);
        }
      } else if (e.key === "ArrowRight" && e.shiftKey) {
        e.preventDefault();
        const cur = activeChapterRef.current;
        if (cur && cur.index < chaptersRef.current.length - 1) {
          handleJumpToPosition(chaptersRef.current[cur.index + 1].startPos, shouldPlayRef.current);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSkip(-150);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSkip(150);
      } else if (e.key === "[" || e.key === "]") {
        e.preventDefault();
        const delta = e.key === "]" ? 0.1 : -0.1;
        const nextSpeed = Math.max(
          0.5,
          Math.min(2.5, Number((Math.round((playbackRateRef.current + delta) * 20) / 20).toFixed(2))),
        );
        if (nextSpeed !== playbackRateRef.current) {
          handleSpeedCommit(nextSpeed);
        }
      } else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        const pos = activeChunkStartRef.current;
        const current = storyRef.current;
        if (!current.bookmarks.some((b) => b.pos === pos)) {
          const updated = [...current.bookmarks, { pos, createdAt: Date.now() }].sort(
            (a, b) => a.pos - b.pos,
          );
          onPatchStoryRef.current(current.id, { bookmarks: updated });
        }
      } else if (e.key.toLowerCase() === "h") {
        e.preventDefault();
        const order: HighlightMode[] = ["word", "sentence", "off"];
        const next = order[(order.indexOf(highlightMode) + 1) % order.length];
        onChangeHighlightMode(next);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    handleJumpToPosition,
    handleSkip,
    handleSpeedCommit,
    handleTogglePlay,
    highlightMode,
    onChangeHighlightMode,
  ]);

  const handleUpdateStoryLexicon = (next: Record<string, string>) => {
    onPatchStory(story.id, {
      lexicon: Object.keys(next).length > 0 ? next : undefined,
    });
  };

  const handleUpdateGlobalLexicon = (next: Record<string, string>) => {
    setGlobalLexicon(next);
    saveGlobalLexicon(next);
  };

  const speakWithDevice = (spokenText: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    if (IS_STATIC_DEMO && !languageTag(story.language)) {
      setError("Choose a story language and save the story before playing.");
      return;
    }
    const u = new SpeechSynthesisUtterance(spokenText);
    const match = deviceVoiceFor(speechVoicesRef.current, selectedDeviceVoiceRef.current, story.language);
    if (languageTag(story.language) && !match) {
      setError(`No device voice is available for ${story.language}. Check your device voices and try again.`);
      return;
    }
    if (match) u.voice = match;
    const tag = languageTag(story.language);
    if (tag) u.lang = match?.lang ?? tag;
    u.rate = playbackRateRef.current;
    window.speechSynthesis.speak(u);
  };

  // In a recorded story, a tapped word plays from the recording in the narrator's voice.
  const playWordFromRecording = async (pos: number): Promise<boolean> => {
    const rec = getDemoRecording(story.id, story.content);
    if (!rec || voiceSourceRef.current !== rec.engine) return false;
    const chunk = demoChunkAt(story.id, story.content, rec.engine, rec.voice, pos);
    if (!chunk) return false;
    const key = await hashCacheKey(rec.engine, rec.voice, 1, sanitizeTtsText(chunk.text));
    const blob = await fetchDemoAudio(key).catch(() => null);
    if (!blob) return false;
    const offset = pos - chunk.startPos;
    const measured = measuredWordTimeline(chunk.text, demoWordTimes(story.id, story.content, chunk.startPos));
    const word = (measured ?? estimateWordTimeline(chunk.text)).find((w) => offset >= w.start && offset < w.end);
    if (!word) return false;
    const url = URL.createObjectURL(blob);
    previewBlobUrlRef.current = url;
    const a = new Audio(url);
    previewAudioRef.current = a;
    await new Promise<void>((resolve) => {
      a.onloadedmetadata = () => resolve();
      a.onerror = () => resolve();
    });
    if (!Number.isFinite(a.duration) || a.duration <= 0) return false;
    const scale = measured ? 1 : a.duration;
    const start = Math.max(0, word.from * scale - 0.04);
    const end = Math.min(a.duration, word.to * scale + 0.08);
    a.currentTime = start;
    a.ontimeupdate = () => {
      if (a.currentTime >= end) stopPreview();
    };
    a.onended = () => stopPreview();
    await a.play().catch(() => stopPreview());
    window.setTimeout(() => {
      if (previewAudioRef.current === a) stopPreview();
    }, ((end - start) * 1000) / (a.playbackRate || 1) + 40);
    return true;
  };

  const handleTestPronunciation = (spokenText: string, pos?: number) => {
    stopPreview();
    if (typeof pos === "number" && getDemoRecording(story.id, story.content)) {
      if (isPlaying) stopPlayback();
      void playWordFromRecording(pos).then((played) => {
        if (!played) speakWithDevice(spokenText);
      });
      return;
    }
    // The web build has recordings of whole stories only, so other single words use the device voice.
    if (voiceSource === "device" || IS_STATIC_DEMO) {
      speakWithDevice(spokenText);
      return;
    }

    const controller = new AbortController();
    previewAbortRef.current = controller;
    const voiceId = voiceSource === "kokoro" ? selectedKokoroVoice : selectedGeminiVoice;
    void (voiceSource === "kokoro"
      ? generateKokoroTTS(spokenText, voiceId, playbackRate, controller.signal)
      : generateGeminiTTS(spokenText, voiceId, controller.signal)
    )
      .then(async (res) => {
        if (controller.signal.aborted || !res) return;
        if (!res.fromCache && res.tokenCount > 0) onTokenUsage(res.tokenCount);
        const url = URL.createObjectURL(res.blob);
        previewBlobUrlRef.current = url;
        const a = new Audio(url);
        previewAudioRef.current = a;
        a.onended = () => stopPreview();
        await a.play();
      })
      .catch((err) => {
        if (!isAbortError(err)) {
          setError(err instanceof Error ? err.message : "Could not preview pronunciation.");
        }
      });
  };

  // Pronounce individual words requested from the Glossary or Dictionary lookup card
  const lastSpeakNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!speakRequest || speakRequest.nonce === lastSpeakNonceRef.current) return;
    lastSpeakNonceRef.current = speakRequest.nonce;
    handleTestPronunciation(speakRequest.word, speakRequest.pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakRequest]);

  const handleRerenderFlagged = async (chunk: FlaggedChunk) => {
    if (voiceSource === "device") return;
    setRerenderingId(chunk.id);
    setError(null);
    try {
      await invalidateCachedChunk(chunk.id);
      const result =
        voiceSource === "kokoro"
          ? await generateKokoroTTS(
              chunk.resolvedText,
              selectedKokoroVoice,
              playbackRate,
              undefined,
              true,
            )
          : await generateGeminiTTS(chunk.resolvedText, selectedGeminiVoice, undefined, true);

      if (result) {
        if (result.tokenCount > 0) onTokenUsage(result.tokenCount);
        void refreshCacheStats();
        const issues = await analyzeWavQuality(
          result.blob,
          chunk.resolvedText,
          voiceSource === "kokoro" ? playbackRate : 1,
        );
        setFlaggedChunks((prev) =>
          issues.length === 0
            ? prev.filter((f) => f.id !== chunk.id)
            : prev.map((f) => (f.id === chunk.id ? { ...f, issues } : f)),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to re-render chunk.");
    } finally {
      setRerenderingId(null);
    }
  };

  const handleClearCache = async () => {
    await clearAllAudioCache();
    setCacheStats({ count: 0, totalBytes: 0 });
  };

  const handleExportWav = async () => {
    if (voiceSource === "device" || exportProgress) return;
    setError(null);

    const allChunks: TextChunk[] = [];
    let cursor = 0;
    let first = true;
    while (cursor < story.content.length) {
      const next = getNextTextChunk(story.content, cursor, first);
      if (!next) break;
      allChunks.push(next);
      cursor = next.endPos;
      first = false;
    }
    if (allChunks.length === 0) return;

    const controller = new AbortController();
    exportAbortRef.current = controller;
    const releaseWakeLock = await acquireWakeLock();
    setExportProgress({ current: 0, total: allChunks.length });

    try {
      const blobs: Blob[] = [];
      for (let i = 0; i < allChunks.length; i++) {
        if (controller.signal.aborted) return;
        const resolved = applyPronunciationLexicon(allChunks[i].text, mergedLexiconRef.current);
        const res =
          voiceSource === "kokoro"
            ? await generateKokoroTTS(resolved, selectedKokoroVoice, playbackRate, controller.signal)
            : await generateGeminiTTS(resolved, selectedGeminiVoice, controller.signal);

        if (controller.signal.aborted) return;
        if (res) {
          if (!res.fromCache && res.tokenCount > 0) onTokenUsage(res.tokenCount);
          blobs.push(await toWav(res.blob));
        }
        setExportProgress({ current: i + 1, total: allChunks.length });
      }

      const combined = await stitchWavBlobs(blobs, 220);
      triggerBlobDownload(combined, `${sanitizeFilename(story.title)}.wav`);
      void refreshCacheStats();
    } catch (err) {
      if (!isAbortError(err)) {
        setError(err instanceof Error ? err.message : "Audio export failed.");
      }
    } finally {
      exportAbortRef.current = null;
      setExportProgress(null);
      await releaseWakeLock();
    }
  };

  const activeGroups =
    voiceSource === "gemini"
      ? geminiGroups
      : voiceSource === "kokoro"
        ? IS_STATIC_DEMO
          ? kokoroGroups.filter((g) => g.voices.some((v) => /^[ab][fm]_/.test(v.id)))
          : kokoroGroups
        : deviceGroups;

  const activeVoiceId =
    voiceSource === "gemini"
      ? selectedGeminiVoice
      : voiceSource === "kokoro"
        ? selectedKokoroVoice
        : selectedDeviceVoice;

  const isInitialBuffering = isLoading && !isPlaying;
  const remainingLabel = formatRemainingTime(story.content.length - currentPos, playbackRate);
  const hasDrawerBadge =
    sleepTimerMode !== "off" ||
    flaggedChunks.length > 0 ||
    (voiceSource === "kokoro" && Boolean(kokoroStatus) && !kokoroStatus!.reachable);

  const engineShortLabel =
    voiceSource === "gemini" ? "Gemini" : voiceSource === "kokoro" ? "Kokoro" : "Offline";

  return (
    <>
      <audio ref={audioRef} onEnded={handleAudioEnded} className="hidden" />

      {/* Subtle backdrop scrim when expanded on small viewports */}
      {dockExpanded && (
        <div
          aria-hidden="true"
          onClick={() => setDockExpanded(false)}
          className="fixed inset-0 z-30 bg-black/15 backdrop-blur-[1px] sm:bg-transparent sm:backdrop-blur-none sm:pointer-events-none"
        />
      )}

      {/* Floating Bottom Player Dock */}
      <motion.aside
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Audio narration player"
        className="fixed bottom-3 sm:bottom-4 inset-x-0 z-40 px-2.5 sm:px-5 pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-4xl flex flex-col gap-2">
          {/* Active sentence loop pill */}
          <AnimatePresence>
            {loopRange && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                className="mx-auto flex items-center gap-2 bg-accent-lime px-3.5 py-1.5 rounded-full shadow-lg text-xs font-medium max-w-md"
              >
                <Repeat size={12} className="shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Looping: &ldquo;{loopRange.text.slice(0, 48)}
                  {loopRange.text.length > 48 ? "…" : ""}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={onClearLoop}
                  aria-label="Stop looping sentence"
                  className="p-0.5 rounded-full hover:bg-black/15 cursor-pointer shrink-0"
                >
                  <X size={12} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!browserKokoro.ready && browserKokoro.total > 0 && !browserKokoro.error && (
            <div
              role="status"
              className="mx-auto w-full max-w-xl text-xs text-text-burgundy bg-surface-high/95 backdrop-blur-md border border-text-burgundy/10 rounded-2xl px-3.5 py-2 shadow-lg"
            >
              Downloading Kokoro to this browser: {Math.round((browserKokoro.loaded / browserKokoro.total) * 100)}%
            </div>
          )}
          {/* Compact floating alert strip if collapsed and an error / quota switch happens */}
          {!dockExpanded && (error || fallbackNotice) && (
            <div className="mx-auto w-full max-w-xl animate-slideUp">
              {error ? (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-2 text-xs text-red-600 bg-red-50/95 backdrop-blur-md border border-red-200/70 rounded-2xl px-3.5 py-2 shadow-lg"
                >
                  <span className="truncate">{error}</span>
                  <button
                    type="button"
                    onClick={() => setError(null)}
                    aria-label="Dismiss error"
                    className="p-0.5 rounded hover:bg-red-100 cursor-pointer shrink-0"
                  >
                    <X size={13} />
                  </button>
                </div>
              ) : (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 text-xs text-amber-900 bg-amber-50/95 backdrop-blur-md border border-amber-200/70 rounded-2xl px-3.5 py-2 shadow-lg"
                >
                  <span className="truncate">{fallbackNotice?.short}</span>
                  {fallbackNotice?.offerBrowserKokoro && (
                    <button
                      type="button"
                      onClick={handleUseBrowserKokoro}
                      title={`Downloads the Kokoro model once, about ${BROWSER_KOKORO_DOWNLOAD_MB} MB. English voices only.`}
                      className="shrink-0 underline font-semibold cursor-pointer"
                    >
                      Use Kokoro in This Browser
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFallbackNotice(null)}
                    aria-label="Dismiss quota notice"
                    className="p-0.5 rounded hover:bg-amber-100 cursor-pointer shrink-0"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Main Material 3 Expressive Floating Dock Shell */}
          <div className="sagia-floating-dock rounded-[28px] sm:rounded-[32px] overflow-visible">
            {/* Expandable Full Controls Sheet (Voice Engine, Chapters, Tools, Bookmarks) */}
            <AnimatePresence initial={false}>
              {dockExpanded && (
                <motion.div
                  key="dock-controls-sheet"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden rounded-t-[28px] sm:rounded-t-[32px]"
                >
                  <div className="border-b border-text-burgundy/8 px-3.5 sm:px-6 pt-4 pb-4 max-h-[64vh] overflow-y-auto flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                    <p className="order-last w-full text-xs text-text-burgundy/65 leading-snug flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>
                        {recordedVoiceSelected
                          ? `This story was recorded in advance with the voice ${recordedVoiceName}, so it plays right away.`
                          : ENGINE_CAPTION[voiceSource](false)}
                      </span>
                      {IS_STATIC_DEMO && voiceSource === "kokoro" && browserKokoroOn && (
                        <button type="button" onClick={() => void handleRemoveBrowserKokoro()} className="underline font-medium cursor-pointer">
                          Remove Kokoro from This Browser
                        </button>
                      )}
                    </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="flex items-center gap-0.5 bg-surface-gray p-0.5 rounded-xl border border-text-burgundy/8"
                      role="group"
                      aria-label="Voice engine"
                    >
                      {engineOptions.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleVoiceSourceSwitch(opt.id)}
                          disabled={opt.id === "kokoro" && Boolean(kokoroLanguageIssue)}
                          aria-describedby={opt.id === "kokoro" && kokoroLanguageIssue ? "kokoro-language-help" : undefined}
                          aria-pressed={voiceSource === opt.id}
                          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            voiceSource === opt.id
                              ? "bg-white text-text-burgundy shadow-xs"
                              : "text-text-burgundy/60 hover:text-text-burgundy"
                          }`}
                        >
                          {opt.Icon && <opt.Icon size={13} aria-hidden="true" />}
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {kokoroLanguageHelp && <p id="kokoro-language-help" className="w-full text-xs text-text-burgundy/75">{kokoroLanguageHelp}</p>}
                    {IS_STATIC_DEMO && voiceSource === "device" && languageTag(story.language) && speechSynthesisVoices.length > 0 && !deviceVoiceFor(speechSynthesisVoices, selectedDeviceVoice, story.language) && (
                      <p role="status" className="w-full text-xs text-text-burgundy/75">
                        No device voice is available for {story.language}. Check your device voices and try again.
                      </p>
                    )}

                    <div className={showVoicePicker ? "md:hidden" : "hidden"}>
                      <VoicePicker
                        engine={voiceSource}
                        groups={activeGroups}
                        selectedId={activeVoiceId}
                        onSelect={handleSelectVoice}
                        favoriteIds={favoriteIdsForEngine}
                        onToggleFavorite={handleToggleFavoriteVoice}
                        onPreview={handlePreviewVoice}
                        previewingId={previewingId}
                        previewLoadingId={previewLoadingId}
                        onStopPreview={stopPreview}
                        placeholder="Default Voice"
                        dropDirection="down"
                        compact
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddBookmark}
                      aria-label="Add bookmark at current position"
                      className="sm:hidden h-8 px-2.5 rounded-full bg-surface-gray hover:bg-primary-container text-text-burgundy text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <BookmarkPlus size={14} className="text-accent-lavender" aria-hidden="true" />
                      <span>Bookmark</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDockExpanded(false)}
                    aria-label="Collapse player controls"
                    title="Collapse player panel"
                    className="hidden sm:inline-flex p-1.5 rounded-full text-text-burgundy/60 hover:text-text-burgundy hover:bg-surface-gray transition-colors cursor-pointer"
                  >
                    <ChevronUp size={16} className="rotate-180" />
                  </button>
                </div>

                {voiceSource === "kokoro" && kokoroStatus && !kokoroStatus.reachable && (
                  <div
                    role="status"
                    className="bg-bg-beige/80 border border-text-burgundy/10 rounded-2xl p-3.5 flex flex-col gap-2 text-xs text-text-burgundy animate-fadeIn"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {kokoroStatus.configured
                          ? "Kokoro server not reachable"
                          : "Connect a Kokoro-82M server"}
                      </span>
                      <button
                        type="button"
                        onClick={() => void refreshKokoroStatus()}
                        disabled={checkingKokoro}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-surface-gray border border-text-burgundy/10 font-medium transition-colors disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw size={11} className={checkingKokoro ? "animate-spin" : ""} />
                        <span>{checkingKokoro ? "Checking…" : "Retry"}</span>
                      </button>
                    </div>
                    <p className="opacity-80 leading-relaxed">
                      Start a Kokoro server on this computer, then press Retry. Sagia looks for it at{" "}
                      <code className="bg-white px-1.5 py-0.5 rounded font-mono text-[11px]">
                        KOKORO_BASE_URL
                      </code>{" "}
                      in your{" "}
                      <code className="bg-white px-1 py-0.5 rounded font-mono text-[11px]">.env</code>{" "}
                      file.
                    </p>
                    <div className="bg-white/90 border border-text-burgundy/8 rounded-xl p-2.5 font-mono text-[11px] flex flex-col gap-1 overflow-x-auto">
                      <span># Mac with Apple Silicon (fastest, uses the GPU):</span>
                      <span className="text-text-burgundy-light">npm run kokoro</span>
                      <span className="mt-1"># Any computer with Docker:</span>
                      <span className="text-text-burgundy-light">docker compose up</span>
                    </div>
                  </div>
                )}

                {fallbackNotice && (
                  <div
                    role="status"
                    className="bg-amber-50 border border-amber-200/50 rounded-2xl p-3 flex flex-col gap-1 text-amber-900 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{fallbackNotice.title}</span>
                      <button
                        type="button"
                        onClick={() => setFallbackNotice(null)}
                        aria-label="Dismiss quota notice"
                        className="text-amber-600 hover:text-amber-800 p-1 rounded-lg hover:bg-amber-100 cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    </div>
                    <p className="text-amber-800/90">{fallbackNotice.body}</p>
                    {fallbackNotice.offerBrowserKokoro && (
                      <button
                        type="button"
                        onClick={handleUseBrowserKokoro}
                        className="self-start mt-1 px-3 py-1.5 rounded-full bg-white border border-amber-300 font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                      >
                        Use Kokoro in This Browser
                      </button>
                    )}
                    {fallbackNotice.offerBrowserKokoro && (
                      <p className="text-amber-800/80">
                        Your browser downloads the Kokoro model once, about {BROWSER_KOKORO_DOWNLOAD_MB} MB, from Hugging Face.
                        English voices only. Your text stays on this device.
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="text-red-600 bg-red-50 border border-red-200/60 rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2"
                  >
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={() => setError(null)}
                      aria-label="Dismiss error"
                      className="p-0.5 rounded hover:bg-red-100 cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                <ChapterBar
                  chapters={chapters}
                  content={story.content}
                  activeChapter={activeChapter}
                  onJumpToChapter={handleJumpToChapter}
                />

                <AudioToolsBar
                  voiceSource={voiceSource}
                  highlightMode={highlightMode}
                  wordClickMode={wordClickMode}
                  sleepTimerMode={sleepTimerMode}
                  sleepRemainingSec={sleepRemainingSec}
                  lexiconCount={Object.keys(mergedLexicon).length}
                  glossaryCount={story.glossary?.length ?? 0}
                  cacheStats={cacheStats}
                  exportProgress={exportProgress}
                  flaggedChunks={flaggedChunks}
                  showReview={showReview}
                  rerenderingId={rerenderingId}
                  onChangeHighlightMode={onChangeHighlightMode}
                  onChangeWordClickMode={onChangeWordClickMode}
                  onCycleSleepTimer={handleCycleSleepTimer}
                  onOpenPronunciation={() => setShowPronunciation(true)}
                  onOpenGlossary={onOpenGlossary}
                  onExportWav={() => void handleExportWav()}
                  onCancelExport={() => exportAbortRef.current?.abort()}
                  onClearCache={() => void handleClearCache()}
                  onToggleReview={() => setShowReview((prev) => !prev)}
                  onJumpToFlagged={(pos) => handleJumpToPosition(pos, true)}
                  onRerenderFlagged={(chunk) => void handleRerenderFlagged(chunk)}
                  onDismissFlagged={(id) =>
                    setFlaggedChunks((prev) => prev.filter((item) => item.id !== id))
                  }
                />

                <BookmarkList
                  bookmarks={story.bookmarks}
                  content={story.content}
                  chapters={chapters}
                  onJump={(pos) => handleJumpToPosition(pos, true)}
                  onRemove={handleRemoveBookmark}
                  onRename={handleRenameBookmark}
                />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Slim Interactive Top Scrubber Bar (press & drag to scrub sentence, word & audio) */}
            <div className="relative px-4 sm:px-5 pt-1.5">
              {/* Floating scrub preview bubble while dragging */}
              <AnimatePresence>
                {scrubPos !== null && scrubPreview && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.12 }}
                    aria-hidden="true"
                    className="absolute bottom-full mb-2 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:max-w-md pointer-events-none z-50 bg-text-burgundy text-bg-beige rounded-2xl px-3.5 py-2 shadow-xl flex flex-col gap-0.5"
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] font-mono tabular-nums opacity-80">
                      <span>
                        {Math.round(progress)}% ·{" "}
                        {formatRemainingTime(story.content.length - displayPos, playbackRate)}
                      </span>
                      {activeChapter && chapters.length > 1 && (
                        <span className="font-sans truncate max-w-[160px]">
                          {activeChapter.title}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-serif line-clamp-2 leading-snug">
                      {scrubPreview.word ? (
                        <>
                          <span className="font-semibold underline decoration-accent-lime underline-offset-2 mr-1.5">
                            {scrubPreview.word}
                          </span>
                          <span className="opacity-80">
                            &ldquo;{scrubPreview.sentence.slice(0, 95)}
                            {scrubPreview.sentence.length > 95 ? "…" : ""}&rdquo;
                          </span>
                        </>
                      ) : (
                        <>
                          &ldquo;{scrubPreview.sentence.slice(0, 100)}
                          {scrubPreview.sentence.length > 100 ? "…" : ""}&rdquo;
                        </>
                      )}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>

              <div
                ref={scrubberRef}
                role="slider"
                tabIndex={0}
                aria-label="Story playback position — click or drag to scrub"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                onPointerDown={handleScrubPointerDown}
                onPointerMove={handleScrubPointerMove}
                onPointerUp={handleScrubPointerUp}
                onPointerCancel={handleScrubPointerUp}
                onKeyDown={handleSeekKeyDown}
                title={`Click or drag to scrub (${Math.round(progress)}% · ${remainingLabel})`}
                className="relative py-2 -my-1 cursor-pointer group select-none touch-none focus:outline-none"
              >
                <div
                  className={`relative bg-surface-high rounded-full transition-all group-focus:ring-2 group-focus:ring-accent-coral/50 ${
                    scrubPos !== null ? "h-2.5" : "h-1.5 group-hover:h-2 group-focus:h-2"
                  }`}
                >
                  <div
                    className={`absolute top-0 left-0 h-full bg-accent-coral rounded-full pointer-events-none ${
                      scrubPos !== null ? "" : "transition-all duration-150"
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                  {chapters.length > 1 &&
                    chapters.slice(1).map((ch) => {
                      const tickPct = (ch.startPos / Math.max(1, story.content.length)) * 100;
                      return (
                        <span
                          key={ch.index}
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-card-bg/85 pointer-events-none"
                          style={{ left: `${tickPct}%` }}
                        />
                      );
                    })}
                  {/* M3 Expressive vertical pill scrubber handle */}
                  <div
                    className={`absolute top-0 left-0 w-full h-full transition-opacity pointer-events-none ${
                      scrubPos !== null
                        ? "opacity-100"
                        : "opacity-80 group-hover:opacity-100 group-focus:opacity-100"
                    }`}
                  >
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 bg-accent-coral rounded-full shadow-sm ring-2 ring-card-bg transition-all ${
                        scrubPos !== null ? "w-[4px] h-5" : "w-[3px] h-3.5 group-hover:h-4"
                      }`}
                      style={{ left: `calc(${progress}% - ${scrubPos !== null ? 2 : 1.5}px)` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Compact 3-Zone Floating Bar */}
            <div className="px-2.5 sm:px-5 py-2 sm:py-3 grid grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-3">
              {/* Left: Now Playing Info */}
              <button
                type="button"
                onClick={() => setDockExpanded((prev) => !prev)}
                className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left group cursor-pointer focus:outline-none"
                title={dockExpanded ? "Collapse audio tools" : "Expand voice engine, chapters, highlight & bookmarks"}
              >
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center transition-[background-color,border-radius] duration-300 ${
                    isPlaying
                      ? "rounded-[14px] bg-coral-container text-on-coral-container"
                      : "rounded-full bg-primary-container/75 text-on-primary-container group-hover:bg-primary-container"
                  }`}
                >
                  {isInitialBuffering || isBuffering ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : isPlaying ? (
                    <span className="flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
                      <span className="w-[2.5px] h-full rounded-full bg-on-coral-container sagia-eq-bar" />
                      <span
                        className="w-[2.5px] h-full rounded-full bg-on-coral-container sagia-eq-bar"
                        style={{ animationDelay: "0.2s" }}
                      />
                      <span
                        className="w-[2.5px] h-full rounded-full bg-on-coral-container sagia-eq-bar"
                        style={{ animationDelay: "0.4s" }}
                      />
                    </span>
                  ) : (
                    <Headphones size={16} aria-hidden="true" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-serif font-semibold text-text-burgundy truncate leading-tight">
                    {story.title}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-text-burgundy/60 truncate flex items-center gap-1.5 mt-0.5">
                    {isInitialBuffering ? (
                      <span className="text-accent-lime font-medium">Buffering…</span>
                    ) : isBuffering ? (
                      <span className="text-accent-lime font-medium">Buffering next…</span>
                    ) : (
                      <>
                        <span className="font-sans tabular-nums shrink-0">{remainingLabel}</span>
                        <span className="opacity-40 hidden sm:inline">·</span>
                        <span className="truncate hidden sm:inline">
                          {activeChapter && chapters.length > 1
                            ? activeChapter.title
                            : engineShortLabel}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </button>

              {/* Center: Material 3 Expressive Transport Controls */}
              <div className="sagia-transport flex items-center justify-center gap-1 sm:gap-2.5">
                {isBuffering && (
                  <button
                    type="button"
                    onClick={stopPlayback}
                    title="Cancel buffering"
                    className="hidden sm:inline-flex text-[10px] font-semibold px-2.5 py-1 rounded-full bg-surface-gray text-text-burgundy/75 hover:text-text-burgundy cursor-pointer"
                  >
                    Cancel
                  </button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9, rotate: -14 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  onClick={() => handleSkip(-150)}
                  aria-label="Skip backward 10 seconds"
                  title="Skip backward ~10s (←)"
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-[0.96] dark:hover:brightness-110 flex items-center justify-center transition-[filter,background-color] cursor-pointer shrink-0"
                >
                  <Replay10Icon className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px]" />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.035 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ type: "spring", stiffness: 480, damping: 25 }}
                  onClick={handleTogglePlay}
                  disabled={isInitialBuffering}
                  aria-label={
                    isInitialBuffering
                      ? "Buffering audio"
                      : isPlaying
                        ? "Pause narration"
                        : "Play narration"
                  }
                  title={isPlaying ? "Pause (Space)" : "Play (Space)"}
                  className={`h-10 sm:h-12 w-13 sm:w-[74px] bg-accent-coral hover:bg-[var(--sagia-coral-hover)] text-[var(--sagia-on-coral)] flex items-center justify-center transition-[border-radius,background-color] duration-300 disabled:opacity-50 shadow-sm cursor-pointer shrink-0 ${
                    isPlaying ? "rounded-[16px] sm:rounded-[18px]" : "rounded-full"
                  }`}
                >
                  {isInitialBuffering ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : isPlaying ? (
                    <Pause size={18} className="fill-current" />
                  ) : (
                    <Play size={18} className="ml-0.5 fill-current" />
                  )}
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.9, rotate: 14 }}
                  transition={{ type: "spring", stiffness: 520, damping: 24 }}
                  onClick={() => handleSkip(150)}
                  aria-label="Skip forward 10 seconds"
                  title="Skip forward ~10s (→)"
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-secondary-container text-on-secondary-container hover:brightness-[0.96] dark:hover:brightness-110 flex items-center justify-center transition-[filter,background-color] cursor-pointer shrink-0"
                >
                  <Forward10Icon className="w-[19px] h-[19px] sm:w-[22px] sm:h-[22px]" />
                </motion.button>
              </div>

              {/* Right: Voice Picker, Speed, Bookmark & Expand Drawer */}
              <div className="flex items-center justify-end gap-1.5">
                {recordedVoiceSelected && (
                  <span
                    title="This story was recorded in advance"
                    className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-gray text-sm font-medium text-text-burgundy"
                  >
                    <Headphones size={14} className="text-text-burgundy/60" aria-hidden="true" />
                    Recorded: {recordedVoiceName}
                  </span>
                )}
                <div className={showVoicePicker ? "hidden md:block" : "hidden"}>
                  <VoicePicker
                    engine={voiceSource}
                    groups={activeGroups}
                    selectedId={activeVoiceId}
                    onSelect={handleSelectVoice}
                    favoriteIds={favoriteIdsForEngine}
                    onToggleFavorite={handleToggleFavoriteVoice}
                    onPreview={handlePreviewVoice}
                    previewingId={previewingId}
                    previewLoadingId={previewLoadingId}
                    onStopPreview={stopPreview}
                    placeholder="Voice"
                    dropDirection="up"
                    compact
                  />
                </div>

                <SpeedSliderPopover
                  value={playbackRate}
                  onChange={handleSpeedLiveChange}
                  onCommit={handleSpeedCommit}
                />

                <button
                  type="button"
                  onClick={handleAddBookmark}
                  aria-label="Add bookmark at current position"
                  title="Save bookmark at current position (B)"
                  className="hidden sm:flex h-8 w-8 rounded-full bg-surface-gray hover:bg-surface-gray/80 items-center justify-center text-text-burgundy/80 hover:text-text-burgundy transition-colors cursor-pointer shrink-0"
                >
                  <BookmarkPlus size={15} className="text-accent-lavender" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setDockExpanded((prev) => !prev)}
                  aria-expanded={dockExpanded}
                  aria-label={dockExpanded ? "Hide narrator controls" : "Show narrator controls"}
                  title={
                    dockExpanded
                      ? "Hide controls"
                      : "Open engine, chapters, highlight mode, glossary, sleep timer & bookmarks"
                  }
                  className={`relative h-8 px-2.5 rounded-full flex items-center gap-1 text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    dockExpanded
                      ? "bg-text-burgundy text-bg-beige"
                      : "bg-surface-gray hover:bg-surface-gray/80 text-text-burgundy"
                  }`}
                >
                  <SlidersHorizontal size={13} aria-hidden="true" />
                  <ChevronUp
                    size={13}
                    className={`transition-transform duration-200 ${dockExpanded ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                  {hasDrawerBadge && !dockExpanded && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-accent-lime ring-2 ring-white"
                    />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>

      <AnimatePresence>
        {kokoroConsentOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 sm:p-6"
            onClick={() => setKokoroConsentOpen(false)}
          >
            <motion.div
              initial={{ y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="kokoro-consent-title"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.key === "Escape" && setKokoroConsentOpen(false)}
              className="w-full max-w-md bg-card-bg rounded-[28px] shadow-2xl p-6 flex flex-col gap-4 text-text-burgundy"
            >
              <h2 id="kokoro-consent-title" className="text-lg font-semibold">
                Download Kokoro to This Browser?
              </h2>
              <p className="text-sm leading-relaxed text-text-burgundy/80">
                Kokoro is an open voice model. Your browser downloads it once from Hugging Face, about{" "}
                {BROWSER_KOKORO_DOWNLOAD_MB} MB, and keeps it to read your English text. Your text stays on this device.
              </p>
              <p className="text-sm leading-relaxed text-text-burgundy/80">
                To remove it, choose Remove Kokoro from This Browser in the voice settings, or clear this site&apos;s data
                in your browser.
              </p>
              <a
                href="https://github.com/lightsabersX2/sagia-narrate#kokoro-in-your-browser"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium underline self-start"
              >
                Read more about Kokoro
              </a>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setKokoroConsentOpen(false)}
                  className="flex-1 min-h-11 rounded-full border border-text-burgundy/15 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={confirmBrowserKokoro}
                  className="flex-1 min-h-11 rounded-full bg-text-burgundy text-bg-beige text-sm font-semibold cursor-pointer"
                >
                  Download
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PronunciationSheet
        open={showPronunciation}
        storyTitle={story.title}
        storyContent={story.content}
        storyLexicon={story.lexicon ?? {}}
        globalLexicon={globalLexicon}
        onUpdateStoryLexicon={handleUpdateStoryLexicon}
        onUpdateGlobalLexicon={handleUpdateGlobalLexicon}
        onTestWord={handleTestPronunciation}
        lockedReason={
          isRecordedOnWeb
            ? "This story plays a recording made in advance, so pronunciation changes cannot change it. Your rules work for stories you add yourself."
            : undefined
        }
        onClose={() => setShowPronunciation(false)}
      />
    </>
  );
}
