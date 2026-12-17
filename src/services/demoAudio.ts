import type { TextChunk } from "../utils/textChunking";
import { fingerprintText } from "../utils/ttsText";

/** True in the hosted web build, which has no server for Gemini or Kokoro. */
export const IS_STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === "true";

export interface DemoStoryRecording {
  engine: "kokoro" | "gemini";
  voice: string;
  fingerprint: string;
  chunks: [number, number][];
}

interface DemoManifest {
  version: 1;
  stories: Record<string, DemoStoryRecording>;
  files: Record<string, string>;
}

const DEMO_BASE = `${import.meta.env.BASE_URL}demo/kokoro/`;
const DEMO_SAMPLE_RATE = 24000;

let manifest: DemoManifest | null = null;
let manifestPromise: Promise<DemoManifest | null> | null = null;

interface DemoTimings {
  version: 1;
  stories: Record<string, { fingerprint: string; clips: Record<string, number[]> }>;
}
let timings: DemoTimings | null = null;
let timingsPromise: Promise<void> | null = null;

/** Measured word times for the recordings; without them the highlight falls back to an estimate. */
export function loadDemoTimings(): Promise<void> {
  if (!timingsPromise) {
    timingsPromise = fetch(`${DEMO_BASE}timings.json`, { cache: "no-cache" })
      .then((res) => (res.ok ? (res.json() as Promise<DemoTimings>) : null))
      .then((data) => {
        timings = data && data.version === 1 ? data : null;
      })
      .catch(() => {
        timingsPromise = null;
      });
  }
  return timingsPromise;
}

/** Word start and end times, in hundredths of a second, for the recorded clip that starts at `startPos`. */
export function demoWordTimes(storyId: string, content: string, startPos: number): number[] | null {
  const story = timings?.stories[storyId];
  if (!story || story.fingerprint !== fingerprintText(content)) return null;
  return story.clips[String(startPos)] ?? null;
}

// Clip bytes kept in memory, so playback goes on when a phone locks its screen and stops loading.
const clipBytes = new Map<string, Promise<ArrayBuffer | null>>();

function clipFile(cacheKey: string): string | null {
  return manifest?.files[cacheKey] ?? null;
}

function loadClipBytes(file: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  let pending = clipBytes.get(file);
  if (!pending) {
    pending = fetchWithRetry(`${DEMO_BASE}${file}`).catch((err) => {
      clipBytes.delete(file);
      throw err;
    });
    clipBytes.set(file, pending);
  }
  if (!signal) return pending;
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    pending!.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}

/**
 * Downloads every remaining clip of a recorded story while the page is in front, a few at a time,
 * starting at `fromPos`. The files are small, about 9 MB for the longest story.
 */
export async function prefetchDemoStory(
  storyId: string,
  content: string,
  keyFor: (text: string) => Promise<string>,
  fromPos: number,
): Promise<void> {
  const rec = getDemoRecording(storyId, content);
  if (!rec) return;
  const files: string[] = [];
  for (const [start, end] of rec.chunks) {
    if (end <= fromPos) continue;
    const file = clipFile(await keyFor(content.slice(start, end)));
    if (file) files.push(file);
  }
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const file = files[next++];
      await loadClipBytes(file).catch(() => null);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

export function loadDemoManifest(): Promise<DemoManifest | null> {
  if (!manifestPromise) {
    manifestPromise = fetch(`${DEMO_BASE}manifest.json`, { cache: "no-cache" })
      .then((res) => (res.ok ? (res.json() as Promise<DemoManifest>) : null))
      .then((data) => {
        manifest = data && data.version === 1 ? data : null;
        return manifest;
      })
      .catch(() => {
        // Try again on the next call instead of remembering a failed request.
        manifestPromise = null;
        return null;
      });
  }
  return manifestPromise;
}

export function getDemoRecording(storyId: string, content: string): DemoStoryRecording | null {
  const rec = manifest?.stories[storyId];
  if (!rec || rec.fingerprint !== fingerprintText(content)) return null;
  return rec;
}

/** A recorded-voice label is valid only for a matching recording and selected engine. */
export function isRecordedVoiceSelected(recording: Pick<DemoStoryRecording, "engine"> | null, engine: string): boolean {
  return recording !== null && recording.engine === engine;
}

/**
 * Returns the recorded chunk that contains `pos`, so playback after a seek starts where a
 * recording starts. Returns null when the story has no recording in this voice.
 */
export function demoChunkAt(
  storyId: string,
  content: string,
  engine: string,
  voice: string,
  pos: number,
): TextChunk | null {
  const rec = getDemoRecording(storyId, content);
  if (!rec || rec.engine !== engine || rec.voice !== voice) return null;
  const hit = rec.chunks.find(([start, end]) => pos >= start && pos < end) ?? null;
  if (!hit) return null;
  const [start, end] = hit;
  return { text: content.slice(start, end), startPos: start, endPos: end };
}

export function hasDemoAudio(cacheKey: string): boolean {
  return Boolean(manifest?.files[cacheKey]);
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * A phone that locks its screen can drop a request or two; try again before giving up, so playback
 * does not stop on a brief network gap.
 */
async function fetchWithRetry(url: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
  const delays = [0, 800, 2500, 6000];
  let lastError: unknown = null;
  for (const delay of delays) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    try {
      const res = await fetch(url, { signal });
      if (res.ok) return await res.arrayBuffer();
      if (res.status < 500) return null;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") throw err;
      lastError = err;
    }
  }
  if (lastError) throw new Error("The recording could not be loaded. Check the connection and press Play again.");
  return null;
}

/**
 * Returns a pre-rendered clip as the MP3 it was saved as. Playback uses it directly, so nothing has to be
 * decoded while a phone's screen is off; the WAV export converts it with toWav.
 */
export async function fetchDemoAudio(cacheKey: string, signal?: AbortSignal): Promise<Blob | null> {
  const file = clipFile(cacheKey);
  if (!file) return null;
  const encoded = await loadClipBytes(file, signal);
  if (!encoded) return null;
  return new Blob([encoded], { type: "audio/mpeg" });
}

/** Converts a clip to 16-bit PCM WAV for the export; WAV clips pass through unchanged. */
export async function toWav(blob: Blob): Promise<Blob> {
  if (blob.type !== "audio/mpeg") return blob;
  const ctx = new OfflineAudioContext(1, 1, DEMO_SAMPLE_RATE);
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  return encodeWav(decoded.getChannelData(0), decoded.sampleRate);
}
