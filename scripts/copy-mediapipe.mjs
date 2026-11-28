// Copies the MediaPipe WASM runtime into public/ so it is served from our own domain
// (works offline after the first load, no third-party CDN).
import fs from 'node:fs/promises'
const src = 'node_modules/@mediapipe/tasks-vision/wasm'
const dst = 'public/mediapipe'
await fs.mkdir(dst, { recursive: true })
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) await fs.copyFile(`${src}/${f}`, `${dst}/${f}`)
console.log('mediapipe wasm copied')
