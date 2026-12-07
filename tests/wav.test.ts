import { describe, expect, it } from "vitest";
import { parseWavHeader } from "../src/utils/audioQuality";
import { sanitizeFilename, stitchWavBlobs } from "../src/utils/wavExport";

function wav(samples: number[], sampleRate = 24000): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, s: string) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, s, true));
  return new Blob([buffer], { type: "audio/wav" });
}

describe("parseWavHeader", () => {
  it("reads a 16-bit PCM header", async () => {
    const parsed = parseWavHeader(await wav([1, 2, 3]).arrayBuffer())!;
    expect(parsed).toMatchObject({ sampleRate: 24000, numChannels: 1, bitsPerSample: 16, dataOffset: 44, dataLength: 6 });
  });

  it("rejects data that is not WAV", () => {
    expect(parseWavHeader(new ArrayBuffer(64))).toBeNull();
  });
});

describe("stitchWavBlobs", () => {
  it("joins chunks with a silent gap", async () => {
    const out = parseWavHeader(await (await stitchWavBlobs([wav([5, 5]), wav([7])], 1)).arrayBuffer())!;
    const gapFrames = Math.round(24000 / 1000);
    expect(out.dataLength).toBe((2 + gapFrames + 1) * 2);
    const view = new DataView(out.buffer, out.dataOffset);
    expect(view.getInt16(0, true)).toBe(5);
    expect(view.getInt16((2 + gapFrames) * 2, true)).toBe(7);
  });

  it("refuses chunks with different sample rates", async () => {
    await expect(stitchWavBlobs([wav([1], 24000), wav([1], 22050)])).rejects.toThrow();
  });
});

describe("sanitizeFilename", () => {
  it("makes a safe file name", () => {
    expect(sanitizeFilename("The Happy Prince!")).toBe("the-happy-prince");
    expect(sanitizeFilename("???")).toBe("sagia-story");
  });
});
