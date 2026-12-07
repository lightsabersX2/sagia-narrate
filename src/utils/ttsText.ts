/** Normalises text the same way for every TTS engine, so cache keys match across runs. */
export function sanitizeTtsText(raw: string): string {
  return raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function cacheKeyPayload(engine: string, voice: string, speed: number, text: string): string {
  return `${engine}|${voice}|${speed.toFixed(2)}|${text}`;
}

/** Small synchronous fingerprint used to tell whether a story's text still matches its recording. */
export function fingerprintText(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length}-${h.toString(16)}`;
}
