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
    ),
  )
  pose.catch(() => (pose = null))
  return pose
}

export function getFace(): Promise<FaceDetector> {
  face ??= loadVision().then(({ v, files }) =>
    withDelegate((delegate) =>
      v.FaceDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${BASE}models/blaze_face_short_range.tflite`, delegate },
        runningMode: 'VIDEO',
        minDetectionConfidence: 0.5,
      }),
    ),
  )
  face.catch(() => (face = null))
  return face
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
