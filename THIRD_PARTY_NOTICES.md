# Third-party notices

Sagia Narrate is released under the Apache License 2.0. The material below comes from others and keeps its own terms.

## Public-domain stories

The sample stories in `src/data/demoStories.ts` are in the public domain worldwide.

- **The Happy Prince** by Oscar Wilde, from The Happy Prince and Other Tales, David Nutt, London 1888.
- **Kejsarens syn** and **Bröllopsmarschen** by Selma Lagerlöf, from Valda berättelser, edited by Jules Mauritzson, 1915, without the editor's English glosses.
- **Le petit Chaperon rouge** by Charles Perrault, 1697, in the edition by Pierre Féron, Casterman 1902, as transcribed on French Wikisource.
- **The Ugly Duckling** by Hans Christian Andersen, 1843, translated by Mrs H. B. Paull, from Hans Andersen's Fairy Tales, Frederick Warne, London, 1888 edition, as transcribed on English Wikisource.

## Kokoro-82M

The recordings in `public/demo/kokoro/` were made with [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) and its voices, which are released under the Apache License 2.0. The French voice ff_siwis was trained on the SIWIS dataset, released under CC BY 4.0.

The Swedish recordings were made with Google's Gemini text-to-speech, gemini-3.1-flash-tts-preview.

## Kokoro in the browser

The web version can run Kokoro-82M in the browser with [kokoro-js](https://github.com/hexgrad/kokoro), released under the Apache License 2.0, and the ONNX model onnx-community/Kokoro-82M-v1.0-ONNX from Hugging Face, also under the Apache License 2.0. The browser downloads the model from Hugging Face; this repository does not contain it.

## Marked

Markdown import uses [Marked](https://github.com/markedjs/marked). Its licence and copyright notices are included in `public/licenses/marked.txt`.

## Fonts

Outfit, Lora, Playfair Display and JetBrains Mono are installed from npm through Fontsource and are released under the SIL Open Font License 1.1.

## npm packages

The packages listed in `package.json` are installed by npm and keep their own licences. They are not part of this repository.
