import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removeBrowserKokoro, synthesizeInBrowser } from "../src/services/browserKokoro";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage?: (event: { data: unknown }) => void;
  onerror?: (event: { preventDefault: () => void }) => void;
  postMessage = vi.fn<(job: { id: number; text: string }) => void>();
  terminate = vi.fn();

  constructor() {
    FakeWorker.instances.push(this);
  }

  finish(index: number) {
    const job = this.postMessage.mock.calls[index][0];
    this.onmessage?.({ data: { type: "audio", id: job.id, wav: new ArrayBuffer(16) } });
  }
}

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal("Worker", FakeWorker);
});

afterEach(async () => {
  await removeBrowserKokoro();
  vi.unstubAllGlobals();
});

describe("browser Kokoro synthesis", () => {
  it("marks touch-first requests for the smaller mobile model", async () => {
    vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
    const pending = synthesizeInBrowser("A short test", "af_heart", 1);
    const worker = FakeWorker.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith(expect.objectContaining({ touchFirst: true }));
    worker.finish(0);
    await pending;
  });

  it("does not start another inference until an aborted active job has finished", async () => {
    const controller = new AbortController();
    const first = synthesizeInBrowser("First clip", "af_heart", 1, controller.signal);
    const worker = FakeWorker.instances[0];
    controller.abort();
    await expect(first).rejects.toMatchObject({ name: "AbortError" });

    const other = new AbortController();
    const skipped = synthesizeInBrowser("Skipped preview", "af_heart", 1, other.signal);
    other.abort();
    await expect(skipped).rejects.toMatchObject({ name: "AbortError" });
    const next = synthesizeInBrowser("New position", "af_heart", 1);
    expect(worker.postMessage).toHaveBeenCalledTimes(1);

    worker.finish(0);
    expect(worker.postMessage.mock.calls.map(([job]) => job.text)).toEqual(["First clip", "New position"]);
    worker.finish(1);
    await expect(next).resolves.toMatchObject({ size: 16, type: "audio/wav" });
  });

  it("reports a worker failure to every waiter and can start a fresh worker", async () => {
    const first = synthesizeInBrowser("First clip", "af_heart", 1);
    const next = synthesizeInBrowser("Next clip", "af_heart", 1);
    const worker = FakeWorker.instances[0];
    worker.onerror?.({ preventDefault() {} });

    await Promise.all([first, next].map((job) =>
      expect(job).rejects.toThrow("Kokoro stopped before completing the request"),
    ));
    expect(worker.terminate).toHaveBeenCalledOnce();

    const retry = synthesizeInBrowser("Retry", "af_heart", 1);
    FakeWorker.instances[1].finish(0);
    await expect(retry).resolves.toMatchObject({ type: "audio/wav" });
  });

  it("settles both active and waiting requests when Kokoro is removed", async () => {
    const first = synthesizeInBrowser("First clip", "af_heart", 1);
    const next = synthesizeInBrowser("Next clip", "af_heart", 1);
    const assertions = Promise.all([first, next].map((job) =>
      expect(job).rejects.toMatchObject({ name: "AbortError" }),
    ));
    await removeBrowserKokoro();
    await assertions;
    expect(FakeWorker.instances[0].terminate).toHaveBeenCalledOnce();
  });
});
