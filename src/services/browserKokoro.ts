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

const touchFirst = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;

let worker: Worker | null = null;
let nextId = 1;
type Job = {
  id: number;
  text: string;
  voice: string;
  speed: number;
  resolve: (blob: Blob) => void;
  reject: (error: Error) => void;
  cleanup: () => void;
};

const pending = new Map<number, Job>();
let activeId: number | null = null;

function resetWorker(error: Error): void {
  worker?.terminate();
  worker = null;
  activeId = null;
  for (const job of pending.values()) {
    job.cleanup();
    job.reject(error);
  }
  pending.clear();
}

// Seeking, previews, and playback can all request audio. Send just one job at a
// time: aborting a promise does not interrupt an ONNX inference already running.
function sendNext(): void {
  if (activeId !== null) return;
  const job = pending.values().next().value;
  if (!job) return;
  activeId = job.id;
  try {
    getWorker().postMessage({ id: job.id, text: job.text, voice: job.voice, speed: job.speed, touchFirst: touchFirst() });
  } catch {
    failWorker();
  }
}

function failWorker(): void {
  const error = new Error("Kokoro stopped before completing the request. Try again or switch to your device’s voice.");
  resetWorker(error);
  emit({ loaded: 0, total: 0, ready: false, error: error.message });
}

function getWorker(): Worker {
  if (!worker) {
    const instance = new Worker(new URL("../workers/kokoroWorker.ts", import.meta.url), { type: "module" });
    worker = instance;
    instance.onerror = (event) => {
      event.preventDefault();
      if (worker === instance) failWorker();
    };
    instance.onmessageerror = () => {
      if (worker === instance) failWorker();
    };
    instance.onmessage = (event) => {
      if (worker !== instance) return;
      const msg = event.data;
      if (msg.type === "progress") emit({ loaded: msg.loaded, total: msg.total });
      else if (msg.type === "ready") emit({ ready: true, error: undefined });
      else if (msg.type === "audio" || msg.type === "error") {
        if (msg.type === "audio") emit({ ready: true, error: undefined });
        else if (msg.id === -1 || pending.has(msg.id)) emit({ error: msg.message });
        if (msg.id !== activeId) return;

        const job = pending.get(msg.id);
        pending.delete(msg.id);
        activeId = null;
        if (job) {
          job.cleanup();
          if (msg.type === "audio") job.resolve(new Blob([msg.wav], { type: "audio/wav" }));
          else job.reject(new Error(msg.message));
        }
        sendNext();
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
  try {
    getWorker().postMessage({ type: "load", touchFirst: touchFirst() });
  } catch {
    failWorker();
  }
}

/** Removes the downloaded model from this browser and turns the engine off. */
export async function removeBrowserKokoro(): Promise<void> {
  try {
    localStorage.removeItem(ENABLED_KEY);
  } catch {
    // Nothing to remove.
  }
  resetWorker(new DOMException("Aborted", "AbortError"));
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
    const abort = () => {
      pending.delete(id);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const cleanup = () => signal?.removeEventListener("abort", abort);
    pending.set(id, { id, text, voice, speed, resolve, reject, cleanup });
    signal?.addEventListener("abort", abort, { once: true });
    sendNext();
  });
}
