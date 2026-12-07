export interface DictionaryResult {
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition: string;
  example?: string;
  allMeanings: Array<{
    partOfSpeech: string;
    definition: string;
    example?: string;
  }>;
}

export interface SrsInterval {
  step: number;
  label: string;
  shortLabel: string;
  ms: number;
}

/** Spaced-repetition review schedule (SM-2 inspired transparent ladder) */
export const SRS_INTERVALS: readonly SrsInterval[] = [
  { step: 0, label: "10 minutes", shortLabel: "10m", ms: 10 * 60 * 1000 },
  { step: 1, label: "1 day", shortLabel: "1d", ms: 24 * 60 * 60 * 1000 },
  { step: 2, label: "3 days", shortLabel: "3d", ms: 3 * 24 * 60 * 60 * 1000 },
  { step: 3, label: "7 days", shortLabel: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { step: 4, label: "14 days", shortLabel: "14d", ms: 14 * 24 * 60 * 60 * 1000 },
  { step: 5, label: "30 days", shortLabel: "30d", ms: 30 * 24 * 60 * 60 * 1000 },
] as const;

export function formatNextReview(nextReviewAt?: number): string {
  if (!nextReviewAt) return "Due now";
  const diff = nextReviewAt - Date.now();
  if (diff <= 0) return "Due now";
  const mins = Math.round(diff / 60_000);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.round(diff / 3_600_000);
  if (hours < 24) return `in ${hours}h`;
  const days = Math.round(diff / 86_400_000);
  return `in ${days}d`;
}

export function cleanWordToken(raw: string): string {
  return raw
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")
    .slice(0, 64);
}

/** Locate the sentence containing `pos` within `content`. */
export function extractSentenceBounds(
  content: string,
  pos: number,
): { start: number; end: number; text: string } {
  const len = content.length;
  if (len === 0) return { start: 0, end: 0, text: "" };
  const clamped = Math.max(0, Math.min(len - 1, pos));

  // Walk backwards to previous sentence-ending punctuation or double newline
  let start = clamped;
  while (start > 0) {
    const prev = content[start - 1];
    if (prev === "\n") {
      break;
    }
    if ((prev === "." || prev === "!" || prev === "?") && /\s|["”’']/.test(content[start] ?? " ")) {
      break;
    }
    start -= 1;
  }
  while (start < len && /\s/.test(content[start])) start += 1;

  // Walk forwards to end of sentence
  let end = clamped;
  while (end < len) {
    const ch = content[end];
    if (ch === "\n") break;
    if (ch === "." || ch === "!" || ch === "?") {
      end += 1;
      // Include trailing closing quote if immediately after punctuation
      while (end < len && /["”’')\]]/.test(content[end])) end += 1;
      break;
    }
    end += 1;
  }

  // Trim trailing whitespace
  while (end > start && /\s/.test(content[end - 1])) end -= 1;

  // Fallback if cursor landed right on punctuation/empty line
  if (end <= start) {
    const fallbackEnd = Math.min(len, clamped + 120);
    return {
      start: clamped,
      end: fallbackEnd,
      text: content.slice(clamped, fallbackEnd).trim(),
    };
  }

  return { start, end, text: content.slice(start, end).trim() };
}

/** Locate the single word at `pos` inside `content`. */
export function extractWordAtOffset(
  content: string,
  pos: number,
): { start: number; end: number; word: string } | null {
  if (!content.length) return null;
  const clamped = Math.max(0, Math.min(content.length - 1, pos));
  const isWordChar = (ch: string) => /[\p{L}\p{N}’'-]/u.test(ch);

  let idx = clamped;
  if (!isWordChar(content[idx]) && idx > 0 && isWordChar(content[idx - 1])) {
    idx -= 1;
  }
  if (!isWordChar(content[idx])) return null;

  let start = idx;
  while (start > 0 && isWordChar(content[start - 1])) start -= 1;
  let end = idx + 1;
  while (end < content.length && isWordChar(content[end])) end += 1;

  const word = cleanWordToken(content.slice(start, end));
  if (!word) return null;
  return { start, end, word };
}

interface RawDictEntry {
  word?: string;
  phonetic?: string;
  phonetics?: Array<{ text?: string }>;
  meanings?: Array<{
    partOfSpeech?: string;
    definitions?: Array<{ definition?: string; example?: string }>;
  }>;
}

const dictCache = new Map<string, DictionaryResult | null>();

const LANGUAGE_CODES: Record<string, string> = {
  english: "en", swedish: "sv", french: "fr", spanish: "es", german: "de", italian: "it",
  portuguese: "pt", dutch: "nl", danish: "da", norwegian: "nb", finnish: "fi", japanese: "ja",
  chinese: "zh", hindi: "hi", polish: "pl", russian: "ru",
};

function languageCode(language?: string): string {
  if (!language) return "en";
  const key = language.trim().toLowerCase().split(/[\s(]/)[0];
  return LANGUAGE_CODES[key] ?? "en";
}

function stripHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}

interface WiktionarySense {
  definition?: string;
  examples?: string[];
}
interface WiktionaryEntry {
  partOfSpeech?: string;
  language?: string;
  definitions?: WiktionarySense[];
}

/** English Wiktionary describes words of many languages in English, which suits language learners. */
async function lookupWiktionary(word: string, code: string): Promise<DictionaryResult | null> {
  for (const candidate of [...new Set([word, word.toLowerCase()])]) {
    const res = await fetch(
      `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(candidate)}`,
    );
    if (!res.ok) continue;
    const data = (await res.json()) as Record<string, WiktionaryEntry[] | undefined>;
    const entries = data[code] ?? [];
    const allMeanings: DictionaryResult["allMeanings"] = [];
    for (const entry of entries) {
      for (const sense of (entry.definitions ?? []).slice(0, 2)) {
        const definition = sense.definition ? stripHtml(sense.definition) : "";
        if (!definition) continue;
        const example = sense.examples?.[0] ? stripHtml(sense.examples[0]) : undefined;
        allMeanings.push({ partOfSpeech: (entry.partOfSpeech ?? "").toLowerCase(), definition, example });
      }
      if (allMeanings.length >= 4) break;
    }
    if (allMeanings.length > 0) {
      return {
        word: candidate,
        partOfSpeech: allMeanings[0].partOfSpeech || undefined,
        definition: allMeanings[0].definition,
        example: allMeanings[0].example,
        allMeanings,
      };
    }
  }
  return null;
}

/**
 * Looks a word up in the story's language: English words in the Free Dictionary API, words in
 * other languages, and English words it does not know, in English Wiktionary.
 */
export async function lookupWordDefinition(
  rawWord: string,
  language?: string,
): Promise<DictionaryResult | null> {
  const cleaned = cleanWordToken(rawWord);
  if (!cleaned) return null;
  const code = languageCode(language);
  const cacheKey = `${code}:${cleaned.toLowerCase()}`;
  if (dictCache.has(cacheKey)) return dictCache.get(cacheKey) ?? null;
  try {
    const result =
      (code === "en" ? await lookupFreeDictionary(cleaned.toLowerCase()) : null) ??
      (await lookupWiktionary(cleaned, code));
    dictCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
  }
}

async function lookupFreeDictionary(cleaned: string): Promise<DictionaryResult | null> {

  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleaned)}`,
    );
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as RawDictEntry[];
    const first = Array.isArray(data) ? data[0] : undefined;
    if (!first) {
      return null;
    }

    const phonetic =
      first.phonetic || first.phonetics?.find((p) => typeof p.text === "string" && p.text)?.text;

    const allMeanings: DictionaryResult["allMeanings"] = [];
    for (const m of first.meanings ?? []) {
      const pos = m.partOfSpeech ?? "";
      for (const d of (m.definitions ?? []).slice(0, 2)) {
        if (d.definition) {
          allMeanings.push({
            partOfSpeech: pos,
            definition: d.definition,
            example: d.example,
          });
        }
      }
      if (allMeanings.length >= 4) break;
    }

    if (allMeanings.length === 0) {
      return null;
    }

    const result: DictionaryResult = {
      word: first.word || cleaned,
      phonetic,
      partOfSpeech: allMeanings[0].partOfSpeech || undefined,
      definition: allMeanings[0].definition,
      example: allMeanings[0].example,
      allMeanings,
    };
    return result;
  } catch {
    return null;
  }
}
