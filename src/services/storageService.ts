import { BookmarkItem, GlossaryEntry, ReadingPrefs, Story, VoicePrefs } from "../types";
import { DEMO_STORIES, DemoStory, demoBookmarks } from "../data/demoStories";

const STORAGE_KEY = "sagia_voice_stories";
const LEGACY_STORAGE_KEY = "aura_narrator_stories";
const PREFS_STORAGE_KEY = "sagia_voice_prefs";
const VOICE_PREFS_STORAGE_KEY = "sagia_voice_audio_prefs";

const DEMO_SEEDED_KEY = "sagia_voice_demo_seeded";

function demoToStory(demo: DemoStory, now: number): Story {
  return {
    id: demo.id,
    title: demo.title,
    author: demo.author,
    language: demo.language,
    content: demo.content,
    lastReadPosition: 0,
    createdAt: now,
    bookmarks: demoBookmarks(demo, now),
    updatedAt: now,
  };
}

function createDefaultStories(): Story[] {
  const now = Date.now();
  markDemoSeeded(DEMO_STORIES.map((d) => d.id));
  return DEMO_STORIES.map((d, i) => demoToStory(d, now - i));
}

function readDemoSeeded(): Set<string> {
  try {
    const raw = localStorage.getItem(DEMO_SEEDED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return new Set(Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

function markDemoSeeded(ids: string[]): void {
  try {
    const seen = readDemoSeeded();
    ids.forEach((id) => seen.add(id));
    localStorage.setItem(DEMO_SEEDED_KEY, JSON.stringify([...seen]));
  } catch {
    // Storage may be full or blocked; seeding is only a convenience.
  }
}

/** Adds sample stories that shipped after this browser's library was created, once each. */
function withNewDemoStories(stories: Story[]): Story[] {
  const seen = readDemoSeeded();
  // Libraries from before this flag existed already received The Ugly Duckling.
  if (seen.size === 0) seen.add("ugly-duckling");
  const ids = new Set(stories.map((s) => s.id));
  const missing = DEMO_STORIES.filter((d) => !seen.has(d.id) && !ids.has(d.id));
  markDemoSeeded(DEMO_STORIES.map((d) => d.id));
  if (missing.length === 0) return stories;
  const now = Date.now();
  const next = [...stories, ...missing.map((d, i) => demoToStory(d, now - i))];
  writeStories(next);
  return next;
}

function isValidStory(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    typeof s.title === "string" &&
    typeof s.content === "string" &&
    Array.isArray(s.bookmarks) &&
    typeof s.updatedAt === "number"
  );
}

function normalizeBookmarks(raw: unknown[], contentLength: number, fallbackTime: number): BookmarkItem[] {
  const seen = new Set<number>();
  const items: BookmarkItem[] = [];

  for (const entry of raw) {
    if (typeof entry === "number" && Number.isFinite(entry)) {
      const pos = Math.max(0, Math.min(contentLength, Math.floor(entry)));
      if (!seen.has(pos)) {
        seen.add(pos);
        items.push({ pos, createdAt: fallbackTime });
      }
    } else if (typeof entry === "object" && entry !== null) {
      const obj = entry as Record<string, unknown>;
      if (typeof obj.pos === "number" && Number.isFinite(obj.pos)) {
        const pos = Math.max(0, Math.min(contentLength, Math.floor(obj.pos)));
        if (!seen.has(pos)) {
          seen.add(pos);
          items.push({
            pos,
            createdAt: typeof obj.createdAt === "number" ? obj.createdAt : fallbackTime,
            label: typeof obj.label === "string" && obj.label.trim() ? obj.label.trim() : undefined,
          });
        }
      }
    }
  }

  return items.sort((a, b) => a.pos - b.pos);
}

function normalizeGlossary(raw: unknown, fallbackTime: number): GlossaryEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const entries: GlossaryEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.word !== "string" || !obj.word.trim()) continue;
    const word = obj.word.trim();
    const key = word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      id: typeof obj.id === "string" && obj.id ? obj.id : `${key}-${fallbackTime}`,
      word,
      definition: typeof obj.definition === "string" ? obj.definition.trim() : "",
      phonetic:
        typeof obj.phonetic === "string" && obj.phonetic.trim() ? obj.phonetic.trim() : undefined,
      partOfSpeech:
        typeof obj.partOfSpeech === "string" && obj.partOfSpeech.trim()
          ? obj.partOfSpeech.trim()
          : undefined,
      contextSentence:
        typeof obj.contextSentence === "string" && obj.contextSentence.trim()
          ? obj.contextSentence.trim()
          : undefined,
      addedAt: typeof obj.addedAt === "number" ? obj.addedAt : fallbackTime,
      learned: Boolean(obj.learned),
      srsStep:
        typeof obj.srsStep === "number" && Number.isFinite(obj.srsStep)
          ? Math.max(0, Math.min(6, Math.floor(obj.srsStep)))
          : 0,
      nextReviewAt: typeof obj.nextReviewAt === "number" ? obj.nextReviewAt : undefined,
      lastReviewedAt: typeof obj.lastReviewedAt === "number" ? obj.lastReviewedAt : undefined,
    });
  }
  return entries.length > 0 ? entries : undefined;
}

