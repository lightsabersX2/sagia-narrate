// Records the sample stories with a local Kokoro server, so visitors hear them without a server.
//   npm run kokoro            (in another terminal, or docker compose up)
//   npm run render:demo       KOKORO_BASE_URL and KOKORO_MODEL as in .env
// Output: public/demo/kokoro/<story>/<n>.mp3, voice previews and manifest.json.
// The run resumes: a clip whose file already exists for the same text and voice is kept.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEMO_STORIES } from "../src/data/demoStories";
import { KOKORO_VOICES } from "../src/data/voices";
import { hashCacheKey } from "../src/services/audioCacheDb";
import { getNextTextChunk } from "../src/utils/textChunking";
import { fingerprintText, sanitizeTtsText } from "../src/utils/ttsText";

const BASE = process.env.KOKORO_BASE_URL || "http://127.0.0.1:8880";
const MODEL = process.env.KOKORO_MODEL || "mlx-community/Kokoro-82M-bf16";
const OUT = join(process.cwd(), "public/demo/kokoro");
const MANIFEST = join(OUT, "manifest.json");
// Kokoro reads about 12 to 18 characters a second at normal speed. Far outside that means a cut or a stall.
const MIN_CPS = 8;
const MAX_CPS = 25;

interface Manifest {
  version: 1;
  stories: Record<string, { voice: string; fingerprint: string; chunks: [number, number][] }>;
  files: Record<string, string>;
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

async function renderClip(text: string, voice: string, file: string): Promise<string> {
  const key = await hashCacheKey("kokoro", voice, 1, text);
  const target = join(OUT, file);
  usedFiles.add(file);
  if (manifest.files[key] === file && existsSync(target)) return key;

  const res = await fetch(`${BASE}/v1/audio/speech`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: text, voice, lang_code: voice.charAt(0), speed: 1, response_format: "wav" }),
  });
  if (!res.ok) throw new Error(`Kokoro returned ${res.status} for ${file}`);
  const wav = Buffer.from(await res.arrayBuffer());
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
    await renderClip(text, story.kokoroVoice, `${story.id}/${String(n).padStart(3, "0")}.mp3`);
    chunks.push([chunk.startPos, chunk.endPos]);
    pos = chunk.endPos;
    first = false;
  }
  manifest.stories[story.id] = { voice: story.kokoroVoice, fingerprint: fingerprintText(story.content), chunks };
  writeFileSync(MANIFEST, JSON.stringify(manifest));
  console.log(`${story.id}: ${chunks.length} clips in ${story.kokoroVoice}`);

  const sample = sanitizeTtsText(previewSentence(story.content));
  for (const voice of voicesForLanguage(story.language)) {
    await renderClip(sample, voice, `${story.id}/preview-${voice}.mp3`);
  }
  console.log(`${story.id}: voice previews done`);
}

for (const [key, file] of Object.entries(manifest.files)) {
  if (!usedFiles.has(file)) {
    delete manifest.files[key];
    rmSync(join(OUT, file), { force: true });
  }
}
writeFileSync(MANIFEST, JSON.stringify(manifest));
rmSync(scratch, { recursive: true, force: true });

if (warnings.length) {
  console.log(`\n${warnings.length} clips to listen to before release:`);
  for (const w of warnings) console.log(`  ${w}`);
} else {
  console.log("\nEvery clip has a normal reading speed.");
}
