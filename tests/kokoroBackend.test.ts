import { describe, expect, it } from "vitest";
import { kokoroBackend } from "../src/utils/kokoroBackend";

describe("browser Kokoro backend", () => {
  it("uses the smaller WASM model on touch-first devices even when WebGPU exists", () => {
    expect(kokoroBackend(true, true)).toEqual({ device: "wasm", dtype: "q8" });
    expect(kokoroBackend(true, false)).toEqual({ device: "wasm", dtype: "q8" });
  });
  it("keeps the existing desktop WebGPU path and fallback", () => {
    expect(kokoroBackend(false, true)).toEqual({ device: "webgpu", dtype: "fp32" });
    expect(kokoroBackend(false, false)).toEqual({ device: "wasm", dtype: "q8" });
  });
});
