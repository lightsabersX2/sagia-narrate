# Sagia Narrate — Local Operations & AI Agent Handoff

> Purpose: Give a local developer or AI coding agent everything needed to run, verify, debug, publish, and extend **Sagia Narrate** (*"Every story, read aloud"*, formerly Sagia Voice) locally on macOS (including offline **Kokoro-82M** TTS) and on GitHub under **Apache-2.0**.

---

## 1. Stack & Architecture

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `motion/react`
- **Backend:** Express 4 (`server.ts`), compiled with `esbuild` to `dist/server.cjs` for production, served via Vite middleware (`tsx server.ts`) in development
- **TTS Engines (3 selectable modes):**
  1. **Gemini Cloud** — `POST /api/tts` → `@google/genai` (`gemini-3.1-flash-tts-preview`)
  2. **Kokoro AI (Local / Self-hosted)** — `POST /api/tts/kokoro` → OpenAI-compatible `POST ${KOKORO_BASE_URL}/v1/audio/speech` (works with `mlx-audio` on Apple Silicon or `Kokoro-FastAPI` in Docker)
  3. **Device (Offline)** — Browser `window.speechSynthesis` (note: macOS restricts neural Siri voices from browsers at the OS level; Edge exposes Microsoft Natural online voices)

### Key Files

| Path | Role |
| --- | --- |
| `server.ts` | Express server, `/api/health`, `/api/tts`, `/api/tts/kokoro`, `/api/tts/kokoro/status`, rate limiting, input validation |
| `vite.config.ts` | Vite config (do **not** expose `GEMINI_API_KEY` via `define`) |
| `src/App.tsx` | Root state (`stories`, `activeStoryId`, `totalTokens`), shared `editorTextareaRef`, safe `handlePatchStory` |
| `src/components/Player.tsx` | Audio & `speechSynthesis` queue engine, Media Session API, quota auto-fallback, WAV export orchestration |
| `src/components/VoicePicker.tsx` | Searchable, language-grouped voice selector with quality/local badges & one-click preview |
| `src/components/ChapterBar.tsx` | Chapter/section jump dropdown and prev/next controls |
| `src/components/AudioToolsBar.tsx` | Pronunciation trigger, Export WAV progress bar, IndexedDB cache stats/clear, flagged-chunk review UI |
| `src/components/PronunciationSheet.tsx` | Per-story + global `word → sounds-like` dictionary modal with frequency-ranked story word scanner |
| `src/components/StoryEditor.tsx` | Title/content editor (only resets on `story.id` change so playback auto-saves never wipe drafts), `.txt` upload |
| `src/components/Bookmarks.tsx` | Saved stories sidebar |
| `src/components/UsageMeter.tsx` | Session Gemini token & estimated USD display (no external IP lookup) |
| `src/services/ttsService.ts` | Client TTS calls, two-tier memory + IndexedDB cache, `TtsError`, transient-only retry (no retry on `4xx`/`429`) |
| `src/services/audioCacheDb.ts` | Persistent IndexedDB WAV chunk cache (`sagia_voice_audio_cache`, SHA-256 keys, LRU cap: 150 chunks / 100 MB) |
| `src/services/storageService.ts` | `localStorage` CRUD (`sagia_voice_stories`, migrates legacy `aura_narrator_stories`), schema validation |
| `src/utils/textChunking.ts` | Sentence/paragraph-aware chunker (260 chars first chunk, 700 chars subsequent) |
| `src/utils/chapters.ts` | Explicit heading parser (`Chapter 1`, `# Title`, `Prologue`, etc.) with paragraph-section fallback |
| `src/utils/pronunciation.ts` | Global lexicon storage (`sagia_voice_global_lexicon`), whole-word regex replacement, word-candidate scanner |
| `src/utils/audioQuality.ts` | PCM WAV header parser & signal checks (near-empty, >1.8s internal silence, clipping, abrupt tail, pacing) |
| `src/utils/wavExport.ts` | Stitches 16-bit PCM WAV chunks (220ms gap) + Screen Wake Lock + safe filename download |
| `src/components/GlossaryModal.tsx` | Per-story vocabulary glossary & spaced-repetition review modal |
| `src/components/SpeedSliderPopover.tsx` | Material 3 split-track playback speed popover (`0.5×`–`2.5×`) |
| `src/components/DesignSystemPage.tsx` | Internal palette comparison workbench, reachable **only** via direct `#design-system` URL hash (footer link removed) |
| `src/data/themes.ts` | M3 Expressive light/dark theme tokens (`Plum & Coral` default, `Iris & Electric Lime`, `Cobalt & Citrus`, `Alabaster & Plum` public; `Paper & Honey` & `Stone & Caramel` internal) |
| `src/data/voices.ts` | Gemini & Kokoro v1.0 voice catalogs + `Intl.DisplayNames` grouping & quality sorting for OS voices |
| `ROADMAP.md` | Product strategy (zero-cost web demo, `kokoro-js`, Apache-2.0 release) and phased milestones (`v1.0`–`v1.3`) |

