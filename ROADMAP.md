# Sagia Narrate — Product Strategy & Roadmap

> *Every story, read aloud.*  
> A local-first, Material 3 Expressive audiobook reader and language-learning narrator supporting neural voices, live word/sentence highlighting, pronunciation lexicons, and spaced-repetition glossaries.

---

## The Core Distribution Problem (Honest Assessment)

Shipping an AI narrator on the open web creates a classic **zero-cost vs. voice-quality trap**:

- **Browser `speechSynthesis` works everywhere for $0**, but robotic OS voices undersell the app in the first 3 seconds — visitors assume the whole product feels cheap.
- **Requiring a Google/Gemini API key on first load** kills ~95% of casual visitors before they hear a single sentence.
- **Hosting Kokoro-82M yourself on a GPU server** costs money every month and turns a personal/open-source project into an ops burden.

### The Right Product Move: GitHub + Apache-2.0 + Hybrid Demo

Publishing **Sagia Narrate** on GitHub under **Apache-2.0** is a strong choice:
1. **Apache-2.0** aligns well with Kokoro-82M (also Apache-2.0) and the broader open-source voice/TTS ecosystem (`djui/narrate`, `mlx-audio`, `kokoro-fastapi`), includes an explicit patent grant, and keeps the door open for forks, contributors, or a future hosted version.
2. **You keep using it locally at full speed** (Apple Silicon `mlx-audio` or Docker Kokoro + optional Gemini Cloud) with zero compromises.
3. **You solve the web demo without paying for GPUs** using **two layered tricks**:
   - **Layer 1 — Pre-rendered static showcase stories ($0, instant wow):** Bundle 2–3 short public-domain stories (e.g., *The Ugly Duckling*, plus one Swedish/Spanish/French excerpt for language learners) with pre-generated Kokoro/Gemini `.opus` audio + word-timing JSON in `/public/demo/`. First-time visitors press Play and hear studio-grade narration in <200ms with live word highlighting and scrubbing — zero API key, zero server cost.
   - **Layer 2 — In-browser Kokoro via WebGPU / WASM (`kokoro-js`):** For any custom text the visitor pastes on the web, download the quantized `Kokoro-82M` ONNX model once (~86 MB `q8`, cached in the browser via Cache API / IndexedDB) and synthesize **directly on the user's device**. On modern laptops/phones with WebGPU it runs faster than real-time; on older devices it falls back to WASM or offline browser TTS. **$0 hosting cost, 100% private.**

### Engine Priority Matrix

| Mode | Where It Runs | Hosting Cost | Setup Friction | Best For |
| :--- | :--- | :--- | :--- | :--- |
| **Pre-rendered Demo Clips** | Static CDN (`.opus` + timings) | $0 | Zero | Instant first-impression web showcase |
| **In-Browser Kokoro (`kokoro-js`)** | User's WebGPU / WASM | $0 | One-time ~86 MB model cache | Pasting custom text on the public web |
| **Local Kokoro (`mlx-audio` / Docker)** | `localhost:8880` | $0 | 1 command (`docker compose up`) | Daily personal use, full books, fast WAV export |
| **Gemini Cloud TTS (BYOK)** | Google API | User's key | Paste key in `.env` or optional dialog | Expressive multi-lingual voices |
| **Device TTS (`speechSynthesis`)** | Browser OS | $0 | Zero | Instant fallback on low-power devices |

---

## Phased Roadmap

### v1.0 — Clean Open-Source Release (GitHub + Apache-2.0)
*Goal: Someone can star, clone, and run Sagia Narrate locally with great narration in under 2 minutes.*
- [x] Material 3 Expressive reader, collapsible desktop Library side sheet, animated mobile modal drawer
- [x] Curated light/dark themes (**Plum & Coral**, **Paper & Honey**, **Cobalt & Citrus**, **Iris & Electric Lime**)
- [x] Live word & sentence highlighting, hold-to-scrub timeline with scroll tracking
- [x] Language-learner toolkit: **Hear word** tap mode with word highlight, language filter pills, sort (`Last played`, `Added`, `A–Z`), pronunciation lexicon, glossary with spaced repetition
- [ ] Add `LICENSE` (Apache-2.0) and polished `README.md` with screenshots + 30s screen recording with audio
- [ ] Add `docker-compose.yml` pairing Sagia Narrate + `kokoro-fastapi` in one command
- [ ] Add Apple Silicon quickstart script (`mlx-audio` auto-launch alongside Vite/Express)
- [ ] Move sample story seeds cleanly so fresh installs feel welcoming

### v1.1 — Zero-Cost High-Impact Web Demo (GitHub Pages / Cloudflare Pages)
*Goal: Visitors immediately understand how good the app sounds without adding keys or running Docker.*
- [ ] Generate static `.opus` audio + word-alignment JSON for 2–3 bundled public-domain showcase stories (English + 1–2 extra languages)
- [ ] Show a subtle `"Studio sample"` pill on pre-rendered stories; seamlessly switch engines if the user edits text or pastes their own story
- [ ] Integrate **in-browser Kokoro (`kokoro-js` via Web Worker)** as a selectable voice engine with model download progress pill and WebGPU detection
- [ ] Add a clean, non-blocking `"Want faster/multi-language voices? Run locally or add a key"` drawer tip (never a hard paywall/key-wall on load)

### v1.2 — Language Learner Pro
*Goal: Make Sagia Narrate genuinely best-in-class for reading & listening in a second language.*
- [ ] Inline tap-to-translate tooltip (optional dictionary/local provider) alongside **Hear word**
- [ ] Slow-repeat pronunciation toggle (`0.75×` when tapping individual words in **Hear word** mode)
- [ ] Export glossary flashcards to **Anki (`.apkg` / `.tsv`)**
- [ ] Auto-detect story language on EPUB/TXT/paste import

### v1.3 — Long-Form Audiobook & Offline Pipeline
*Goal: Comfortably handle 300-page EPUBs and export portable audiobooks.*
- [ ] Migrate story storage from `localStorage` (~5 MB cap) to **IndexedDB** (hundreds of MB, full-book cover art)
- [ ] Background chapter pre-rendering queue with pause/resume
- [ ] Export chapterized **M4B / MP3** in addition to WAV (via `ffmpeg.wasm` or local server CLI)
- [ ] Optional **PWA** manifest + offline service worker for installable mobile reading

### Later (Only If Demand Justifies It)
- Optional hosted serverless GPU tier (e.g., Modal / RunPod scale-to-zero Kokoro) only if users explicitly ask to pay for cloud sync + zero-setup long-book rendering.
- Optional bring-your-own-endpoint support for OpenAI-compatible TTS APIs (Piper, Orpheus, ElevenLabs, local Ollama audio bridges).