function writeStories(stories: Story[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
    return true;
  } catch (error) {
    console.error("Failed to persist stories to localStorage:", error);
    return false;
  }
}

export function getStories(): Story[] {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy !== null) {
        raw = legacy;
        localStorage.setItem(STORAGE_KEY, legacy);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }

    if (raw === null) {
      const defaults = createDefaultStories();
      writeStories(defaults);
      return defaults;
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      const defaults = createDefaultStories();
      writeStories(defaults);
      return defaults;
    }

    const stories: Story[] = parsed.filter(isValidStory).map((s) => {
      const id = s.id as string;
      const content = s.content as string;
      const updatedAt = s.updatedAt as number;

      const cleanLexicon: Record<string, string> = {};
      if (typeof s.lexicon === "object" && s.lexicon !== null && !Array.isArray(s.lexicon)) {
        for (const [k, v] of Object.entries(s.lexicon)) {
          if (typeof k === "string" && typeof v === "string" && k.trim() && v.trim()) {
            cleanLexicon[k.trim()] = v.trim();
          }
        }
      }

      let author =
        typeof s.author === "string" && s.author.trim() ? s.author.trim() : undefined;
      if (!author && id === "ugly-duckling") {
        author = "Hans Christian Andersen";
      }

      let language =
        typeof s.language === "string" && s.language.trim() ? s.language.trim() : undefined;
      if (!language && id === "ugly-duckling") {
        language = "English";
      }

      return {
        id,
        title: s.title as string,
        author,
        language,
        content,
        importedHeadingTitles: Array.isArray(s.importedHeadingTitles) ? s.importedHeadingTitles.filter((x): x is string => typeof x === "string") : undefined,
        bookmarks: normalizeBookmarks(s.bookmarks as unknown[], content.length, updatedAt),
        lastReadPosition:
          typeof s.lastReadPosition === "number"
            ? Math.max(0, Math.min(content.length, s.lastReadPosition))
            : 0,
        lastPlayedAt: typeof s.lastPlayedAt === "number" ? s.lastPlayedAt : undefined,
        createdAt: typeof s.createdAt === "number" ? s.createdAt : updatedAt,
        lexicon: Object.keys(cleanLexicon).length > 0 ? cleanLexicon : undefined,
        glossary: normalizeGlossary(s.glossary, updatedAt),
        updatedAt,
      };
    });
    return withNewDemoStories(stories);
  } catch (error) {
    console.error("Failed to read stories from localStorage:", error);
    return createDefaultStories();
  }
}

export function saveStory(story: Story): Story[] {
  const stories = getStories();
  const index = stories.findIndex((s) => s.id === story.id);
  const next = [...stories];
  if (index >= 0) {
    next[index] = story;
  } else {
    next.unshift(story);
  }
  writeStories(next);
  return next;
}