---

## 2. Quick Start on macOS

### Prerequisites
- **Node.js 20+** (recommended: `node -v`)
- **Optional (for Kokoro offline neural voices):**
  - Apple Silicon Mac (M1–M4): Python 3.10+ (`mlx-audio`, uses Metal GPU — fastest)
  - Any Mac / Linux: Docker (`Kokoro-FastAPI`)

### Install & Configure
```bash
npm install
cp .env.example .env
```

Edit `.env` (never commit `.env` to git):
```env
# Optional: only needed for Gemini Cloud tab
GEMINI_API_KEY="your-gemini-api-key"

# Optional: enables Kokoro AI tab
KOKORO_BASE_URL="http://localhost:8880"

# Optional: defaults to 3000
APP_PORT=3000
```

### Start the App
```bash
# Development (Express + Vite middleware with hot reload)
npm run dev
# -> http://localhost:3000

# Production build & run
npm run build
npm start
```

---

## 3. Running Kokoro-82M Locally on Mac

Start **one** of the two servers below before selecting **Kokoro AI** in the UI:

### Option A: `mlx-audio` (Recommended on Apple Silicon M1–M4)
```bash
npm run kokoro   # scripts/kokoro-mac.sh: reuses a server on :8880 or a shared `kokoro` command (on Adam's Mac ~/.agents/bin/kokoro), otherwise creates .venv-kokoro with pinned mlx-audio, misaki and the spaCy model
```
Set `KOKORO_MODEL="mlx-community/Kokoro-82M-bf16"` in `.env`. mlx-audio rejects the model name `kokoro`, and it needs `lang_code` (the first letter of the voice id), which `server.ts` now sends; without it every voice is read with the US English phonemiser.

### Option B: Docker (`Kokoro-FastAPI`)
```bash
docker compose up   # app + ghcr.io/remsky/kokoro-fastapi-cpu:v0.10.0
```

### Verify Server Connection
```bash
# Health check
curl http://localhost:3000/api/health

# Kokoro proxy status (should return {"configured":true,"reachable":true})
curl http://localhost:3000/api/tts/kokoro/status

# Smoke-test synthesis
curl -X POST http://localhost:3000/api/tts/kokoro \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from Kokoro.","voice":"af_heart","speed":1}' \
  | head -c 160
```

> **Note:** `KOKORO_BASE_URL` is read strictly from server environment variables (never from request bodies). Keep it pointing at a trusted local or private-network server.

---

## 4. npm Scripts & Verification

| Command | Description |
| --- | --- |
| `npm run dev` | Runs `tsx server.ts` on `http://localhost:3000` |
| `npm run lint` | Runs `tsc --noEmit` (strict null/function/bind checks enabled) |
| `npm run build` | Builds frontend (`vite build`) + bundles server (`dist/server.cjs`) |
| `npm start` | Serves built app with `node dist/server.cjs` (`NODE_ENV=production` recommended) |
| `npm run clean` | Removes `dist/` |

**Agent check after any code change:** Run `npm run lint && npm run build`.

---

## 5. Browser Storage & Resetting State

- **`localStorage` keys:**
  - `sagia_voice_stories` — saved stories, `lastReadPosition`, `bookmarks`, per-story `lexicon`
  - `sagia_voice_global_lexicon` — global `word → sounds-like` pronunciation rules
- **`IndexedDB` database:**
  - `sagia_voice_audio_cache` (object store `chunks`) — cached WAV blobs keyed by SHA-256 of `engine|voice|speed|resolvedText`
  - Can also be cleared directly via the trash icon next to `X cached (Y MB)` in the player.

---

## 6. Security & Reliability Invariants (Keep These Intact)

1. **Never inline `GEMINI_API_KEY` into `vite.config.ts`.** All API calls must stay server-side in `server.ts`.
2. **Keep voice allowlists & text caps in `server.ts`.** Both `/api/tts` and `/api/tts/kokoro` validate `voice` against an explicit `Set` and cap `text` at `2000` characters.
3. **Never log raw story text on the server.** Log only voice ID and character count.
4. **Never retry `4xx` / `429` errors in `ttsService.ts`.** Gemini free-tier TTS is 3 req/min and 10 req/day; retrying `429` triggers a retry storm.
5. **Preserve the session token & ref pattern in `Player.tsx`.** Async chunk generation checks `sessionIdRef.current` to prevent stale closures and race conditions on stop/seek/fallback.
6. **Keep `StoryEditor.tsx` effect keyed on `story?.id` only.** Otherwise playback auto-save overwrites unsaved edits.

---

## 7. High-Value Next Steps (Backlog for Local Agent)

