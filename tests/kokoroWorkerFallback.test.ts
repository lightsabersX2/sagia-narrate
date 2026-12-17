import { afterEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("kokoro-js", () => ({ KokoroTTS: { from_pretrained: mock.from } }));

afterEach(() => {
  vi.resetModules();
  vi.unstubAllGlobals();
  mock.from.mockReset();
});

async function worker() {
  const scope: { onmessage?: (event: unknown) => Promise<void>; postMessage: ReturnType<typeof vi.fn> } = { postMessage: vi.fn() };
  vi.stubGlobal("self", scope);
  vi.stubGlobal("navigator", { gpu: { requestAdapter: vi.fn().mockResolvedValue({}) } });
  await import("../src/workers/kokoroWorker");
  return scope;
}

const wasmAudio = { generate: vi.fn().mockResolvedValue({ toBlob: () => new Blob(["wav"]) }) };

describe("Kokoro GPU fallback", () => {
  it("loads WASM when GPU model loading fails", async () => {
    mock.from.mockRejectedValueOnce(new Error("GPU unavailable")).mockResolvedValueOnce(wasmAudio);
    const scope = await worker();
    await scope.onmessage!({ data: { type: "load", touchFirst: true } });
    expect(mock.from.mock.calls.map(call => call[1].device)).toEqual(["webgpu", "wasm"]);
    expect(scope.postMessage).toHaveBeenCalledWith({ type: "ready" });
  });

  it("retries speech with WASM if GPU generation fails", async () => {
    mock.from.mockResolvedValueOnce({ generate: vi.fn().mockRejectedValue(new Error("GPU lost")) }).mockResolvedValueOnce(wasmAudio);
    const scope = await worker();
    await scope.onmessage!({ data: { id: 1, text: "A sentence.", voice: "af_heart", speed: 1, touchFirst: true } });
    expect(mock.from.mock.calls.map(call => call[1].device)).toEqual(["webgpu", "wasm"]);
    expect(scope.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: "audio", id: 1 }), expect.any(Array));
  });
});
