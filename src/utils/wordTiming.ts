export interface TimedWord {
  /** Character offsets inside the text the timeline was built from. */
  start: number;
  end: number;
  /** Share of the clip, from 0 to 1, where the word starts and ends. */
  from: number;
  to: number;
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}’'\-]*/gu;

/**
 * Estimates when each word is spoken in a clip of `text`, for clips that come without word timings.
 * A word takes time in proportion to its letters, and punctuation after it adds a pause.
 */
export function estimateWordTimeline(text: string): TimedWord[] {
  const words: { start: number; end: number; weight: number }[] = [];
  let match: RegExpExecArray | null;
  WORD.lastIndex = 0;
  while ((match = WORD.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const next = WORD.lastIndex < text.length ? text.slice(end, end + 4) : "";
    let pause = 1;
    if (/^[^\p{L}\p{N}]*\n\s*\n/u.test(text.slice(end, end + 6))) pause += 8;
    else if (/^["”’')\]]*[.!?…]/u.test(next)) pause += 6;
    else if (/^["”’')\]]*[,;:—–]/u.test(next)) pause += 3;
    words.push({ start, end, weight: match[0].length + pause });
  }
  const total = words.reduce((sum, w) => sum + w.weight, 0);
  if (total === 0) return [];
  let acc = 0;
  return words.map((w) => {
    const from = acc / total;
    acc += w.weight;
    return { start: w.start, end: w.end, from, to: acc / total };
  });
}

export function wordAtRatio(timeline: TimedWord[], ratio: number): TimedWord | null {
  if (timeline.length === 0) return null;
  const r = Math.max(0, Math.min(0.999999, ratio));
  let lo = 0;
  let hi = timeline.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timeline[mid].from <= r) lo = mid;
    else hi = mid - 1;
  }
  return timeline[lo];
}

/** Finds the word spoken at `seconds` in a timeline measured in seconds; null before the first word. */
export function wordAtTime(timeline: TimedWord[], seconds: number): TimedWord | null {
  if (timeline.length === 0 || seconds < timeline[0].from) return null;
  let lo = 0;
  let hi = timeline.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (timeline[mid].from <= seconds) lo = mid;
    else hi = mid - 1;
  }
  return timeline[lo];
}

/**
 * Turns measured word times (start and end in hundredths of a second, two numbers per word) into a
 * timeline in seconds. Returns null when the times do not fit the words of `text`.
 */
export function measuredWordTimeline(text: string, centiseconds: number[] | null | undefined): TimedWord[] | null {
  if (!centiseconds) return null;
  const words = estimateWordTimeline(text);
  if (words.length === 0 || centiseconds.length !== words.length * 2) return null;
  return words.map((w, i) => ({ start: w.start, end: w.end, from: centiseconds[2 * i] / 100, to: centiseconds[2 * i + 1] / 100 }));
}
