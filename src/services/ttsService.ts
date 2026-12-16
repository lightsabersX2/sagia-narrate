import {
  hashCacheKey,
  getPersistentAudio,
  putPersistentAudio,
  deletePersistentAudio,
  clearPersistentAudioCache,
  getPersistentAudioStats,
  AudioCacheStats,
} from "./audioCacheDb";
import { sanitizeTtsText } from "../utils/ttsText";
import { IS_STATIC_DEMO, fetchDemoAudio, hasDemoAudio, loadDemoManifest } from "./demoAudio";
import { isBrowserKokoroEnabled, isBrowserKokoroVoice, synthesizeInBrowser } from "./browserKokoro";

const MAX_MEMORY_CACHE_ENTRIES = 30;
const MAX_TRANSIENT_ATTEMPTS = 3;

export interface TtsAudioResult {
  blob: Blob;
  tokenCount: number;
  fromCache: boolean;
  cacheKey: string;
  /** Set when a recording made at normal speed stands in for another speed. */
  playbackRate?: number;
}

export const DEMO_MISS_MESSAGE =
  "On this page, only the sample stories have recordings, each in its own voice. Run Sagia Narrate on your computer to hear your own text with Kokoro or Gemini.";

const memoryCache = new Map<string, { blob: Blob; tokenCount: number }>();

export class TtsError extends Error {
  readonly status: number;
  readonly isQuotaError: boolean;
  readonly isDemoMiss: boolean;

  constructor(message: string, status: number, isQuotaError = false, isDemoMiss = false) {
    super(message);
    this.name = "TtsError";
    this.status = status;
    this.isQuotaError = isQuotaError;
    this.isDemoMiss = isDemoMiss;
  }
}

function getMemoryCached(key: string): { blob: Blob; tokenCount: number } | undefined {
  const value = memoryCache.get(key);
  if (!value) return undefined;
  memoryCache.delete(key);
  memoryCache.set(key, value);
  return value;
}

function setMemoryCached(key: string, value: { blob: Blob; tokenCount: number }): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, value);
}

export async function invalidateCachedChunk(cacheKey: string): Promise<void> {
  memoryCache.delete(cacheKey);
  await deletePersistentAudio(cacheKey);
}

export async function clearAllAudioCache(): Promise<void> {
  memoryCache.clear();
  await clearPersistentAudioCache();
}

export async function getAudioCacheStats(): Promise<AudioCacheStats> {
  return getPersistentAudioStats();
}


function decodeBase64ToBytes(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function createWavBlob(pcmData: Uint8Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcmData.length;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  new Uint8Array(buffer, 44).set(pcmData);
  return new Blob([buffer], { type: "audio/wav" });
}

function audioBytesToBlob(bytes: Uint8Array, mimeType?: string | null): Blob {
  const normalized = (mimeType ?? "").toLowerCase();
  if (
    normalized.startsWith("audio/wav") ||
    normalized.startsWith("audio/mpeg") ||
    normalized.startsWith("audio/mp3") ||
    normalized.startsWith("audio/ogg") ||
    normalized.startsWith("audio/mp4") ||
    normalized.startsWith("audio/webm")
  ) {
    return new Blob([bytes.buffer as ArrayBuffer], { type: normalized.split(";")[0] });
  }

  const rateMatch = normalized.match(/rate=(\d+)/);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  return createWavBlob(bytes, Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 24000);
}

function waitWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const onAbort = () => {
      clearTimeout(timeout);
      reject(new DOMException("Aborted", "AbortError"));
    };

    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && (error.name === "AbortError" || error.message === "AbortError"))
  );
}