export function deleteStory(id: string): Story[] {
  const next = getStories().filter((s) => s.id !== id);
  writeStories(next);
  return next;
}

export function getReadingPrefs(): ReadingPrefs {
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-color-scheme: dark)").matches;

  const fallback: ReadingPrefs = {
    theme: prefersDark ? "dark" : "light",
    font: "serif",
    fontSize: 18,
    highlightMode: "word",
    wordClickMode: "jump",
    spacedRepetition: true,
    libraryOpen: true,
  };

  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ReadingPrefs>;
    const validPalettes = new Set([
      "serafina",
      "plum-mono",
      "honey",
      "cobalt-citrus",
      "iris-lime",
      "clay",
    ]);
    return {
      theme: parsed.theme === "dark" || parsed.theme === "light" ? parsed.theme : fallback.theme,
      palette:
        typeof parsed.palette === "string" && validPalettes.has(parsed.palette)
          ? (parsed.palette as ReadingPrefs["palette"])
          : undefined,
      font:
        parsed.font === "sans" || parsed.font === "serif" || parsed.font === "mono"
          ? parsed.font
          : fallback.font,
      fontSize:
        typeof parsed.fontSize === "number" && parsed.fontSize >= 14 && parsed.fontSize <= 26
          ? parsed.fontSize
          : fallback.fontSize,
      highlightMode:
        parsed.highlightMode === "off" ||
        parsed.highlightMode === "word" ||
        parsed.highlightMode === "sentence"
          ? parsed.highlightMode
          : fallback.highlightMode,
      wordClickMode:
        parsed.wordClickMode === "jump" || parsed.wordClickMode === "pronounce"
          ? parsed.wordClickMode
          : fallback.wordClickMode,
      spacedRepetition:
        typeof parsed.spacedRepetition === "boolean"
          ? parsed.spacedRepetition
          : fallback.spacedRepetition,
      libraryOpen:
        typeof parsed.libraryOpen === "boolean"
          ? parsed.libraryOpen
          : fallback.libraryOpen,
    };
  } catch {
    return fallback;
  }
}

export function saveReadingPrefs(prefs: ReadingPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors for prefs
  }
}

