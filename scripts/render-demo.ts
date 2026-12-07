// Records the sample stories, so visitors hear them without a server.
//   Kokoro stories: npm run kokoro (or docker compose up), KOKORO_BASE_URL and KOKORO_MODEL as in .env.
//   Gemini stories: npm run dev with GEMINI_API_KEY set; SAGIA_URL points at it (default http://127.0.0.1:3000).
//     Gemini costs money per clip, so the run stops at the first error instead of retrying.
//   npm run render:demo
// Output: public/demo/kokoro/<story>/<n>.mp3, voice previews and manifest.json.
// The run resumes: a clip whose file already exists for the same text and voice is kept.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEMO_STORIES } from "../src/data/demoStories";
import { KOKORO_VOICES } from "../src/data/voices";
import { hashCacheKey } from "../src/services/audioCacheDb";
import { applyPronunciationLexicon } from "../src/utils/pronunciation";
import { getNextTextChunk } from "../src/utils/textChunking";
import { fingerprintText, sanitizeTtsText } from "../src/utils/ttsText";

const BASE = process.env.KOKORO_BASE_URL || "http://127.0.0.1:8880";
const SAGIA = process.env.SAGIA_URL || "http://127.0.0.1:3000";
const MODEL = process.env.KOKORO_MODEL || "mlx-community/Kokoro-82M-bf16";
const OUT = join(process.cwd(), "public/demo/kokoro");
const MANIFEST = join(OUT, "manifest.json");
// Kokoro reads about 12 to 18 characters a second at normal speed. Far outside that means a cut or a stall.
const MIN_CPS = 8;
const MAX_CPS = 25;

interface Manifest {
  version: 1;
  stories: Record<string, { engine: "kokoro" | "gemini"; voice: string; fingerprint: string; chunks: [number, number][] }>;
  files: Record<string, string>;
  spoken?: Record<string, string>;
}

const manifest: Manifest = existsSync(MANIFEST)
  ? JSON.parse(readFileSync(MANIFEST, "utf8"))
  : { version: 1, stories: {}, files: {} };
const usedFiles = new Set<string>();
const warnings: string[] = [];
const scratch = join(tmpdir(), `sagia-render-${process.pid}`);
mkdirSync(scratch, { recursive: true });

function wavSeconds(buf: Buffer): number {
  const rate = buf.readUInt32LE(24);
  const dataIdx = buf.indexOf("data", 12);
  const bytes = buf.readUInt32LE(dataIdx + 4);
  return bytes / (rate * 2);
}

function pcmToWav(pcm: Buffer, rate: number): Buffer {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function synthesise(engine: "kokoro" | "gemini", text: string, voice: string, file: string): Promise<Buffer> {
  if (engine === "kokoro") {
    const res = await fetch(`${BASE}/v1/audio/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, input: text, voice, lang_code: voice.charAt(0), speed: 1, response_format: "wav" }),
    });
    if (!res.ok) throw new Error(`Kokoro returned ${res.status} for ${file}`);
    return Buffer.from(await res.arrayBuffer());
  }
  // The free Gemini tier allows a few requests a minute; wait between clips instead of retrying.
  await new Promise((r) => setTimeout(r, Number(process.env.GEMINI_GAP_MS ?? 21000)));
  const res = await fetch(`${SAGIA}/api/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice }),
  });
  const data = (await res.json()) as { base64Audio?: string; mimeType?: string; tokenCount?: number; error?: string };
  if (!res.ok || !data.base64Audio) throw new Error(`Gemini returned ${res.status} for ${file}: ${data.error ?? "no audio"}`);
  geminiTokens += data.tokenCount ?? 0;
  const bytes = Buffer.from(data.base64Audio, "base64");
  if ((data.mimeType ?? "").startsWith("audio/wav")) return bytes;
  const rate = Number((data.mimeType ?? "").match(/rate=(\d+)/)?.[1] ?? 24000);
  return pcmToWav(bytes, rate);
}

let geminiTokens = 0;

