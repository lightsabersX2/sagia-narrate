# Sagia Narrate

Sagia Narrate reads stories aloud and highlights each word as it is spoken. Paste a story or open a text file, pick a voice and listen. Sagia Narrate is free, open source under the Apache 2.0 licence and keeps your stories in your own browser.

**Try it in your browser:** [circuitgarden.dev/tools/sagia](https://circuitgarden.dev/tools/sagia/). Five sample stories play straight away with voices recorded in advance: Andersen's The Ugly Duckling and Oscar Wilde's The Happy Prince in English, Charles Perrault's Le petit Chaperon rouge in French, and Selma Lagerlöf's Kejsarens syn and Bröllopsmarschen in Swedish. Your own English text can be read by Kokoro inside your browser after a one-time download of about 90 MB.

## What Sagia Narrate does

- **Reads with highlighting.** Sagia Narrate marks the current word or sentence and keeps it in view.
- **Helps language learners.** Tap a word to hear it, save words to a glossary for each story and review them with spaced repetition.
- **Fixes pronunciation.** A pronunciation list tells every voice how to say names and unusual words.
- **Jumps through long texts.** Sagia Narrate finds chapters, keeps bookmarks and remembers where you stopped.
- **Exports audio.** Sagia Narrate saves a whole story as one WAV file.

## Voices

Sagia Narrate has three voice engines:

| Engine | Where it runs | What you need |
|---|---|---|
| Kokoro | On your own computer, or in your browser for English | A free local Kokoro server, see below. On the web version, a one-time model download |
| Gemini Cloud | Google's servers | Your own Gemini API key |
| Device | Your browser | Nothing |

[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) is an open text-to-speech model under the Apache 2.0 licence. Kokoro speaks American and British English, Spanish, French, Hindi, Italian, Japanese, Brazilian Portuguese and Mandarin Chinese. Kokoro has no Swedish voice.

## Kokoro in your browser

On the web version, Sagia Narrate can read your own English text with Kokoro inside your browser. Before anything is downloaded, Sagia asks you first.

- **What is downloaded:** the Kokoro-82M voice model, about 90 MB, from [Hugging Face](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX). The browser downloads it once and keeps it.
- **Your text:** stays on your device. Kokoro runs on your device's processor or graphics chip.
- **Remove it:** choose Remove Kokoro from This Browser in the voice settings, or clear the site's data in your browser settings.

## Run it on your computer

You need [Node.js](https://nodejs.org) 20 or newer.

```bash
git clone https://github.com/lightsabersX2/sagia-narrate.git
cd sagia-narrate
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000. The sample stories play without any other setup.

### Add Kokoro voices on a Mac with Apple Silicon

In a second terminal, start a Kokoro server. The first start downloads the model, about 330 MB, and needs Python 3.10 or newer.

```bash
npm run kokoro
```

Then set these two lines in `.env`, restart `npm run dev` and choose Kokoro AI in the player:

```env
KOKORO_BASE_URL="http://localhost:8880"
KOKORO_MODEL="mlx-community/Kokoro-82M-bf16"
```

### Or run everything with Docker

```bash
docker compose up
```

Docker starts Sagia Narrate and a [Kokoro-FastAPI](https://github.com/remsky/Kokoro-FastAPI) server together. Open http://localhost:3000.

### Add Gemini voices

Put your Gemini API key in `.env` as `GEMINI_API_KEY`. The key stays on the server and is never sent to the browser. Google's free tier allows only a few speech requests a day.

## Privacy

- Stories, bookmarks, glossaries and settings stay in your browser's local storage.
- Kokoro and device voices never send your text off your computer.
- Gemini voices send the text being read to Google.
- Looking up a word sends only that word to [dictionaryapi.dev](https://dictionaryapi.dev) for English, or to English Wiktionary for other languages.
- Kokoro in the browser downloads the model from Hugging Face once. Your text never leaves your device.
- The local server listens only on your own computer unless you set `APP_HOST`.

## For developers

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app with hot reload on port 3000 |
| `npm run lint` | Type-checks the code |
| `npm test` | Runs the unit tests |
| `npm run build` | Builds the app and the server into `dist/` |
| `npm run build:web` | Builds the static web version, which has no server |
| `npm run render:demo` | Records the sample stories with a running Kokoro server |
| `npm run align:demo` | Measures when each word is spoken in the recordings, so the highlight follows the voice |

`npm run render:demo` records Kokoro stories with a running Kokoro server and Gemini stories through a running `npm run dev` with a Gemini key, set by `SAGIA_URL`. After a new recording, run `npm run align:demo`. It needs [mlx-whisper](https://github.com/ml-explore/mlx-examples/tree/main/whisper) on a Mac with Apple Silicon, set by `WHISPER_PYTHON`, and runs on your computer only.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) describes the architecture and the rules that keep the app safe. `ROADMAP.md` lists what comes next.

## Licence

Sagia Narrate is released under the [Apache License 2.0](LICENSE). The sample stories are in the public domain. Kokoro-82M and its voices are under the Apache License 2.0. The fonts are under the SIL Open Font License, see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Sagia Narrate is made by Adam in Stockholm and is one of the free tools from [Circuit Garden](https://circuitgarden.dev/tools/). Report a problem or suggest an idea in [GitHub Issues](https://github.com/lightsabersX2/sagia-narrate/issues).
