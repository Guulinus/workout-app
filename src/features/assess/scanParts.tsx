// Shared parts of the camera scans (physique, posture): stand-in figure and live skeleton.
import { BONES } from '@/features/camera/geometry'

type Pt = { x: number; y: number; visibility?: number }

/** Pictogram to stand in, drawn in video pixels so it lines up with the (uncropped) camera image. */
export function Guide({ pose, w, h }: { pose: 'front' | 'side' | 'back'; w: number; h: number }) {
  const u = (h * 0.8) / 180
  const side = pose === 'side'
  return (
    <g transform={`translate(${w / 2} ${h * 0.1}) scale(${u})`} fill="white" stroke="white" strokeLinecap="round" opacity={0.2}>
      {side ? (
        <>
          <circle cx={2} cy={12} r={11} stroke="none" />
          <rect x={-10} y={27} width={20} height={62} rx={10} stroke="none" />
          <line x1={0} y1={33} x2={1} y2={88} strokeWidth={8} />
          <line x1={0} y1={88} x2={0} y2={174} strokeWidth={14} />
          <line x1={-2} y1={177} x2={12} y2={177} strokeWidth={7} />
        </>
      ) : (
        <>
          <circle cx={0} cy={12} r={11} stroke="none" />
          <rect x={-15} y={27} width={30} height={62} rx={12} stroke="none" />
          <line x1={-17} y1={33} x2={-31} y2={88} strokeWidth={9} />
          <line x1={17} y1={33} x2={31} y2={88} strokeWidth={9} />
          <line x1={-7} y1={90} x2={-13} y2={176} strokeWidth={12} />
          <line x1={7} y1={90} x2={13} y2={176} strokeWidth={12} />
        </>
      )}
    </g>
  )
}

export function drawBody(c: HTMLCanvasElement, lm: Pt[] | undefined, ok: boolean) {
  const ctx = c.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, c.width, c.height)
  if (!lm) return
  const color = ok ? '#30d158' : '#ffd60a'
  const lw = Math.max(3, c.width / 160)
  ctx.lineCap = 'round'
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.globalAlpha = 0.85
  for (const [a, b] of BONES) {
    if ((lm[a].visibility ?? 1) < 0.4 || (lm[b].visibility ?? 1) < 0.4) continue
    ctx.beginPath()
    ctx.moveTo(lm[a].x * c.width, lm[a].y * c.height)
    ctx.lineTo(lm[b].x * c.width, lm[b].y * c.height)
    ctx.stroke()
  }
  ctx.fillStyle = 'white'
  for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    if ((lm[i].visibility ?? 1) < 0.4) continue
    ctx.beginPath()
    ctx.arc(lm[i].x * c.width, lm[i].y * c.height, lw * 1.1, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