// Each clip is named after its cache key, so a changed clip gets a new address and no browser or CDN
// can serve an old recording for new text.
async function renderClip(
  engine: "kokoro" | "gemini",
  text: string,
  voice: string,
  folder: string,
  pronunciation: Record<string, string> = {},
): Promise<string> {
  // The cache key stays the displayed text, so the player finds the clip; the voice hears the respelling.
  const key = await hashCacheKey(engine, voice, 1, text);
  const spoken = applyPronunciationLexicon(text, pronunciation);
  const file = `${folder}/${key}.mp3`;
  const target = join(OUT, file);
  usedFiles.add(file);
  manifest.spoken ??= {};
  const spokenOk = spoken === text || manifest.spoken[key] === fingerprintText(spoken);
  if (manifest.files[key] === file && existsSync(target) && spokenOk) return key;
  const earlier = manifest.files[key] && join(OUT, manifest.files[key]);
  if (spokenOk && earlier && earlier !== target && existsSync(earlier)) {
    renameSync(earlier, target);
    manifest.files[key] = file;
    return key;
  }

  const wav = await synthesise(engine, spoken, voice, file);
  if (spoken !== text) manifest.spoken[key] = fingerprintText(spoken);
  const seconds = wavSeconds(wav);
  const cps = text.length / seconds;
  if (cps < MIN_CPS || cps > MAX_CPS) warnings.push(`${file}: ${cps.toFixed(1)} characters a second (${seconds.toFixed(1)} s for ${text.length} characters)`);

  const wavPath = join(scratch, "clip.wav");
  writeFileSync(wavPath, wav);
  mkdirSync(join(target, ".."), { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wavPath, "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "56k", target]);
  manifest.files[key] = file;
  writeFileSync(MANIFEST, JSON.stringify(manifest));
  return key;
}

function previewSentence(content: string): string {
  const sampleRaw = content.trim().slice(0, 120);
  const sentenceMatch = sampleRaw.match(/^[\s\S]*?[.!?](?=\s|$)/);
  return sentenceMatch?.[0]?.trim() || sampleRaw;
}

function voicesForLanguage(language: string): string[] {
  const prefix = language === "French" ? ["f"] : language === "English" ? ["a", "b"] : [];
  return KOKORO_VOICES.map((v) => v.id).filter((id) => prefix.includes(id.charAt(0)));
}

for (const story of DEMO_STORIES) {
  const chunks: [number, number][] = [];
  let pos = 0;
  let first = true;
  for (;;) {
    const chunk = getNextTextChunk(story.content, pos, first);
    if (!chunk) break;
    const text = sanitizeTtsText(chunk.text);
    const n = chunks.length;
    process.stdout.write(`${story.id} ${n + 1}\r`);
    await renderClip(story.engine, text, story.voice, story.id, story.pronunciation);
    chunks.push([chunk.startPos, chunk.endPos]);
    pos = chunk.endPos;
    first = false;
  }
  manifest.stories[story.id] = { engine: story.engine, voice: story.voice, fingerprint: fingerprintText(story.content), chunks };
  writeFileSync(MANIFEST, JSON.stringify(manifest));
  console.log(`${story.id}: ${chunks.length} clips in ${story.voice}`);

  if (story.engine === "kokoro") {
    const sample = sanitizeTtsText(previewSentence(story.content));
    for (const voice of voicesForLanguage(story.language)) {
      await renderClip("kokoro", sample, voice, story.id);
    }
    console.log(`${story.id}: voice previews done`);
  }
}

for (const [key, file] of Object.entries(manifest.files)) {
  if (!usedFiles.has(file)) {
    delete manifest.files[key];
    rmSync(join(OUT, file), { force: true });
  }
}
writeFileSync(MANIFEST, JSON.stringify(manifest));
rmSync(scratch, { recursive: true, force: true });

if (geminiTokens) console.log(`Gemini used ${geminiTokens} tokens in this run.`);
if (warnings.length) {
  console.log(`\n${warnings.length} clips to listen to before release:`);
  for (const w of warnings) console.log(`  ${w}`);
} else {
  console.log("\nEvery clip has a normal reading speed.");
}
