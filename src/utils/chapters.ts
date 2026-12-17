export type ChapterKind = "chapter" | "part" | "section";

export interface Chapter {
  index: number;
  title: string;
  startPos: number;
  endPos: number;
  /** True when the title comes from a heading in the text itself. */
  isExplicit: boolean;
  /**
   * chapter: found from a heading in the text.
   * part: an automatic part of roughly PART_TARGET_MINUTES for long texts without headings.
   * section: one paragraph of a short text without headings.
   */
  kind: ChapterKind;
}

/** Typical narration pace, used to size automatic parts. */
export const NARRATION_WORDS_PER_MINUTE = 150;
/** Long texts without headings are split into parts of about this many minutes. */
export const PART_TARGET_MINUTES = 5;
export const PART_TARGET_WORDS = NARRATION_WORDS_PER_MINUTE * PART_TARGET_MINUTES;
/** Texts shorter than this keep one section per paragraph instead of automatic parts. */
const SHORT_TEXT_WORDS = Math.round(PART_TARGET_WORDS * 1.5);

const NUMBER_WORD =
  "(?:\\d{1,3}|[ivxlcdm]{1,7}|one|two|three|four|five|six|seven|eight|nine|ten|ett|en|två|tre|fyra|fem|sex|sju|åtta|nio|tio|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix)";
const TAIL = "(?:\\s*[:.—–-]\\s*.*)?";

// Headings that are always trusted: Markdown headings and words like "Chapter 3", "Kapitel 3", "Chapitre 3".
const STRONG_HEADING_PATTERNS: RegExp[] = [
  /^#{1,3}\s+(.+)$/,
  new RegExp(`^(?:chapter|ch\\.?|kapitel|kap\\.?|chapitre|chap\\.?)\\s+${NUMBER_WORD}${TAIL}$`, "i"),
  new RegExp(
    `^(?:part|book|act|scene|section|del|bok|akt|scen|avsnitt|partie|livre|acte|scène)\\s+${NUMBER_WORD}${TAIL}$`,
    "i",
  ),
  /^(?:prologue?|epilogue?|prolog|epilog|épilogue|introduction|inledning|preface|préface|förord|foreword|afterword|efterord|conclusion|avslutning)$/i,
];

// Headings that only count when they stand alone between blank lines and appear at least twice:
// "IV", "12", "3. The storm", or a short line in CAPITALS.
const WEAK_HEADING_PATTERNS: RegExp[] = [
  /^(?:\d{1,3}|[IVXLCDM]{1,7})\.?$/,
  /^(?:\d{1,3}|[IVXLCDM]{1,7})[.:)]\s+\S.{0,60}$/,
  /^(?=.*\p{Lu}.*\p{Lu}.*\p{Lu})[^\p{Ll}]{3,60}$/u,
];

function cleanHeadingTitle(line: string): string {
  return line.replace(/^#{1,3}\s+/, "").trim();
}

function summarizeParagraph(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const words = collapsed.split(" ").slice(0, 6).join(" ");
  return collapsed.length > words.length ? `${words}…` : words;
}

export function countWords(text: string): number {
  const matches = text.match(/\S+/g);
  return matches ? matches.length : 0;
}

/** Estimated listening time in whole minutes (at least 1) for a span of text. */
export function estimateMinutes(text: string): number {
  return Math.max(1, Math.round(countWords(text) / NARRATION_WORDS_PER_MINUTE));
}

interface Line {
  text: string;
  start: number;
  isolated: boolean;
}

function readLines(content: string): Line[] {
  const raw: { text: string; start: number }[] = [];
  const lineRegex = /[^\n]*/g;
  let match: RegExpExecArray | null;
  while ((match = lineRegex.exec(content)) !== null) {
    raw.push({ text: match[0], start: match.index });
    if (match.index + match[0].length >= content.length) break;
    lineRegex.lastIndex = match.index + match[0].length + 1;
  }
  return raw.map((line, i) => {
    const prevBlank = i === 0 || raw[i - 1].text.trim() === "";
    const nextBlank = i === raw.length - 1 || raw[i + 1].text.trim() === "";
    return { ...line, isolated: prevBlank && nextBlank };
  });
}

function findHeadings(content: string): { title: string; startPos: number }[] {
  const lines = readLines(content);
  const strong: { title: string; startPos: number }[] = [];
  const weak: { title: string; startPos: number }[] = [];

  for (const line of lines) {
    const trimmed = line.text.trim();
    if (!trimmed || trimmed.length > 90) continue;
    const startPos = line.start + line.text.indexOf(trimmed);
    if (STRONG_HEADING_PATTERNS.some((pattern) => pattern.test(trimmed))) {
      strong.push({ title: cleanHeadingTitle(trimmed), startPos });
    } else if (
      line.isolated &&
      !/[.!?,;]$/.test(trimmed.replace(/^(?:\d{1,3}|[IVXLCDM]{1,7})\.$/, "")) &&
      WEAK_HEADING_PATTERNS.some((pattern) => pattern.test(trimmed))
    ) {
      weak.push({ title: trimmed, startPos });
    }
  }

  if (strong.length >= 1) return strong;
  if (weak.length >= 2) return weak;
  return [];
}

function paragraphs(content: string): { text: string; startPos: number; endPos: number }[] {
  const result: { text: string; startPos: number; endPos: number }[] = [];
  const paragraphRegex = /\S[\s\S]*?(?=\n\s*\n|$)/g;
  let match: RegExpExecArray | null;
  while ((match = paragraphRegex.exec(content)) !== null) {
    result.push({ text: match[0], startPos: match.index, endPos: match.index + match[0].length });
  }
  return result;
}

/** Groups paragraphs into parts of roughly PART_TARGET_WORDS words, never splitting a paragraph. */
function autoParts(content: string, paras: { text: string; startPos: number; endPos: number }[]): Chapter[] {
  const parts: Chapter[] = [];
  let groupStart = -1;
  let groupWords = 0;
  let firstText = "";

  const close = (endPos: number) => {
    if (groupStart < 0) return;
    parts.push({
      index: parts.length,
      title: summarizeParagraph(firstText),
      startPos: groupStart,
      endPos,
      isExplicit: false,
      kind: "part",
    });
    groupStart = -1;
    groupWords = 0;
  };

  paras.forEach((para, i) => {
    if (groupStart < 0) {
      groupStart = para.startPos;
      firstText = para.text;
    }
    groupWords += countWords(para.text);
    const next = paras[i + 1];
    if (groupWords >= PART_TARGET_WORDS || !next) {
      close(next ? next.startPos : content.length);
    }
  });

  // Fold a very short last part into the one before it.
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (countWords(content.slice(last.startPos, last.endPos)) < PART_TARGET_WORDS / 3) {
      parts.pop();
      parts[parts.length - 1].endPos = last.endPos;
    }
  }
  return parts;
}

