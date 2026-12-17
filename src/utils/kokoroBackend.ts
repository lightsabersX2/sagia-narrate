/** Use WebGPU when available; the worker retries with the smaller WASM model on failure. */
export function kokoroBackend(touchFirst: boolean, webgpuAvailable: boolean): { device: "wasm" | "webgpu"; dtype: "q8" | "fp32" } {
  void touchFirst;
  return webgpuAvailable
    ? { device: "webgpu", dtype: "fp32" }
    : { device: "wasm", dtype: "q8" };
}
