/**
 * Measures when each word is spoken in the recorded demo clips, so the word highlight follows the voice
 * instead of an estimate. Whisper runs locally (scripts/align_words.py) and its words are matched to the
 * story text. Writes public/demo/kokoro/timings.json. Run after `npm run render:demo`.
 *
 * Needs mlx-whisper; set WHISPER_PYTHON to its Python (default: the shared media-tools venv).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DEMO_STORIES } from "../src/data/demoStories";
import { hashCacheKey } from "../src/services/audioCacheDb";
import { languageTag } from "../src/utils/language";
import { fingerprintText, sanitizeTtsText } from "../src/utils/ttsText";
import { estimateWordTimeline } from "../src/utils/wordTiming";

const OUT = join(process.cwd(), "public/demo/kokoro");
const PYTHON =
  process.env.WHISPER_PYTHON || join(homedir(), ".local/share/media-tools/whisper-venv/bin/python");
const CACHE = join(process.cwd(), "node_modules/.cache/sagia-align");

interface Manifest {
  stories: Record<string, { engine: string; voice: string; fingerprint: string; chunks: [number, number][] }>;
  files: Record<string, string>;
}
interface WhisperWord {
  w: string;
  s: number;
  e: number;
}

const manifest: Manifest = JSON.parse(readFileSync(join(OUT, "manifest.json"), "utf8"));
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

function similarity(a: string, b: string): number {
  if (!a || !b) return -2;
  if (a === b) return 3;
  if (editDistance(a, b) <= Math.max(1, Math.floor(Math.max(a.length, b.length) / 3))) return 1;
  return -2;
}

/** Global alignment of text words to heard words; returns the heard index for each text word, or -1. */
function align(text: string[], heard: string[]): number[] {
  const n = text.length;
  const m = heard.length;
  const GAP = -1;
  const score = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const move = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) (score[i][0] = i * GAP), (move[i][0] = 1);
  for (let j = 1; j <= m; j++) (score[0][j] = j * GAP), (move[0][j] = 2);
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const diag = score[i - 1][j - 1] + similarity(text[i - 1], heard[j - 1]);
      const up = score[i - 1][j] + GAP;
      const left = score[i][j - 1] + GAP;
      if (diag >= up && diag >= left) (score[i][j] = diag), (move[i][j] = 0);
      else if (up >= left) (score[i][j] = up), (move[i][j] = 1);
      else (score[i][j] = left), (move[i][j] = 2);
    }
  }
  const out = new Array<number>(n).fill(-1);
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    const mv = i > 0 && j > 0 ? move[i][j] : i > 0 ? 1 : 2;
    if (mv === 0) {
      if (similarity(text[i - 1], heard[j - 1]) > 0) out[i - 1] = j - 1;
      i--;
      j--;
    } else if (mv === 1) i--;
    else j--;
  }
  return out;
}

/** Start and end in seconds for every text word; words Whisper missed share the time between their neighbours. */
function wordTimes(text: string[], heard: WhisperWord[]): { times: [number, number][]; matched: number } {
  const map = align(text, heard.map((h) => norm(h.w)));
  const times: [number, number][] = map.map((j) => (j >= 0 ? [heard[j].s, heard[j].e] : [NaN, NaN]));
  const first = heard[0]?.s ?? 0;
  const last = heard[heard.length - 1]?.e ?? first;
  let i = 0;
  while (i < text.length) {
    if (!Number.isNaN(times[i][0])) {
      i++;
      continue;
    }
    let k = i;
    while (k < text.length && Number.isNaN(times[k][0])) k++;
    const from = i > 0 ? times[i - 1][1] : first;
    const to = k < text.length ? times[k][0] : last;
    const weights = text.slice(i, k).map((w) => Math.max(1, w.length));
    const total = weights.reduce((a, b) => a + b, 0);
    let t = from;
    for (let x = i; x < k; x++) {
      const d = ((to - from) * weights[x - i]) / total;
      times[x] = [t, t + d];
      t += d;
    }
    i = k;
  }
  return { times, matched: map.filter((j) => j >= 0).length };
}

/** Quiet stretches in a clip, from ffmpeg. */
function silences(file: string): [number, number][] {
  const run = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "silencedetect=n=-40dB:d=0.08", "-f", "null", "-"], {
    encoding: "utf8",
  });
  const log = run.stderr ?? "";
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  return starts.map((a, i) => [a, ends[i] ?? Infinity]);
}