/**
 * Extracts navigable chapters from story text.
 * 1. Explicit headings: Markdown headings and chapter words in English, Swedish and French
 *    ("Chapter 1", "Kapitel 2", "Chapitre 3", "Del 4", "Prologue", "Förord").
 * 2. Weaker headings (a lone "IV", "3. The storm", a line in CAPITALS) when there are at least two.
 * 3. Long texts without headings: automatic parts of about five minutes each.
 * 4. Short texts without headings: one section per paragraph.
 */
export function parseChapters(content: string, importedHeadingTitles: string[] = []): Chapter[] {
  if (!content.trim()) return [];

  let nextHeading = 0;
  const imported = readLines(content).flatMap((line) => {
    const title = line.text.trim();
    const found = importedHeadingTitles.indexOf(title, nextHeading);
    if (!title || found < 0) return [];
    nextHeading = found + 1;
    return [{ title, startPos: line.start + line.text.indexOf(title) }];
  });
  const headings = imported.length ? imported : findHeadings(content);
  if (headings.length >= 1) {
    const chapters: Chapter[] = [];
    const first = headings[0];
    if (content.slice(0, first.startPos).trim().length > 20) {
      chapters.push({
        index: 0,
        title: "Opening",
        startPos: 0,
        endPos: first.startPos,
        isExplicit: true,
        kind: "chapter",
      });
    }
    for (let i = 0; i < headings.length; i++) {
      const next = headings[i + 1];
      chapters.push({
        index: chapters.length,
        title: headings[i].title,
        startPos: headings[i].startPos,
        endPos: next ? next.startPos : content.length,
        isExplicit: true,
        kind: "chapter",
      });
    }
    return chapters;
  }

  const paras = paragraphs(content);
  if (countWords(content) > SHORT_TEXT_WORDS) {
    const parts = autoParts(content, paras);
    if (parts.length >= 2) return parts;
  }

  const sections: Chapter[] = paras
    .map((para) => ({ ...para, title: summarizeParagraph(para.text) }))
    .filter((para) => para.title)
    .map((para, i) => ({
      index: i,
      title: para.title,
      startPos: para.startPos,
      endPos: para.endPos,
      isExplicit: false,
      kind: "section" as const,
    }));

  if (sections.length === 0) {
    return [{ index: 0, title: "Full Story", startPos: 0, endPos: content.length, isExplicit: false, kind: "section" }];
  }
  return sections;
}

/** Short label for a chapter's kind: "Ch.", "Part" or "Sec.". */
export function chapterLabelPrefix(chapter: Pick<Chapter, "kind">): string {
  if (chapter.kind === "chapter") return "Ch.";
  if (chapter.kind === "part") return "Part";
  return "Sec.";
}

/** Plain-language noun for screen readers and buttons: "chapter", "part" or "section". */
export function chapterNoun(chapter: Pick<Chapter, "kind">): string {
  return chapter.kind;
}

export function getChapterAtPosition(chapters: Chapter[], pos: number): Chapter | null {
  if (chapters.length === 0) return null;
  let active = chapters[0];
  for (const chapter of chapters) {
    if (pos >= chapter.startPos) {
      active = chapter;
    } else {
      break;
    }
  }
  return active;
}
