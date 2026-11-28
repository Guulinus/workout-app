// On-device food recognition: EfficientNet-B0 trained on Food-101 (MIT licence),
// run with ONNX Runtime Web (WebAssembly). No account, no server, no key.
import type { InferenceSession } from 'onnxruntime-web'
// Let Vite emit the WebAssembly runtime as hashed assets (works in dev and production)
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import ortMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
import { DISHES } from '@/data/dishes'
import type { Food } from '@/lib/types'

const BASE = import.meta.env.BASE_URL
const SIZE = 224
const MEAN = [0.485, 0.456, 0.406]
const STD = [0.229, 0.224, 0.225]

let session: Promise<InferenceSession> | null = null
let ortMod: typeof import('onnxruntime-web/wasm') | null = null

async function getSession(): Promise<InferenceSession> {
  session ??= (async () => {
    ortMod = await import('onnxruntime-web/wasm')
    ortMod.env.wasm.wasmPaths = { wasm: ortWasmUrl, mjs: ortMjsUrl }
    // GitHub Pages can't enable cross-origin isolation, so no threads
    ortMod.env.wasm.numThreads = 1
    return ortMod.InferenceSession.create(`${BASE}models/food101_efficientnet_b0.onnx`, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' })
  })()
  session.catch(() => (session = null))
  return session
}

/** Start loading the model early (e.g. when the photo tab opens). */
export function preloadFoodModel() {
  void getSession().catch(() => undefined)
}

/** Resize to 224×224 (as in training), normalize with ImageNet mean/std, NCHW float32. */
export function toTensorData(rgba: Uint8ClampedArray, size = SIZE): Float32Array {
  const plane = size * size
  const out = new Float32Array(3 * plane)
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) out[c * plane + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c]
  }
  return out
}

export function softmax(logits: ArrayLike<number>): number[] {
  let max = -Infinity
  for (let i = 0; i < logits.length; i++) max = Math.max(max, logits[i])
  const exps = Array.from(logits, (v) => Math.exp(v - max))
  const sum = exps.reduce((a, b) => a + b, 0)
  return exps.map((e) => e / sum)
}

export interface Guess {
  food: Food
  p: number
}

export async function recognizeFood(source: CanvasImageSource): Promise<Guess[]> {
  const s = await getSession()
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, SIZE, SIZE)
  const data = toTensorData(ctx.getImageData(0, 0, SIZE, SIZE).data)
  const input = new ortMod!.Tensor('float32', data, [1, 3, SIZE, SIZE])
  const result = await s.run({ [s.inputNames[0]]: input })
  const probs = softmax(result[s.outputNames[0]].data as Float32Array)
  return probs
    .map((p, i) => ({ food: DISHES[i], p }))
    .sort((a, b) => b.p - a.p)
    .slice(0, 5)
}

/** Loads a picked photo file into an image, respecting EXIF rotation. */
export async function fileToBitmap(file: File): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: 'from-image' })
}
