import { describe, expect, it } from "vitest";
import { kokoroBackend } from "../src/utils/kokoroBackend";

describe("browser Kokoro backend", () => {
  it("uses WebGPU on touch-first devices when available", () => {
    expect(kokoroBackend(true, true)).toEqual({ device: "webgpu", dtype: "fp32" });
    expect(kokoroBackend(true, false)).toEqual({ device: "wasm", dtype: "q8" });
  });
  it("keeps the existing desktop WebGPU path and fallback", () => {
    expect(kokoroBackend(false, true)).toEqual({ device: "webgpu", dtype: "fp32" });
    expect(kokoroBackend(false, false)).toEqual({ device: "wasm", dtype: "q8" });
  });
});
