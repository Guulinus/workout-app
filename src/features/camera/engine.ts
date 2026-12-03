// Loads MediaPipe (pose + face) lazily from our own domain. Runs fully on the device.
import type { FaceDetector, PoseLandmarker } from '@mediapipe/tasks-vision'

const BASE = import.meta.env.BASE_URL

type Vision = typeof import('@mediapipe/tasks-vision')
let vision: Promise<Vision> | null = null
let fileset: Promise<unknown> | null = null
let pose: Promise<PoseLandmarker> | null = null
let face: Promise<FaceDetector> | null = null

async function loadVision() {
  vision ??= import('@mediapipe/tasks-vision')
  const v = await vision
  fileset ??= v.FilesetResolver.forVisionTasks(`${BASE}mediapipe`)
  return { v, files: (await fileset) as Awaited<ReturnType<Vision['FilesetResolver']['forVisionTasks']>> }
}

/** Try the GPU first (fast), fall back to CPU (older devices / no WebGL2). */
async function withDelegate<T>(make: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await make('GPU')
  } catch {
    return make('CPU')
  }
}

/** A tiny blank frame: the first inference compiles the GPU shaders (slow), so we do it before the user waits. */
function blank(): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  c.getContext('2d')?.fillRect(0, 0, 64, 64)
  return c
}

export function getPose(): Promise<PoseLandmarker> {
  pose ??= loadVision().then(({ v, files }) =>
    withDelegate((delegate) =>
      v.PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      }),
    ).then((p) => {
      try {
        p.detectForVideo(blank(), nextTimestamp('pose'))
      } catch {
        /* warm-up only */
      }
      return p
    }),
  )
  pose.catch(() => (pose = null))
  return pose
}

let poseImage: Promise<PoseLandmarker> | null = null
/** Pose model for still photos, with the body outline (segmentation mask). Used by the physique scan. */
export function getPoseImage(): Promise<PoseLandmarker> {
  poseImage ??= loadVision().then(({ v, files }) =>
    withDelegate((delegate) =>
      v.PoseLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_lite.task`, delegate },
        runningMode: 'IMAGE',
        numPoses: 1,
        outputSegmentationMasks: true,
      }),
    ).then((p) => {
      try {
        p.detect(blank()).segmentationMasks?.forEach((m) => m.close())
      } catch {
        /* warm-up only */
      }
      return p
    }),
  )
  poseImage.catch(() => (poseImage = null))
  return poseImage
}

export function getFace(): Promise<FaceDetector> {
  face ??= loadVision().then(({ v, files }) =>
    withDelegate((delegate) =>
      v.FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/blaze_face_short_range.tflite`, delegate },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      }),
    ).then((f) => {
      try {
        f.detectForVideo(blank(), nextTimestamp('face'))
      } catch {
        /* warm-up only */
      }
      return f
    }),
  )
  face.catch(() => (face = null))
  return face
}

/**
 * Start loading in the background while the user is still reading or setting up,
 * so the camera is ready the moment it opens. Runs when the browser is idle.
 */
export function preload(...models: ('pose' | 'face' | 'poseImage')[]) {
  const run = () => {
    for (const m of models) {
      const p = m === 'pose' ? getPose() : m === 'face' ? getFace() : getPoseImage()
      p.catch(() => undefined)
    }
  }
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1500 })
  else setTimeout(run, 300)
}

/** Mean brightness (0..1) of a video frame, sampled on a tiny canvas. */
const lumCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
export function luminance(video: HTMLVideoElement): number | undefined {
  if (!lumCanvas) return undefined
  lumCanvas.width = 24
  lumCanvas.height = 18
  const ctx = lumCanvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return undefined
  ctx.drawImage(video, 0, 0, 24, 18)
  const d = ctx.getImageData(0, 0, 24, 18).data
  let sum = 0
  for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
  return sum / (d.length / 4) / 255
}

/**
 * MediaPipe needs strictly increasing timestamps per model, across its whole
 * lifetime. A single frame with an older timestamp breaks the graph for good,
 * so every call goes through here.
 */
const lastTs = { pose: 0, face: 0 }
export function nextTimestamp(model: 'pose' | 'face'): number {
  const t = Math.max(performance.now(), lastTs[model] + 1)
  lastTs[model] = t
  return t
}

/** Throw away a broken model so the next call creates a fresh one. */
export function resetModel(model: 'pose' | 'face') {
  if (model === 'pose') {
    void pose?.then((p) => p.close()).catch(() => undefined)
    pose = null
  } else {
    void face?.then((f) => f.close()).catch(() => undefined)
    face = null
  }
}

/** Set once the camera counter was used, so later workouts warm the model up early. */
export const CAM_USED = 'forge-cam-used'