export function getVoicePrefs(): VoicePrefs {
  const fallback: VoicePrefs = {
    voiceSource: "gemini",
    geminiVoice: "Kore",
    kokoroVoice: "af_heart",
    deviceVoice: "",
    playbackRate: 1,
    favorites: [],
  };
  try {
    const raw = localStorage.getItem(VOICE_PREFS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<VoicePrefs>;
    const favorites = Array.isArray(parsed.favorites)
      ? Array.from(
          new Set(
            parsed.favorites.filter((item): item is string => typeof item === "string" && item.includes(":")),
          ),
        )
      : [];
    const rate =
      typeof parsed.playbackRate === "number" &&
      Number.isFinite(parsed.playbackRate) &&
      parsed.playbackRate >= 0.5 &&
      parsed.playbackRate <= 2.5
        ? Math.round(parsed.playbackRate * 20) / 20
        : fallback.playbackRate;
    return {
      voiceSource:
        parsed.voiceSource === "gemini" ||
        parsed.voiceSource === "kokoro" ||
        parsed.voiceSource === "device"
          ? parsed.voiceSource
          : fallback.voiceSource,
      geminiVoice:
        typeof parsed.geminiVoice === "string" && parsed.geminiVoice.trim()
          ? parsed.geminiVoice.trim()
          : fallback.geminiVoice,
      kokoroVoice:
        typeof parsed.kokoroVoice === "string" && parsed.kokoroVoice.trim()
          ? parsed.kokoroVoice.trim()
          : fallback.kokoroVoice,
      deviceVoice:
        typeof parsed.deviceVoice === "string" ? parsed.deviceVoice : fallback.deviceVoice,
      playbackRate: rate,
      favorites,
    };
  } catch {
    return fallback;
  }
}

export function saveVoicePrefs(prefs: VoicePrefs): void {
  try {
    localStorage.setItem(VOICE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors for voice prefs
  }
}

export function getLibraryStorageBytes(): number {
  try {
    const storiesRaw = localStorage.getItem(STORAGE_KEY) ?? "";
    const prefsRaw = localStorage.getItem(PREFS_STORAGE_KEY) ?? "";
    const voicePrefsRaw = localStorage.getItem(VOICE_PREFS_STORAGE_KEY) ?? "";
    const lexiconRaw = localStorage.getItem("sagia_voice_global_lexicon") ?? "";
    return new Blob([storiesRaw, prefsRaw, voicePrefsRaw, lexiconRaw]).size;
  } catch {
    return 0;
  }
}

export function exportLibraryJson(): string {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    stories: getStories(),
    voicePrefs: getVoicePrefs(),
    globalLexicon: (() => {
      try {
        return JSON.parse(localStorage.getItem("sagia_voice_global_lexicon") ?? "{}");
      } catch {
        return {};
      }
    })(),
  };
  return JSON.stringify(payload, null, 2);
}

export function importLibraryJson(rawJson: string): Story[] {
  const parsed: unknown = JSON.parse(rawJson);
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Invalid backup file format.");
  }
  const obj = parsed as { stories?: unknown; globalLexicon?: unknown };
  if (!Array.isArray(obj.stories)) {
    throw new Error("Backup file does not contain a stories list.");
  }

  const existing = getStories();
  const byId = new Map(existing.map((s) => [s.id, s]));

  for (const item of obj.stories) {
    if (!isValidStory(item)) continue;
    const id = item.id as string;
    const content = item.content as string;
    const updatedAt = item.updatedAt as number;
    const incoming: Story = {
      id,
      title: item.title as string,
      author: typeof item.author === "string" && item.author.trim() ? item.author.trim() : undefined,
      language:
        typeof item.language === "string" && item.language.trim() ? item.language.trim() : undefined,
      content,
      importedHeadingTitles: Array.isArray(item.importedHeadingTitles) ? item.importedHeadingTitles.filter((x): x is string => typeof x === "string") : undefined,
      bookmarks: normalizeBookmarks(item.bookmarks as unknown[], content.length, updatedAt),
      lastReadPosition:
        typeof item.lastReadPosition === "number"
          ? Math.max(0, Math.min(content.length, item.lastReadPosition))
          : 0,
      lastPlayedAt: typeof item.lastPlayedAt === "number" ? item.lastPlayedAt : undefined,
      createdAt: typeof item.createdAt === "number" ? item.createdAt : updatedAt,
      lexicon:
        typeof item.lexicon === "object" && item.lexicon !== null && !Array.isArray(item.lexicon)
          ? (item.lexicon as Record<string, string>)
          : undefined,
      glossary: normalizeGlossary((item as Record<string, unknown>).glossary, updatedAt),
      updatedAt,
    };
    byId.set(id, incoming);
  }

  const merged = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  writeStories(merged);

  if (
    typeof obj.globalLexicon === "object" &&
    obj.globalLexicon !== null &&
    !Array.isArray(obj.globalLexicon)
  ) {
    try {
      const current = JSON.parse(localStorage.getItem("sagia_voice_global_lexicon") ?? "{}");
      localStorage.setItem(
        "sagia_voice_global_lexicon",
        JSON.stringify({ ...current, ...obj.globalLexicon }),
      );
    } catch {
      // Ignore lexicon merge issues
    }
  }

  const objWithVoice = parsed as { voicePrefs?: unknown };
  if (typeof objWithVoice.voicePrefs === "object" && objWithVoice.voicePrefs !== null) {
    const incoming = objWithVoice.voicePrefs as Partial<VoicePrefs>;
    const current = getVoicePrefs();
    const incomingFavs = Array.isArray(incoming.favorites)
      ? incoming.favorites.filter((item): item is string => typeof item === "string" && item.includes(":"))
      : [];
    saveVoicePrefs({
      ...current,
      favorites: Array.from(new Set([...current.favorites, ...incomingFavs])),
    });
  }

  return merged;
}
