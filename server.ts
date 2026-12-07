import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI, Modality } from "@google/genai";

const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const ALLOWED_KOKORO_VOICES = new Set([
  "af_heart", "af_bella", "af_sarah", "af_nicole", "af_nova", "af_sky",
  "af_alloy", "af_aoede", "af_jessica", "af_kore", "af_river",
  "am_adam", "am_michael", "am_fenrir", "am_liam", "am_echo",
  "am_eric", "am_onyx", "am_puck", "am_santa",
  "bf_emma", "bf_alice", "bf_isabella", "bf_lily",
  "bm_george", "bm_daniel", "bm_fable", "bm_lewis",
  "ef_dora", "em_alex", "ff_siwis", "if_sara", "im_nicola",
  "pf_dora", "pm_alex", "jf_alpha", "jf_gongitsune", "jm_kurosu",
  "zf_xiaobei", "zm_yunxi", "hf_alpha", "hm_omega",
]);
const MAX_TEXT_LENGTH = 2000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;

function getKokoroBaseUrl(): string | null {
  const raw = process.env.KOKORO_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

const ipRequestTimestamps = new Map<string, number[]>();

let aiClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getAiClient(apiKey: string): GoogleGenAI {
  if (!aiClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "sagia-narrate",
        },
      },
    });
  }
  return aiClient;
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const recent = (ipRequestTimestamps.get(ip) ?? []).filter((t) => t > windowStart);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    ipRequestTimestamps.set(ip, recent);
    return true;
  }

  recent.push(now);
  ipRequestTimestamps.set(ip, recent);

  // Prevent unbounded growth across long sessions
  if (ipRequestTimestamps.size > 1000) {
    for (const [key, timestamps] of ipRequestTimestamps) {
      if (timestamps.every((t) => t <= windowStart)) {
        ipRequestTimestamps.delete(key);
      }
    }
  }
  return false;
}

