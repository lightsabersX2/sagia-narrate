export interface Chapter {
  index: number;
  title: string;
  startPos: number;
  endPos: number;
  isExplicit: boolean;
}

const HEADING_PATTERNS: RegExp[] = [
  /^#{1,3}\s+(.+)$/,
  /^(?:chapter|ch\.?)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*[:.—–-]\s*.*)?$/i,
  /^(?:part|book|act|scene|section)\s+(?:\d+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*[:.—–-]\s*.*)?$/i,
  /^(?:prologue|epilogue|introduction|preface|foreword|afterword|conclusion)$/i,
];

function cleanHeadingTitle(line: string): string {
  return line.replace(/^#{1,3}\s+/, "").trim();
}

function summarizeParagraph(text: string): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  const words = collapsed.split(" ").slice(0, 6).join(" ");
  return collapsed.length > words.length ? `${words}…` : words;
}

/**
 * Extracts navigable chapters from story text.
 * Uses explicit headings (e.g. "Chapter 1", "# Title", "Prologue") when found;
 * otherwise splits multi-paragraph stories into labeled sections so navigation always works.
 */
export function parseChapters(content: string): Chapter[] {
  if (!content.trim()) return [];

  const explicitMatches: { title: string; startPos: number }[] = [];
  const lineRegex = /[^\n]+/g;
  let match: RegExpExecArray | null;

  while ((match = lineRegex.exec(content)) !== null) {
    const rawLine = match[0];
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.length > 90) continue;

    if (HEADING_PATTERNS.some((pattern) => pattern.test(trimmed))) {
      explicitMatches.push({
        title: cleanHeadingTitle(trimmed),
        startPos: match.index,
      });
    }
  }

  if (explicitMatches.length >= 1) {
    const chapters: Chapter[] = [];
    const first = explicitMatches[0];
    if (content.slice(0, first.startPos).trim().length > 20) {
      chapters.push({
        index: 0,
        title: "Opening",
        startPos: 0,
        endPos: first.startPos,
        isExplicit: true,
      });
    }

    for (let i = 0; i < explicitMatches.length; i++) {
      const current = explicitMatches[i];
      const next = explicitMatches[i + 1];
      chapters.push({
        index: chapters.length,
        title: current.title,
        startPos: current.startPos,
        endPos: next ? next.startPos : content.length,
        isExplicit: true,
      });
    }
    return chapters;
  }

  // Fallback: split into paragraph sections for stories without chapter headings
  const sections: Chapter[] = [];
  const paragraphRegex = /\S[\s\S]*?(?=\n\s*\n|$)/g;
  while ((match = paragraphRegex.exec(content)) !== null) {
    const snippet = summarizeParagraph(match[0]);
    if (!snippet) continue;
    sections.push({
      index: sections.length,
      title: snippet,
      startPos: match.index,
      endPos: match.index + match[0].length,
      isExplicit: false,
    });
  }

  if (sections.length === 0) {
    return [
      {
        index: 0,
        title: "Full Story",
        startPos: 0,
        endPos: content.length,
        isExplicit: false,
      },
    ];
  }

  return sections;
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
