import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cargoBin = process.env.CARGO_BIN || resolve(process.env.HOME || '/home/user', '.rust-toolchain/bin/cargo');
const src = resolve(root, 'engine/target/wasm32-unknown-unknown/release/composite_girder_engine.wasm');
const dst = resolve(root, 'public/engine.wasm');

try {
  execFileSync(cargoBin, ['build', '--target', 'wasm32-unknown-unknown', '--release'], {
    cwd: resolve(root, 'engine'),
    stdio: 'inherit',
    env: { ...process.env, PATH: `${dirname(cargoBin)}:${process.env.PATH || ''}` },
  });
} catch (err) {
  if (!existsSync(src)) {
    console.error('\n[build:wasm] Rust/WASM compilation failed and no prebuilt engine.wasm exists.');
    throw err;
  }
  console.warn('\n[build:wasm] cargo unavailable; using existing compiled WASM artifact.');
}

mkdirSync(dirname(dst), { recursive: true });
copyFileSync(src, dst);
console.log(`[build:wasm] ${dst} (${(statSync(dst).size / 1024).toFixed(0)} KB)`);
