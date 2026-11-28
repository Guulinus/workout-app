// Copies the WebAssembly runtimes into public/ so they are served from our own domain
// (works offline after the first load, no third-party CDN).
import fs from 'node:fs/promises'
const copies = [
  ['node_modules/@mediapipe/tasks-vision/wasm', 'public/mediapipe', ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']],
  ['node_modules/zxing-wasm/dist/reader', 'public/zxing', ['zxing_reader.wasm']],
]
for (const [src, dst, files] of copies) {
  await fs.mkdir(dst, { recursive: true })
  for (const f of files) await fs.copyFile(`${src}/${f}`, `${dst}/${f}`)
}
console.log('wasm runtimes copied')
