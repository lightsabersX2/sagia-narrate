"""Transcribes recorded demo clips with word timestamps, for scripts/align-demo.ts.

Usage: python align_words.py <jobs.json> <cache dir>
jobs.json is a list of {"file": <mp3 path>, "lang": <whisper language code>, "id": <cache name>}.
Each result is saved as <cache dir>/<id>.json, so an interrupted run resumes where it stopped.
Needs mlx-whisper on Apple Silicon; runs offline from the Hugging Face cache.
"""

import json
import os
import sys

import mlx_whisper

MODEL = os.environ.get("ALIGN_MODEL", "mlx-community/whisper-large-v3-turbo")

GAP_SECONDS = 2.5


def transcribe(path, lang, clip=None):
    options = {"clip_timestamps": clip} if clip else {}
    result = mlx_whisper.transcribe(
        path,
        path_or_hf_repo=MODEL,
        language=lang,
        word_timestamps=True,
        condition_on_previous_text=False,
        **options,
    )
    return [
        {"w": w["word"].strip(), "s": round(w["start"], 3), "e": round(w["end"], 3)}
        for seg in result.get("segments", [])
        for w in seg.get("words", [])
    ]


jobs = json.load(open(sys.argv[1]))
cache = sys.argv[2]
os.makedirs(cache, exist_ok=True)

for n, job in enumerate(jobs, 1):
    out = os.path.join(cache, f"{job['id']}.json")
    if os.path.exists(out):
        continue
    words = transcribe(job["file"], job["lang"])
    # Whisper sometimes skips repeated lines and jumps ahead. Transcribe such a gap again on its own.
    for _ in range(3):
        gaps = [(a["e"], b["s"]) for a, b in zip(words, words[1:]) if b["s"] - a["e"] > GAP_SECONDS]
        if not gaps:
            break
        for start, end in gaps:
            extra = transcribe(job["file"], job["lang"], f"{max(0, start - 0.3)},{end}")
            extra = [w for w in extra if start - 0.2 <= w["s"] < end - 0.05]
            words = sorted([w for w in words if not (start < w["s"] < end)] + extra, key=lambda w: w["s"])
    tmp = out + ".tmp"
    with open(tmp, "w") as f:
        json.dump(words, f, ensure_ascii=False)
    os.replace(tmp, out)
    print(f"{n}/{len(jobs)} {job['id']}: {len(words)} words", flush=True)
