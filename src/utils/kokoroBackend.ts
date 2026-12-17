/** Keep the smaller WASM model on touch-first devices to reduce model memory. */
export function kokoroBackend(touchFirst: boolean, webgpuAvailable: boolean): { device: "wasm" | "webgpu"; dtype: "q8" | "fp32" } {
  return !touchFirst && webgpuAvailable
    ? { device: "webgpu", dtype: "fp32" }
    : { device: "wasm", dtype: "q8" };
}