function sanitizeTtsText(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractErrorStatus(error: unknown): number {
  if (typeof error === "object" && error !== null) {
    const err = error as { status?: unknown; code?: unknown; message?: unknown };
    if (typeof err.status === "number" && err.status >= 400 && err.status < 600) {
      return err.status;
    }
    if (typeof err.code === "number" && err.code >= 400 && err.code < 600) {
      return err.code;
    }
    if (typeof err.message === "string") {
      if (err.message.includes("429") || err.message.includes("RESOURCE_EXHAUSTED")) {
        return 429;
      }
      if (err.message.includes("401") || err.message.includes("UNAUTHENTICATED")) {
        return 401;
      }
      if (err.message.includes("403") || err.message.includes("PERMISSION_DENIED")) {
        return 403;
      }
      if (err.message.includes("400") || err.message.includes("INVALID_ARGUMENT")) {
        return 400;
      }
    }
  }
  return 500;
}

async function startServer() {
  const app = express();
  // Always default to 3000 (the hosting environment uses PORT=8080 for its own proxy)
  const PORT = Number(process.env.APP_PORT) || 3000;

  app.use(express.json({ limit: "32kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/tts", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (isRateLimited(clientIp)) {
      return res.status(429).json({
        code: "RATE_LIMITED",
        error: "Too many narration requests. Please wait a moment and try again.",
      });
    }

    try {
      const { text, voice } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required and must be a non-empty string." });
      }

      const selectedVoice = voice === undefined ? "Kore" : voice;
      if (typeof selectedVoice !== "string" || !ALLOWED_VOICES.has(selectedVoice)) {
        return res.status(400).json({ error: "Unsupported voice selection." });
      }

      const sanitizedText = sanitizeTtsText(text);
      if (!sanitizedText) {
        return res.json({ base64Audio: null, mimeType: null, tokenCount: 0 });
      }

      if (sanitizedText.length > MAX_TEXT_LENGTH) {
        return res.status(400).json({
          error: `Text chunk exceeds maximum length of ${MAX_TEXT_LENGTH} characters.`,
        });
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: "Cloud TTS is not configured on the server. Add GEMINI_API_KEY or switch to Device TTS.",
        });
      }

      const ai = getAiClient(apiKey);
      console.log(`[Server] Generating TTS (voice=${selectedVoice}, chars=${sanitizedText.length})`);

      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: sanitizedText }] }],
        config: {
          seed: 42,
          temperature: 0.1,
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data ?? null;
      const mimeType = inlineData?.mimeType ?? "audio/L16;codec=pcm;rate=24000";
      const tokenCount =
        response.usageMetadata?.totalTokenCount ?? Math.ceil(sanitizedText.length / 4);

      return res.json({ base64Audio, mimeType, tokenCount });
    } catch (error: unknown) {
      const status = extractErrorStatus(error);
      console.error(`[Server] TTS generation failed (status=${status})`);

      if (status === 429) {
        return res.status(429).json({
          code: "QUOTA_EXHAUSTED",
          error: "Gemini TTS quota or rate limit reached. Try again later or use Device TTS.",
        });
      }
      if (status === 401 || status === 403) {
        return res.status(status).json({
          error: "Invalid or unauthorized Gemini API key configured on the server.",
        });
      }
      if (status === 400) {
        return res.status(400).json({
          error: "Invalid text-to-speech request.",
        });
      }
      return res.status(502).json({
        error: "Unable to generate cloud audio right now. Please try again.",
      });
    }
  });

  app.get("/api/tts/kokoro/status", async (_req, res) => {
    const baseUrl = getKokoroBaseUrl();
    if (!baseUrl) {
      return res.json({ configured: false, reachable: false });
    }
    try {
      const check = await fetch(`${baseUrl}/v1/models`, {
        method: "GET",
        signal: AbortSignal.timeout(2500),
      });
      return res.json({ configured: true, reachable: check.ok || check.status === 404 });
    } catch {
      return res.json({ configured: true, reachable: false });
    }
  });

  app.post("/api/tts/kokoro", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (isRateLimited(clientIp)) {
      return res.status(429).json({
        code: "RATE_LIMITED",
        error: "Too many narration requests. Please wait a moment and try again.",
      });
    }

    const baseUrl = getKokoroBaseUrl();
    if (!baseUrl) {
      return res.status(503).json({
        code: "KOKORO_NOT_CONFIGURED",
        error: "Kokoro server is not configured. Set KOKORO_BASE_URL in your server environment.",
      });
    }

    try {
      const { text, voice, speed } = req.body ?? {};
      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Text is required and must be a non-empty string." });
      }

      const selectedVoice = voice === undefined ? "af_heart" : voice;
      if (typeof selectedVoice !== "string" || !ALLOWED_KOKORO_VOICES.has(selectedVoice)) {
        return res.status(400).json({ error: "Unsupported Kokoro voice selection." });
      }

      const numericSpeed = typeof speed === "number" && Number.isFinite(speed) ? speed : 1.0;
      const clampedSpeed = Math.max(0.5, Math.min(2.0, numericSpeed));

      const sanitizedText = sanitizeTtsText(text);
      if (!sanitizedText) {
        return res.json({ base64Audio: null, mimeType: null, tokenCount: 0 });
      }

      if (sanitizedText.length > MAX_TEXT_LENGTH) {
        return res.status(400).json({
          error: `Text chunk exceeds maximum length of ${MAX_TEXT_LENGTH} characters.`,
        });
      }

      console.log(`[Server] Generating Kokoro TTS (voice=${selectedVoice}, chars=${sanitizedText.length})`);

      const upstream = await fetch(`${baseUrl}/v1/audio/speech`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.KOKORO_MODEL || "kokoro",
          input: sanitizedText,
          voice: selectedVoice,
          // Kokoro voice ids start with their language code (a = US English, f = French, ...).
          lang_code: selectedVoice.charAt(0),
          speed: clampedSpeed,
          response_format: "wav",
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!upstream.ok) {
        console.error(`[Server] Kokoro upstream failed (status=${upstream.status})`);
        return res.status(upstream.status >= 500 ? 502 : upstream.status).json({
          error: "Kokoro server could not generate audio for this chunk.",
        });
      }

      const contentType = upstream.headers.get("content-type") || "audio/wav";
      const arrayBuffer = await upstream.arrayBuffer();
      const base64Audio = Buffer.from(arrayBuffer).toString("base64");

      return res.json({ base64Audio, mimeType: contentType, tokenCount: 0 });
    } catch (error: unknown) {
      console.error("[Server] Kokoro TTS request failed:", error instanceof Error ? error.name : "error");
      return res.status(503).json({
        code: "KOKORO_UNREACHABLE",
        error: "Could not reach the Kokoro server. Make sure it is running and KOKORO_BASE_URL is reachable.",
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    const indexPath = path.join(distPath, "index.html");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      if (!fs.existsSync(indexPath)) {
        return res.status(503).send("Application build not found. Run npm run build first.");
      }
      return res.sendFile(indexPath);
    });
  }

  // Only this computer can reach the server unless APP_HOST says otherwise (Docker sets 0.0.0.0).
  const HOST = process.env.APP_HOST || "127.0.0.1";
  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
