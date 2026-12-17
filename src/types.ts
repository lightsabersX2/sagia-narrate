export interface BookmarkItem {
  pos: number;
  createdAt: number;
  label?: string;
}

export interface GlossaryEntry {
  id: string;
  word: string;
  definition: string;
  phonetic?: string;
  partOfSpeech?: string;
  contextSentence?: string;
  addedAt: number;
  learned: boolean;
  /** Spaced-repetition ladder step: 0=10m, 1=1d, 2=3d, 3=7d, 4=14d, 5=30d */
  srsStep: number;
  nextReviewAt?: number;
  lastReviewedAt?: number;
}

export interface LoopRange {
  start: number;
  end: number;
  text: string;
}

export interface Story {
  id: string;
  title: string;
  author?: string;
  language?: string;
  content: string;
  importedHeadingTitles?: string[];
  lastReadPosition?: number;
  lastPlayedAt?: number;
  createdAt?: number;
  bookmarks: BookmarkItem[];
  lexicon?: Record<string, string>;
  glossary?: GlossaryEntry[];
  updatedAt: number;
}

export interface VoiceOption {
  id: string;
  name: string;
  provider: "gemini";
}

export type ReaderFont = "sans" | "serif" | "mono";
export type ThemeMode = "light" | "dark";
export type HighlightMode = "off" | "word" | "sentence";
export type WordClickMode = "jump" | "pronounce";
export type LibrarySortMode = "lastPlayed" | "added" | "alphabetical";

export type ThemePresetId =
  | "serafina"
  | "plum-mono"
  | "honey"
  | "cobalt-citrus"
  | "iris-lime"
  | "clay";

export interface ReadingPrefs {
  theme: ThemeMode;
  palette?: ThemePresetId;
  font: ReaderFont;
  fontSize: number; // px, 14..26
  highlightMode: HighlightMode;
  wordClickMode: WordClickMode;
  spacedRepetition: boolean;
  libraryOpen: boolean;
}

export interface ActiveHighlight {
  chunkStart: number;
  chunkEnd: number;
  wordStart?: number;
  wordEnd?: number;
  isScrubbing?: boolean;
}

export type VoiceEngineId = "gemini" | "kokoro" | "device";

export interface VoicePrefs {
  voiceSource: VoiceEngineId;
  geminiVoice: string;
  kokoroVoice: string;
  deviceVoice: string;
  playbackRate: number;
  favorites: string[]; // composite keys: `${engine}:${voiceId}`
}