export async function generateGeminiTTS(
  text: string,
  voiceName = "Kore",
  signal?: AbortSignal,
  bypassCache = false,
): Promise<TtsAudioResult | null> {
  const sanitizedText = sanitizeTtsText(text);
  if (!sanitizedText) return null;

  const cacheKey = await hashCacheKey("gemini", voiceName, 1, sanitizedText);

  if (!bypassCache) {
    const memHit = getMemoryCached(cacheKey);
    if (memHit) return { ...memHit, fromCache: true, cacheKey };

    const diskHit = await getPersistentAudio(cacheKey);
    if (diskHit) {
      setMemoryCached(cacheKey, diskHit);
      return { ...diskHit, fromCache: true, cacheKey };
    }
  }

  await loadDemoManifest();
  if (hasDemoAudio(cacheKey)) {
    const blob = await fetchDemoAudio(cacheKey, signal);
    if (blob) {
      const entry = { blob, tokenCount: 0 };
      setMemoryCached(cacheKey, entry);
      return { ...entry, fromCache: true, cacheKey };
    }
  }
  if (IS_STATIC_DEMO) throw new TtsError(DEMO_MISS_MESSAGE, 404, false, true);

  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_TRANSIENT_ATTEMPTS; attempt++) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: sanitizedText, voice: voiceName }),
        signal,
      });

      if (!response.ok) {
        let message = `Server returned status ${response.status}`;
        let code: string | undefined;
        try {
          const errJson = (await response.json()) as { error?: string; code?: string };
          if (errJson.error) message = errJson.error;
          code = errJson.code;
        } catch {
          // Non-JSON error body
        }

        const isQuota =
          response.status === 429 ||
          code === "QUOTA_EXHAUSTED" ||
          code === "RATE_LIMITED";

        throw new TtsError(message, response.status, isQuota);
      }

      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

      const data = (await response.json()) as {
        base64Audio?: string | null;
        mimeType?: string | null;
        tokenCount?: number;
      };

      if (!data.base64Audio) return null;

      const bytes = decodeBase64ToBytes(data.base64Audio);
      const entry = {
        blob: audioBytesToBlob(bytes, data.mimeType),
        tokenCount: typeof data.tokenCount === "number" ? data.tokenCount : 0,
      };
      setMemoryCached(cacheKey, entry);
      void putPersistentAudio(cacheKey, entry.blob, entry.tokenCount);
      return { ...entry, fromCache: false, cacheKey };
    } catch (error: unknown) {
      if (isAbortError(error)) {
        throw new DOMException("Aborted", "AbortError");
      }

      if (error instanceof TtsError && error.status >= 400 && error.status < 500) {
        throw error;
      }

      lastError = error;
      if (attempt < MAX_TRANSIENT_ATTEMPTS - 1) {
        const backoffMs = Math.pow(2, attempt) * 1000 + Math.random() * 500;
        await waitWithAbort(backoffMs, signal);
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Failed to generate text-to-speech audio.");
}

export interface KokoroStatus {
  configured: boolean;
  reachable: boolean;
}

export async function checkKokoroStatus(signal?: AbortSignal): Promise<KokoroStatus> {
  if (IS_STATIC_DEMO) return { configured: true, reachable: true };
  try {
    const res = await fetch("/api/tts/kokoro/status", { signal });
    if (!res.ok) return { configured: false, reachable: false };
    const data = (await res.json()) as Partial<KokoroStatus>;
    return {
      configured: Boolean(data.configured),
      reachable: Boolean(data.reachable),
    };
  } catch {
    return { configured: false, reachable: false };
  }
}

export async function generateKokoroTTS(
  text: string,
  voiceName = "af_heart",
  speed = 1,
  signal?: AbortSignal,
  bypassCache = false,
): Promise<TtsAudioResult | null> {
  const sanitizedText = sanitizeTtsText(text);
  if (!sanitizedText) return null;

  const cacheKey = await hashCacheKey("kokoro", voiceName, speed, sanitizedText);
  const usesBrowserKokoro = IS_STATIC_DEMO && isBrowserKokoroEnabled() && isBrowserKokoroVoice(voiceName);

  if (!bypassCache) {
    const memHit = getMemoryCached(cacheKey);
    if (memHit) return { ...memHit, fromCache: true, cacheKey };

    const diskHit = await getPersistentAudio(cacheKey);
    if (diskHit) {
      if (!usesBrowserKokoro) setMemoryCached(cacheKey, diskHit);
      return { ...diskHit, fromCache: true, cacheKey };
    }
  }

  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  await loadDemoManifest();
  const demoKey = hasDemoAudio(cacheKey)
    ? cacheKey
    : speed !== 1
      ? await hashCacheKey("kokoro", voiceName, 1, sanitizedText)
      : null;
  if (demoKey && hasDemoAudio(demoKey)) {
    const blob = await fetchDemoAudio(demoKey, signal);
    if (blob) {
      const entry = { blob, tokenCount: 0 };
      if (demoKey === cacheKey) {
        setMemoryCached(cacheKey, entry);
        return { ...entry, fromCache: true, cacheKey };
      }
      return { ...entry, fromCache: true, cacheKey: demoKey, playbackRate: speed };
    }
  }

  if (usesBrowserKokoro) {
    const blob = await synthesizeInBrowser(sanitizedText, voiceName, speed, signal);
    const entry = { blob, tokenCount: 0 };
    // The playback queue already retains upcoming WAVs. Reuse older clips from disk.
    void putPersistentAudio(cacheKey, blob, 0);
    return { ...entry, fromCache: false, cacheKey };
  }

  if (IS_STATIC_DEMO) throw new TtsError(DEMO_MISS_MESSAGE, 404, false, true);

  const response = await fetch("/api/tts/kokoro", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: sanitizedText, voice: voiceName, speed }),
    signal,
  });

  if (!response.ok) {
    let message = `Kokoro server returned status ${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: string };
      if (errJson.error) message = errJson.error;
    } catch {
      // Ignore non-JSON body
    }
    throw new TtsError(message, response.status, response.status === 429);
  }

  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");

  const data = (await response.json()) as {
    base64Audio?: string | null;
    mimeType?: string | null;
  };
  if (!data.base64Audio) return null;

  const bytes = decodeBase64ToBytes(data.base64Audio);
  const entry = {
    blob: audioBytesToBlob(bytes, data.mimeType ?? "audio/wav"),
    tokenCount: 0,
  };
  setMemoryCached(cacheKey, entry);
  void putPersistentAudio(cacheKey, entry.blob, 0);
  return { ...entry, fromCache: false, cacheKey };
}
