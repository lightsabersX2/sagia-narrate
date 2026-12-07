const GLOBAL_LEXICON_KEY = "sagia_voice_global_lexicon";

const COMMON_CAPITALIZED_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "if", "then", "else", "when", "while", "where",
  "after", "before", "until", "once", "at", "by", "for", "from", "in", "into", "of", "on",
  "out", "over", "to", "under", "up", "with", "as", "it", "its", "he", "him", "his", "she",
  "her", "hers", "they", "them", "their", "we", "us", "our", "you", "your", "i", "my", "me",
  "this", "that", "these", "those", "there", "here", "one", "two", "three", "four", "five",
  "six", "seven", "eight", "nine", "ten", "all", "some", "no", "not", "yes", "so", "just",
  "now", "well", "oh", "ah", "look", "leave", "even", "still", "yet", "very", "much", "more",
  "most", "last", "first", "next", "new", "old", "good", "great", "little", "big", "poor",
  "what", "which", "who", "whom", "whose", "why", "how", "could", "would", "should", "will",
  "shall", "may", "might", "must", "can", "do", "does", "did", "was", "were", "is", "are",
  "been", "being", "have", "has", "had", "chapter", "part", "book", "prologue", "epilogue",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "january", "february", "march", "april", "june", "july", "august", "september",
  "october", "november", "december", "peep", "heartbroken",
]);

export interface WordCandidate {
  word: string;
  count: number;
  context: string;
}

export function getGlobalLexicon(): Record<string, string> {
  try {
    const raw = localStorage.getItem(GLOBAL_LEXICON_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === "string" && typeof v === "string" && k.trim() && v.trim()) {
        clean[k.trim()] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveGlobalLexicon(lexicon: Record<string, string>): void {
  try {
    localStorage.setItem(GLOBAL_LEXICON_KEY, JSON.stringify(lexicon));
  } catch (error) {
    console.error("Failed to save global pronunciation lexicon:", error);
  }
}

/**
 * Merges global and per-story lexicons; per-story entries override global entries
 * for the same word (case-insensitive).
 */
export function mergeLexicons(
  globalLexicon: Record<string, string>,
  storyLexicon?: Record<string, string>,
): Record<string, string> {
  const merged = new Map<string, { word: string; replacement: string }>();
  for (const [word, replacement] of Object.entries(globalLexicon)) {
    if (word.trim() && replacement.trim()) {
      merged.set(word.trim().toLowerCase(), { word: word.trim(), replacement: replacement.trim() });
    }
  }
  if (storyLexicon) {
    for (const [word, replacement] of Object.entries(storyLexicon)) {
      if (word.trim() && replacement.trim()) {
        merged.set(word.trim().toLowerCase(), { word: word.trim(), replacement: replacement.trim() });
      }
    }
  }
  const result: Record<string, string> = {};
  for (const entry of merged.values()) {
    result[entry.word] = entry.replacement;
  }
  return result;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Applies whole-word, case-insensitive pronunciation substitutions before sending
 * text to any TTS engine (Gemini, Kokoro, or Device speechSynthesis).
 */
export function applyPronunciationLexicon(
  text: string,
  lexicon: Record<string, string>,
): string {
  const entries = Object.entries(lexicon).filter(([w, r]) => w.trim() && r.trim());
  if (entries.length === 0) return text;

  // Match longer words/phrases first to avoid partial shadowing
  entries.sort((a, b) => b[0].length - a[0].length);

  let output = text;
  for (const [word, replacement] of entries) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(word)}(?![\\p{L}\\p{N}_])`, "giu");
    output = output.replace(pattern, replacement);
  }
  return output;
}

function extractSentenceAround(content: string, index: number): string {
  const startSearch = Math.max(0, index - 80);
  const endSearch = Math.min(content.length, index + 90);
  const slice = content.slice(startSearch, endSearch).replace(/\s+/g, " ").trim();
  const prefix = startSearch > 0 ? "…" : "";
  const suffix = endSearch < content.length ? "…" : "";
  return `${prefix}${slice}${suffix}`;
}

/**
 * Scans story content for likely proper nouns, hyphenated words, and longer
 * unusual words that TTS engines often mispronounce, ranked by frequency.
 */
export function findWordCandidates(content: string, limit = 25): WordCandidate[] {
  if (!content.trim()) return [];

  const counts = new Map<string, { display: string; count: number; firstIndex: number }>();
  const wordRegex = /[\p{L}]+(?:[-’'][\p{L}]+)*/gu;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(content)) !== null) {
    const token = match[0];
    if (token.length < 3) continue;
    const lower = token.toLowerCase();
    if (COMMON_CAPITALIZED_WORDS.has(lower)) continue;

    const prevText = content.slice(Math.max(0, match.index - 4), match.index);
    const isSentenceStart = match.index === 0 || /[.!?\n]["”’']?\s*$/.test(prevText);
    const isCapitalized = /^\p{Lu}/u.test(token);
    const isAllCapsAcronym = token.length >= 2 && token.length <= 6 && /^[\p{Lu}]+$/u.test(token);
    const hasHyphen = token.includes("-");
    const hasDiacritic = /[^\u0000-\u007F]/.test(token);
    const isLongUncommon = token.length >= 11;

    const interesting =
      (isCapitalized && !isSentenceStart) ||
      isAllCapsAcronym ||
      hasHyphen ||
      hasDiacritic ||
      isLongUncommon;

    if (!interesting) continue;

    const existing = counts.get(lower);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(lower, { display: token, count: 1, firstIndex: match.index });
    }
  }

  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display))
    .slice(0, limit)
    .map((item) => ({
      word: item.display,
      count: item.count,
      context: extractSentenceAround(content, item.firstIndex),
    }));
}