/**
 * Whisper often gives a pause to the word next to it. A spoken word holds no pause of a tenth of a second
 * or more, so the pause is moved out of the word: before it when punctuation precedes the word, after it
 * when punctuation follows, and otherwise to the nearer side.
 */
function snapToSound(
  times: [number, number][],
  quiet: [number, number][],
  pauseBefore: boolean[],
  pauseAfter: boolean[],
): [number, number][] {
  return times.map(([s, e], i) => {
    let start = s;
    let end = e;
    for (const [a, b] of quiet) {
      const from = Math.max(a, start);
      const to = Math.min(b, end);
      if (to - from < 0.1) continue;
      const before =
        pauseBefore[i] && !pauseAfter[i]
          ? true
          : pauseAfter[i] && !pauseBefore[i]
            ? false
            : (a + Math.min(b, e)) / 2 < (start + end) / 2;
      if (before) start = Math.max(start, Math.min(b, end));
      else end = Math.min(end, Math.max(a, start));
    }
    if (end - start < 0.05) end = Math.max(e, start + 0.05);
    return [start, end];
  });
}

const jobs: { file: string; lang: string; id: string }[] = [];
const plan: { story: string; start: number; text: string; id: string; file: string }[] = [];
for (const story of DEMO_STORIES) {
  const rec = manifest.stories[story.id];
  if (!rec || rec.fingerprint !== fingerprintText(story.content)) {
    console.log(`${story.id}: no current recording, skipped`);
    continue;
  }
  for (const [start, end] of rec.chunks) {
    const text = story.content.slice(start, end);
    const key = await hashCacheKey(rec.engine, rec.voice, 1, sanitizeTtsText(text));
    const file = manifest.files[key];
    if (!file) continue;
    const id = file.replace(/[^\w.-]/g, "_");
    jobs.push({ file: join(OUT, file), lang: languageTag(story.language) ?? "en", id });
    plan.push({ story: story.id, start, text, id, file: join(OUT, file) });
  }
}

const jobsFile = join(CACHE, "jobs.json");
execFileSync("mkdir", ["-p", CACHE]);
writeFileSync(jobsFile, JSON.stringify(jobs));
execFileSync(PYTHON, [join(process.cwd(), "scripts/align_words.py"), jobsFile, CACHE], {
  stdio: "inherit",
  env: { ...process.env, HF_HUB_OFFLINE: "1" },
});

const timings: { version: 1; stories: Record<string, { fingerprint: string; clips: Record<string, number[]> }> } = {
  version: 1,
  stories: {},
};
const weak: string[] = [];
for (const p of plan) {
  const cached = join(CACHE, `${p.id}.json`);
  if (!existsSync(cached)) continue;
  const heard: WhisperWord[] = JSON.parse(readFileSync(cached, "utf8"));
  const timeline = estimateWordTimeline(p.text);
  const words = timeline.map((w) => norm(p.text.slice(w.start, w.end)));
  const { times: heardTimes, matched } = wordTimes(words, heard);
  const punct = (from: number, to: number) => /[.!?,;:…—–"“”«»()]/u.test(p.text.slice(from, to));
  const pauseBefore = timeline.map((w, i) => i === 0 || punct(timeline[i - 1].end, w.start));
  const pauseAfter = timeline.map((w, i) => i === timeline.length - 1 || punct(w.end, timeline[i + 1].start));
  const times = snapToSound(heardTimes, silences(p.file), pauseBefore, pauseAfter);
  if (words.length && matched / words.length < 0.8) {
    weak.push(`${p.story} at ${p.start}: ${matched} of ${words.length} words matched`);
  }
  const story = (timings.stories[p.story] ??= {
    fingerprint: manifest.stories[p.story].fingerprint,
    clips: {},
  });
  story.clips[String(p.start)] = times.flatMap(([s, e]) => [Math.round(s * 100), Math.round(e * 100)]);
}
writeFileSync(join(OUT, "timings.json"), JSON.stringify(timings));
console.log(`Wrote word timings for ${plan.length} clips.`);
if (weak.length) console.log(`Clips to check:\n  ${weak.join("\n  ")}`);
