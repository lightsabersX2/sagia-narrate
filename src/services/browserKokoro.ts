/**
 * Kokoro-82M running in the visitor's browser through kokoro-js (WebGPU, or WebAssembly as a fallback).
 * The model is downloaded once from Hugging Face, about 90 MB, and cached by the browser.
 * Only the English voices work here; kokoro-js has no phonemiser for other languages.
 */
const ENABLED_KEY = "sagia_voice_browser_kokoro";

export const BROWSER_KOKORO_DOWNLOAD_MB = 90;

export function isBrowserKokoroVoice(voice: string): boolean {
  return /^[ab][fm]_/.test(voice);
}

export function isBrowserKokoroEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === "on";
  } catch {
    return false;
  }
}

type Progress = { loaded: number; total: number; ready: boolean; error?: string };
const listeners = new Set<(p: Progress) => void>();
let progress: Progress = { loaded: 0, total: 0, ready: false };
function emit(next: Partial<Progress>) {
  progress = { ...progress, ...next };
  listeners.forEach((fn) => fn(progress));
}
export function onBrowserKokoroProgress(fn: (p: Progress) => void): () => void {
  listeners.add(fn);
  fn(progress);
  return () => listeners.delete(fn);
}

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (b: Blob) => void; reject: (e: Error) => void }>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("../workers/kokoroWorker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event) => {
      const msg = event.data;
      if (msg.type === "progress") emit({ loaded: msg.loaded, total: msg.total });
      else if (msg.type === "ready") emit({ ready: true, error: undefined });
      else if (msg.type === "audio") {
        emit({ ready: true });
        pending.get(msg.id)?.resolve(new Blob([msg.wav], { type: "audio/wav" }));
        pending.delete(msg.id);
      } else if (msg.type === "error") {
        emit({ error: msg.message });
        const p = pending.get(msg.id);
        if (p) {
          p.reject(new Error(msg.message));
          pending.delete(msg.id);
        }
      }
    };
  }
  return worker;
}

/** Turns the engine on and starts the one-time model download. */
export function enableBrowserKokoro(): void {
  try {
    localStorage.setItem(ENABLED_KEY, "on");
  } catch {
    // The choice then lasts only for this visit.
  }
  getWorker().postMessage({ type: "load" });
}

/** Removes the downloaded model from this browser and turns the engine off. */
export async function removeBrowserKokoro(): Promise<void> {
  try {
    localStorage.removeItem(ENABLED_KEY);
  } catch {
    // Nothing to remove.
  }
  worker?.terminate();
  worker = null;
  emit({ loaded: 0, total: 0, ready: false, error: undefined });
  if (typeof caches !== "undefined") {
    for (const name of await caches.keys()) {
      if (name.includes("transformers")) await caches.delete(name);
    }
  }
}

export function synthesizeInBrowser(text: string, voice: string, speed: number, signal?: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const id = nextId++;
    pending.set(id, { resolve, reject });
    signal?.addEventListener(
      "abort",
      () => {
        pending.delete(id);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
    getWorker().postMessage({ id, text, voice, speed });
  });
}
