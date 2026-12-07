import { parseWavHeader, ParsedWavPcm } from "./audioQuality";

/**
 * Stitches an ordered list of 16-bit PCM WAV blobs into a single downloadable WAV file,
 * inserting a brief silence gap between chunks for natural pacing.
 */
export async function stitchWavBlobs(blobs: Blob[], gapMs = 220): Promise<Blob> {
  if (blobs.length === 0) {
    throw new Error("No audio chunks available to export.");
  }
  if (blobs.length === 1) {
    return blobs[0];
  }

  const parsed: ParsedWavPcm[] = [];
  for (const blob of blobs) {
    const buffer = await blob.arrayBuffer();
    const header = parseWavHeader(buffer);
    if (!header) {
      throw new Error("One or more chunks are not standard 16-bit PCM WAV audio.");
    }
    parsed.push(header);
  }

  const { sampleRate, numChannels, bitsPerSample } = parsed[0];
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const gapFrames = Math.round((sampleRate * gapMs) / 1000);
  const gapBytes = gapFrames * blockAlign;

  let totalDataBytes = 0;
  for (let i = 0; i < parsed.length; i++) {
    if (
      parsed[i].sampleRate !== sampleRate ||
      parsed[i].numChannels !== numChannels ||
      parsed[i].bitsPerSample !== bitsPerSample
    ) {
      throw new Error("Audio chunks have mismatched sample rates and cannot be combined directly.");
    }
    totalDataBytes += parsed[i].dataLength;
    if (i < parsed.length - 1) totalDataBytes += gapBytes;
  }

  const outBuffer = new ArrayBuffer(44 + totalDataBytes);
  const view = new DataView(outBuffer);
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + totalDataBytes, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, totalDataBytes, true);

  const outBytes = new Uint8Array(outBuffer, 44);
  let cursor = 0;
  for (let i = 0; i < parsed.length; i++) {
    const chunkBytes = new Uint8Array(parsed[i].buffer, parsed[i].dataOffset, parsed[i].dataLength);
    outBytes.set(chunkBytes, cursor);
    cursor += chunkBytes.length;
    if (i < parsed.length - 1) {
      // ArrayBuffer is zero-initialized, so advancing cursor leaves digital silence
      cursor += gapBytes;
    }
  }

  return new Blob([outBuffer], { type: "audio/wav" });
}

export function sanitizeFilename(title: string): string {
  const cleaned = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
  return cleaned || "sagia-story";
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Best-effort Screen Wake Lock so the Mac/device stays awake during full-story export.
 */
export async function acquireWakeLock(): Promise<() => Promise<void>> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock) return async () => {};
    const sentinel = await nav.wakeLock.request("screen");
    return async () => {
      try {
        await sentinel.release();
      } catch {
        // Already released
      }
    };
  } catch {
    return async () => {};
  }
}
