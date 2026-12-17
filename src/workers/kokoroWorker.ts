/// <reference lib="webworker" />
import { KokoroTTS } from "kokoro-js";
import { kokoroBackend } from "../utils/kokoroBackend";

const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";

type Request = { id: number; text: string; voice: string; speed: number; touchFirst: boolean };

let ttsPromise: Promise<KokoroTTS> | null = null;

function load(touchFirst: boolean): Promise<KokoroTTS> {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const webgpu = !touchFirst && "gpu" in navigator && Boolean(await (navigator as any).gpu?.requestAdapter?.().catch(() => null));
      return KokoroTTS.from_pretrained(MODEL, {
        ...kokoroBackend(touchFirst, webgpu),
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status === "progress" && p.file?.endsWith(".onnx")) {
            self.postMessage({ type: "progress", loaded: p.loaded ?? 0, total: p.total ?? 0 });
          }
        },
      });
    })();
    ttsPromise.catch(() => {
      ttsPromise = null;
    });
  }
  return ttsPromise;
}

self.onmessage = async (event: MessageEvent<Request | { type: "load"; touchFirst: boolean }>) => {
  const msg = event.data;
  try {
    const tts = await load(msg.touchFirst);
    if ("type" in msg) {
      self.postMessage({ type: "ready" });
      return;
    }
    const audio = await tts.generate(msg.text, { voice: msg.voice as any, speed: msg.speed });
    const wav = await audio.toBlob().arrayBuffer();
    self.postMessage({ type: "audio", id: msg.id, wav }, [wav]);
  } catch (err) {
    self.postMessage({ type: "error", id: "id" in msg ? msg.id : -1, message: err instanceof Error ? err.message : String(err) });
  }
};