- **Install `@types/react` and `@types/react-dom`** and switch `tsconfig.json` to full `"strict": true`.
- **EPUB import + section toggle:** Add `jszip` or `fflate` to unzip DRM-free `.epub` files client-side, parse `nav.xhtml`/`toc.ncx`, and let users exclude front matter/footnotes.
- **Chaptered M4B / AAC export:** On Mac, add an optional server route invoking local `ffmpeg` to encode stitched WAV + chapter metadata into `.m4b` for Apple Books / BookPlayer.
- **In-browser Kokoro (`kokoro-js`):** Optional Web Worker engine using `onnx-community/Kokoro-82M-v1.0-ONNX` (WebGPU/WASM, Apache-2.0, ~86 MB quantized `q8` download cached in browser) so hosted web users can run Kokoro with **$0 hosting cost** and 100% privacy. See `ROADMAP.md` for details.
- **Pre-rendered static demo stories:** Bundle 2–3 public-domain clips (`.opus` + word-timing JSON in `/public/demo/`) so public web visitors hear studio-grade narration instantly before downloading the `kokoro-js` model.
- **Unit tests:** Add `vitest` tests for `textChunking.ts`, `chapters.ts`, `pronunciation.ts`, `audioQuality.ts`, and `wavExport.ts`.

---

## 8. Release status (2026-12-07)

Done on `dev`: AI Studio screenshots and `metadata.json` moved out of the repo, Apache-2.0 `LICENSE`, `THIRD_PARTY_NOTICES.md`, `public-release.json`, new `README.md`, self-hosted fonts, contact link to GitHub Issues, AI Studio user agent removed, `#design-system` only in dev builds, server bound to `127.0.0.1` unless `APP_HOST` is set, vitest tests, CI, `Dockerfile` and `docker-compose.yml`.

### Pre-rendered sample stories

- `src/data/demoStories.ts` holds the three sample stories and the Kokoro voice each is recorded in. `storageService.ts` adds a sample story once to every library, and never again after the user deletes it (`sagia_voice_demo_seeded`).
- `npm run render:demo` (with a Kokoro server running) records every chunk exactly as the player chunks the story from position 0, plus voice previews, into `public/demo/kokoro/` with `manifest.json`. It resumes and flags clips with an unusual characters-per-second rate.
- `src/services/demoAudio.ts` loads the manifest. `generateKokoroTTS` serves a recorded clip when the cache key matches, and uses the 1.0× clip with `audio.playbackRate` for other speeds. The player snaps seeks to recorded chunk starts (`demoChunkAt`). A story whose text changed no longer matches its fingerprint and falls back to live generation.
- Changing the chunker, `sanitizeTtsText` or a sample story's text invalidates the recordings: run `npm run render:demo` again.

### Static web build

`npm run build:web` builds `dist-web/` with `VITE_STATIC_DEMO=true` and base `/tools/sagia/`. There is no server. A sample story switches to the engine and voice it was recorded in. Gemini shows only for a story recorded with Gemini. Other text falls back to device voices with a notice that offers Kokoro in the browser (`src/services/browserKokoro.ts`, `src/workers/kokoroWorker.ts`, kokoro-js 1.2.1, model onnx-community/Kokoro-82M-v1.0-ONNX, about 90 MB, English voices only; kokoro-js cannot pin a model revision). Single-word pronunciation uses device voices.

### Word highlighting

Device voices report word boundaries. Audio clips do not, so `src/utils/wordTiming.ts` estimates the spoken word from the clip's progress, weighting by word length and punctuation pauses, and the player drives it with requestAnimationFrame.

## 9. Open Questions to Confirm Before Release

- **Footer contact:** resolved. The footer links to GitHub Issues and circuitgarden.dev/tools; no personal e-mail anywhere in the app or repo.
- **Public web hosting target:** Deploy static showcase + `kokoro-js` on GitHub Pages / Cloudflare Pages (zero server cost), or keep GitHub repo as local-first download only for `v1.0`?
- **Default theme choice:** `Plum & Coral` (`serafina`) is currently the default light & dark theme (`src/index.css` + `Header.tsx`). Confirm whether to keep `Plum & Coral` or swap default to `Iris & Electric Lime`.
- **Internal theme presets (`Paper & Honey`, `Stone & Caramel`):** Currently hidden from the public Appearance popover (which shows `Plum & Coral`, `Iris & Electric Lime`, `Cobalt & Citrus`, `Alabaster & Plum`) and only visible in `#design-system`. Prune them from `src/data/themes.ts` or keep for reference?
- **Showcase demo languages:** Which 2–3 public-domain sample stories/languages should get pre-rendered `.opus` audio for the `v1.1` web demo (e.g., English + Swedish + Spanish/French)?
- **Optional BYOK UI on the web:** Allow visitors to paste their own Gemini API key stored only in `localStorage`/`sessionStorage` for hosted demos, or keep API keys strictly server-side in `.env`?

