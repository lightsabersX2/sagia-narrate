# Sagia Narrate architecture

How Sagia Narrate is built, for developers who want to run, change or extend it. Setup steps are in the [README](../README.md).

## Stack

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


## Browser storage

- **`localStorage` keys:**
  - `sagia_voice_stories` — saved stories, `lastReadPosition`, `bookmarks`, per-story `lexicon`
  - `sagia_voice_global_lexicon` — global `word → sounds-like` pronunciation rules
- **`IndexedDB` database:**
  - `sagia_voice_audio_cache` (object store `chunks`) — cached WAV blobs keyed by SHA-256 of `engine|voice|speed|resolvedText`
  - Can also be cleared directly via the trash icon next to `X cached (Y MB)` in the player.


## Rules that keep the app safe

1. **Never inline `GEMINI_API_KEY` into `vite.config.ts`.** All API calls must stay server-side in `server.ts`.
2. **Keep voice allowlists & text caps in `server.ts`.** Both `/api/tts` and `/api/tts/kokoro` validate `voice` against an explicit `Set` and cap `text` at `2000` characters.
3. **Never log raw story text on the server.** Log only voice ID and character count.
4. **Never retry `4xx` / `429` errors in `ttsService.ts`.** Gemini free-tier TTS is 3 req/min and 10 req/day; retrying `429` triggers a retry storm.
5. **Preserve the session token & ref pattern in `Player.tsx`.** Async chunk generation checks `sessionIdRef.current` to prevent stale closures and race conditions on stop/seek/fallback.
6. **Keep `StoryEditor.tsx` effect keyed on `story?.id` only.** Otherwise playback auto-save overwrites unsaved edits.


## Recordings, the web build and word highlighting

### Pre-rendered sample stories

- `src/data/demoStories.ts` holds the three sample stories and the Kokoro voice each is recorded in. `storageService.ts` adds a sample story once to every library, and never again after the user deletes it (`sagia_voice_demo_seeded`).
- `npm run render:demo` (with a Kokoro server running) records every chunk exactly as the player chunks the story from position 0, plus voice previews, into `public/demo/kokoro/` with `manifest.json`. It resumes and flags clips with an unusual characters-per-second rate.
- `src/services/demoAudio.ts` loads the manifest. `generateKokoroTTS` serves a recorded clip when the cache key matches, and uses the 1.0× clip with `audio.playbackRate` for other speeds. The player snaps seeks to recorded chunk starts (`demoChunkAt`). A story whose text changed no longer matches its fingerprint and falls back to live generation.
- Changing the chunker, `sanitizeTtsText` or a sample story's text invalidates the recordings: run `npm run render:demo` again.

### Static web build

`npm run build:web` builds `dist-web/` with `VITE_STATIC_DEMO=true` and base `/tools/sagia/`. There is no server. A sample story switches to the engine and voice it was recorded in. Gemini shows only for a story recorded with Gemini. Other text falls back to device voices with a notice that offers Kokoro in the browser (`src/services/browserKokoro.ts`, `src/workers/kokoroWorker.ts`, kokoro-js 1.2.1, model onnx-community/Kokoro-82M-v1.0-ONNX, about 90 MB, English voices only; kokoro-js cannot pin a model revision). Single-word pronunciation uses device voices.

### Word highlighting

Device voices report word boundaries. Audio clips do not, so `src/utils/wordTiming.ts` estimates the spoken word from the clip's progress, weighting by word length and punctuation pauses, and the player drives it with requestAnimationFrame.
