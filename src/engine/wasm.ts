import type { AnalysisResult, InputState } from '../types';

interface WasmExports {
  memory: WebAssembly.Memory;
  abi_version: () => number;
  alloc: (len: number) => number;
  free_input: (ptr: number, len: number) => void;
  analyze: (ptr: number, len: number) => number;
  result_ptr: () => number;
  result_len: () => number;
  free_result: () => void;
}

let enginePromise: Promise<WasmExports> | null = null;

/** Load the Rust calculation engine compiled to WebAssembly. */
export function loadEngine(): Promise<WasmExports> {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    let bytes: BufferSource;
    if (typeof window !== 'undefined') {
      const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
      const response = await fetch(`${base}engine.wasm`);
      if (!response.ok) throw new Error(`Failed to load Rust/WASM engine (${response.status})`);
      bytes = await response.arrayBuffer();
    } else {
      // Node / Vitest environment: read the built WASM artifact directly.
      const fsMod = 'node:fs';
      const pathMod = 'node:path';
      const { readFileSync } = await import(/* @vite-ignore */ fsMod);
      const { resolve } = await import(/* @vite-ignore */ pathMod);
      bytes = readFileSync(resolve(process.cwd(), 'public/engine.wasm'));
    }
    const { instance } = await WebAssembly.instantiate(bytes);
    const exports = instance.exports as unknown as WasmExports;
    if (exports.abi_version() !== 1) throw new Error('Unsupported calculation engine ABI');
    return exports;
  })().catch((err) => {
    enginePromise = null;
    throw err;
  });
  return enginePromise;
}

/** Flat key=value encoding consumed by Rust `Input::from_kv`. */
export function encodeInput(input: InputState): string {
  const lines: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === 'boolean') {
      lines.push(`${key}=${value ? '1' : '0'}`);
    } else if (typeof value === 'number') {
      lines.push(`${key}=${Number.isFinite(value) ? String(value) : 'NaN'}`);
    } else {
      lines.push(`${key}=${String(value)}`);
    }
  }
  return lines.join('\n');
}

/** Perform the full structural analysis in the Rust/WASM engine. */
export async function analyze(input: InputState): Promise<AnalysisResult> {
  const wasm = await loadEngine();
  const payload = encodeInput(input);
  const bytes = new TextEncoder().encode(payload);
  const ptr = wasm.alloc(bytes.length);
  try {
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
    const rc = wasm.analyze(ptr, bytes.length);
    if (rc !== 0) throw new Error(`Rust engine returned error code ${rc}`);
    const out = new Uint8Array(wasm.memory.buffer, wasm.result_ptr(), wasm.result_len());
    const result = JSON.parse(new TextDecoder().decode(out)) as AnalysisResult;
    return result;
  } finally {
    wasm.free_input(ptr, bytes.length);
    wasm.free_result();
  }
}
