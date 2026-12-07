export interface AudioQualityIssue {
  code: "near_empty" | "long_silence" | "clipping" | "cutoff_ending" | "pacing";
  label: string;
  detail: string;
}

export interface FlaggedChunk {
  id: string;
  startPos: number;
  endPos: number;
  text: string;
  resolvedText: string;
  issues: AudioQualityIssue[];
}

export interface ParsedWavPcm {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  dataOffset: number;
  dataLength: number;
  buffer: ArrayBuffer;
}

/**
 * Parses a standard RIFF/WAVE PCM header without invoking decodeAudioData.
 */
export function parseWavHeader(buffer: ArrayBuffer): ParsedWavPcm | null {
  if (buffer.byteLength < 44) return null;
  const view = new DataView(buffer);

  const readFourCC = (offset: number) =>
    String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3),
    );

  if (readFourCC(0) !== "RIFF" || readFourCC(8) !== "WAVE") return null;

  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = readFourCC(offset);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkDataStart = offset + 8;

    if (chunkId === "fmt " && chunkSize >= 16 && chunkDataStart + 16 <= buffer.byteLength) {
      audioFormat = view.getUint16(chunkDataStart, true);
      numChannels = view.getUint16(chunkDataStart + 2, true);
      sampleRate = view.getUint32(chunkDataStart + 4, true);
      bitsPerSample = view.getUint16(chunkDataStart + 14, true);
    } else if (chunkId === "data") {
      dataOffset = chunkDataStart;
      dataLength = Math.min(chunkSize, buffer.byteLength - chunkDataStart);
      break;
    }

    offset = chunkDataStart + chunkSize + (chunkSize % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || sampleRate <= 0 || numChannels <= 0 || dataOffset < 0) {
    return null;
  }

  return { sampleRate, numChannels, bitsPerSample, dataOffset, dataLength, buffer };
}

/**
 * Runs lightweight Narrate-inspired signal checks on a 16-bit PCM WAV blob:
 * near-empty audio, long internal pauses (>1.5s), clipping, cut-off endings,
 * and abnormal speaking rate (chars/sec).
 */
export async function analyzeWavQuality(
  blob: Blob,
  text: string,
  speed = 1,
): Promise<AudioQualityIssue[]> {
  try {
    const buffer = await blob.arrayBuffer();
    const wav = parseWavHeader(buffer);
    if (!wav) return [];

    const view = new DataView(buffer, wav.dataOffset, wav.dataLength);
    const frameSize = wav.numChannels * 2;
    const totalFrames = Math.floor(wav.dataLength / frameSize);
    if (totalFrames === 0) {
      return [{ code: "near_empty", label: "Empty audio", detail: "0 samples returned" }];
    }

    const durationSec = totalFrames / wav.sampleRate;
    const issues: AudioQualityIssue[] = [];

    // Sample every Nth frame for fast scanning on long clips (~8kHz effective check)
    const stride = Math.max(1, Math.floor(wav.sampleRate / 8000));
    let sumSq = 0;
    let sampledCount = 0;
    let clippedCount = 0;

    // Track internal silence runs (ignoring leading/trailing silence)
    const silenceThreshold = 0.012;
    let seenSpeech = false;
    let currentSilenceFrames = 0;
    let maxInternalSilenceFrames = 0;

    for (let f = 0; f < totalFrames; f += stride) {
      const sample = view.getInt16(f * frameSize, true) / 32768;
      const abs = Math.abs(sample);
      sumSq += sample * sample;
      sampledCount += 1;

      if (abs >= 0.992) clippedCount += 1;

      if (abs < silenceThreshold) {
        if (seenSpeech) currentSilenceFrames += stride;
      } else {
        if (seenSpeech && currentSilenceFrames > maxInternalSilenceFrames) {
          maxInternalSilenceFrames = currentSilenceFrames;
        }
        seenSpeech = true;
        currentSilenceFrames = 0;
      }
    }

    const rms = Math.sqrt(sumSq / Math.max(1, sampledCount));
    const trimmedLen = text.trim().length;

    if (rms < 0.006 || (trimmedLen >= 12 && durationSec < 0.3)) {
      issues.push({
        code: "near_empty",
        label: "Near-empty audio",
        detail: `${durationSec.toFixed(1)}s`,
      });
      return issues;
    }

    const maxSilenceSec = maxInternalSilenceFrames / wav.sampleRate;
    if (maxSilenceSec > 1.8) {
      issues.push({
        code: "long_silence",
        label: "Long pause",
        detail: `${maxSilenceSec.toFixed(1)}s silence`,
      });
    }

    const clipRatio = clippedCount / Math.max(1, sampledCount);
    if (clipRatio > 0.015) {
      issues.push({
        code: "clipping",
        label: "Clipping",
        detail: `${(clipRatio * 100).toFixed(1)}% peak`,
      });
    }

    // Check final 25ms energy for abrupt mid-sound cutoff
    const tailFrames = Math.min(totalFrames, Math.floor(wav.sampleRate * 0.025));
    let tailSumSq = 0;
    for (let f = totalFrames - tailFrames; f < totalFrames; f++) {
      const s = view.getInt16(f * frameSize, true) / 32768;
      tailSumSq += s * s;
    }
    const tailRms = Math.sqrt(tailSumSq / Math.max(1, tailFrames));
    if (tailRms > Math.max(0.08, rms * 1.15)) {
      issues.push({
        code: "cutoff_ending",
        label: "Cut-off ending",
        detail: "Abrupt tail",
      });
    }

    // Check normalized chars/sec pacing for non-trivial chunks
    if (trimmedLen >= 35) {
      const charsPerSec = trimmedLen / Math.max(0.1, durationSec) / Math.max(0.5, speed);
      if (charsPerSec < 5.5) {
        issues.push({
          code: "pacing",
          label: "Very slow pacing",
          detail: `${charsPerSec.toFixed(1)} ch/s`,
        });
      } else if (charsPerSec > 29) {
        issues.push({
          code: "pacing",
          label: "Rushed / skipped speech",
          detail: `${charsPerSec.toFixed(1)} ch/s`,
        });
      }
    }

    return issues;
  } catch {
    return [];
  }
}
