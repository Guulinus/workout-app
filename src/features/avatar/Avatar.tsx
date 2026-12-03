import { memo, useId, type ReactNode } from 'react'
import { BACKGROUNDS, COLORS, EYE_COLORS, HAIR_COLORS, LIP_COLORS, SKINS, type AvatarConfig, type Face } from './config'

/** Mix two #rrggbb colours, t = share of b. */
function mix(a: string, b: string, t: number) {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const INK = '#231C1A'
const GOLD = '#E2AE3C'
const BUILD = { lean: { sw: 52, nw: 11.5, trap: 6 }, athletic: { sw: 66, nw: 13.5, trap: 9 }, strong: { sw: 84, nw: 17.5, trap: 14 } }
/** cw: half width at the cheeks, jw: half width at the jaw, chin: lowest point */
const FACE: Record<Face, { cw: number; jw: number; chin: number }> = {
  oval: { cw: 33, jw: 19, chin: 125 },
  round: { cw: 35.5, jw: 24, chin: 123 },
  square: { cw: 33.5, jw: 27, chin: 126 },
  heart: { cw: 34.5, jw: 13, chin: 126 },
  long: { cw: 31, jw: 18, chin: 130 },
  wide: { cw: 37, jw: 27, chin: 124 },
}

function headPath({ cw, jw, chin }: { cw: number; jw: number; chin: number }) {
  const t = 46
  return `M100,${t} C${100 + cw * 0.62},${t} ${100 + cw},${t + 15} ${100 + cw},${t + 38} C${100 + cw},${t + 56} ${100 + jw + 7},${chin - 10} ${100 + jw},${chin - 5} C${100 + jw * 0.6},${chin - 1} ${100 + jw * 0.35},${chin} 100,${chin} C${100 - jw * 0.35},${chin} ${100 - jw * 0.6},${chin - 1} ${100 - jw},${chin - 5} C${100 - jw - 7},${chin - 10} ${100 - cw},${t + 56} ${100 - cw},${t + 38} C${100 - cw},${t + 15} ${100 - cw * 0.62},${t} 100,${t} Z`
}

/** Torso with neck, traps and shoulders. Clothes are clipped to it, so they always fit. */
function torsoPath(sw: number, nw: number, trap: number) {
  const L = 100 - sw
  const R = 100 + sw
  return `M${L - 12},230 C${L - 12},180 ${L - 6},160 ${L + sw * 0.12},151 C${L + sw * 0.22},146 ${L + sw * 0.33},143 ${L + sw * 0.45},141 C${100 - nw - trap},139 ${100 - nw - 2},134 ${100 - nw},126 L${100 - nw},100 L${100 + nw},100 L${100 + nw},126 C${100 + nw + 2},134 ${100 + nw + trap},139 ${R - sw * 0.45},141 C${R - sw * 0.33},143 ${R - sw * 0.22},146 ${R - sw * 0.12},151 C${R + 6},160 ${R + 12},180 ${R + 12},230 Z`
}

const BIG = 'M-20,96 H220 V240 H-20 Z'

/** Everything the top covers, as an even-odd path (holes for neck and arms). */
function clothPath(outfit: AvatarConfig['outfit'], sw: number, nw: number) {
  const L = 100 - sw
  const R = 100 + sw
  const crew = (w: number, depth: number) => `M${100 - w},96 L${100 - w},136 Q100,${136 + depth} ${100 + w},136 L${100 + w},96 Z`
  switch (outfit) {
    case 'vneck':
      return `${BIG} M${100 - nw - 3},96 L${100 - nw - 3},134 L100,161 L${100 + nw + 3},134 L${100 + nw + 3},96 Z`
    case 'jersey':
      return `${BIG} M${100 - nw - 3},96 L${100 - nw - 3},134 L100,157 L${100 + nw + 3},134 L${100 + nw + 3},96 Z`
    case 'muscle':
      return `${BIG} ${crew(nw + 3, 15)} M-20,140 C${L + sw * 0.3},143 ${L + sw * 0.36},168 ${L + sw * 0.3},240 L-20,240 Z M220,140 C${R - sw * 0.3},143 ${R - sw * 0.36},168 ${R - sw * 0.3},240 L220,240 Z`
    case 'tank':
      return `M${100 - nw - 9},96 L${100 + nw + 9},96 L${100 + nw + 9},138 C${100 + nw + 11},158 ${R - sw * 0.36},168 ${R - sw * 0.3},240 L${L + sw * 0.3},240 C${L + sw * 0.36},168 ${100 - nw - 11},158 ${100 - nw - 9},138 Z M${100 - nw - 2},96 L${100 - nw - 2},138 Q100,166 ${100 + nw + 2},138 L${100 + nw + 2},96 Z`
    case 'stringer':
      return `M${100 - nw - 5.5},96 L${100 + nw + 5.5},96 L${100 + nw + 5.5},140 C${100 + nw + 6},166 ${R - sw * 0.46},176 ${R - sw * 0.42},240 L${L + sw * 0.42},240 C${L + sw * 0.46},176 ${100 - nw - 6},166 ${100 - nw - 5.5},140 Z M${100 - nw - 1.5},96 L${100 - nw - 1.5},140 Q100,186 ${100 + nw + 1.5},140 L${100 + nw + 1.5},96 Z`
    case 'compression':
      return `${BIG} M${100 - nw + 0.6},96 L${100 - nw + 0.6},124 Q100,128 ${100 + nw - 0.6},124 L${100 + nw - 0.6},96 Z`
    case 'jacket':
      return `${BIG} M${100 - nw + 0.4},96 L${100 - nw + 0.4},119 Q100,123 ${100 + nw - 0.4},119 L${100 + nw - 0.4},96 Z`
    case 'hoodie':
      return `${BIG} ${crew(nw + 6, 13)}`
    case 'polo':
      return `${BIG} ${crew(nw + 2, 11)}`
    default:
      return `${BIG} ${crew(nw + 3, 16)}`
  }
}

type Parts = { back?: ReactNode; front?: ReactNode; shine?: string }

/** Hair: what sits behind the head, what sits on it, and a light streak. */
function hairParts(hair: AvatarConfig['hair']): Parts {
  const cap = 'M67,84 C66,57 82,45 100,45 C118,45 134,57 133,84 C131,72 125,63 116,59 C106,56 94,56 84,59 C75,63 69,72 67,84 Z'
  const slick = 'M66,88 C63,56 80,42 100,42 C120,42 137,56 134,88 C130,70 118,58 100,57 C82,58 70,70 66,88 Z'
  const parted = 'M66,88 C63,56 80,42 98.5,42 L100,50 L101.5,42 C120,42 137,56 134,88 C130,70 118,58 100,57 C82,58 70,70 66,88 Z'
  switch (hair) {
    case 'short':
      return { front: <path d="M65,92 C61,58 78,40 101,40 C124,40 140,57 135,92 C133,80 130,72 125,66 C116,70 104,68 96,62 C90,68 78,70 72,68 C68,74 66,82 65,92 Z" />, shine: 'M82,50 Q94,44 108,46' }
    case 'buzz':
      return { front: <path opacity={0.88} d={cap} /> }
    case 'fade':
      return {
        front: (
          <g>
            <path opacity={0.42} d={cap} />
            <path d="M71,66 C74,48 87,41 100,41 C113,41 126,48 129,66 C120,61 110,60 100,61 C90,60 80,61 71,66 Z" />
          </g>
        ),
        shine: 'M86,48 Q96,44 106,45',
      }
    case 'quiff':
      return { front: <path d="M65,90 C60,60 72,40 92,33 C102,26 119,26 129,35 C141,46 141,66 135,90 C133,78 129,70 124,64 C114,66 101,60 93,53 C87,62 77,68 71,70 C67,76 66,82 65,90 Z" />, shine: 'M96,36 Q110,30 124,38' }
    case 'sidepart':
      return { front: <path d="M65,92 C60,56 80,40 102,40 C126,40 141,58 135,90 C133,77 128,69 121,63 C107,62 92,58 82,51 C80,60 74,68 69,73 C67,79 65,85 65,92 Z" />, shine: 'M90,46 Q104,42 120,48' }
    case 'spiky':
      return { front: <path d="M66,84 L63,62 L72,64 L71,46 L82,52 L85,35 L94,46 L101,30 L107,46 L117,37 L119,52 L129,47 L127,62 L137,62 L134,84 C130,70 116,62 100,62 C84,62 70,70 66,84 Z" /> }
    case 'undercut':
      return {
        front: (
          <g>
            <path opacity={0.35} d={cap} />
            <path d="M70,68 C68,46 86,34 106,34 C126,34 138,46 134,64 C126,58 116,58 108,63 C98,58 82,60 70,68 Z" />
          </g>
        ),
        shine: 'M92,40 Q108,35 124,42',
      }
    case 'curly':
      return {
        front: (
          <g>
            <path d="M66,88 C62,58 80,44 100,44 C120,44 138,58 134,88 C128,72 116,64 100,64 C84,64 72,72 66,88 Z" />
            {Array.from({ length: 11 }, (_, i) => {
              const t = Math.PI * (1.04 - i * 0.108)
              return <circle key={i} cx={100 + 37 * Math.cos(t)} cy={80 - 37 * Math.sin(t)} r={i % 2 ? 10 : 11} />
            })}
            {Array.from({ length: 5 }, (_, i) => <circle key={`f${i}`} cx={78 + i * 11} cy={58 + (i === 0 || i === 4 ? 4 : 0)} r={8} />)}
          </g>
        ),
      }
    case 'afro':
      return { back: <circle cx={100} cy={76} r={53} />, front: <g>{Array.from({ length: 7 }, (_, i) => <circle key={i} cx={70 + i * 10} cy={57 + Math.abs(3 - i) * 2.2} r={9} />)}</g> }
    case 'mohawk':
      return {
        front: (
          <g>
            <path opacity={0.35} d={cap} />
            <path d="M91,64 C88,44 93,24 101,14 C108,25 112,44 109,64 C104,60 96,60 91,64 Z" />
          </g>
        ),
      }
    case 'cornrows':
      return {
        front: (
          <g>
            <path d={cap} />
            <g fill="none" stroke="#fff" strokeOpacity={0.28} strokeWidth={1.4} strokeLinecap="round">
              {[76, 86, 96, 106, 116, 126].map((x) => <path key={x} d={`M${x},${61 - Math.abs(x - 101) * 0.12} Q${x + (x - 101) * 0.08},51 ${100 + (x - 101) * 0.55},45`} />)}
            </g>
          </g>
        ),
      }
    case 'dreads':
      return {
        back: <g>{Array.from({ length: 11 }, (_, i) => <rect key={i} x={57 + i * 8.2} y={58} width={8} height={78 + (i % 3) * 7} rx={4} />)}</g>,
        front: (
          <g>
            <path d={slick} />
            <rect x={66} y={58} width={7.5} height={30} rx={3.75} transform="rotate(12 70 58)" />
            <rect x={126.5} y={58} width={7.5} height={30} rx={3.75} transform="rotate(-12 130 58)" />
          </g>
        ),
      }
    case 'pixie':
      return { front: <path d="M65,94 C60,58 78,40 102,40 C124,40 140,56 136,86 C133,74 128,66 120,62 C110,70 92,74 76,76 C71,80 68,86 65,94 Z" />, shine: 'M86,47 Q100,42 116,46' }
    case 'bob':
      return {
        back: <path d="M60,96 C56,54 76,38 100,38 C124,38 144,54 140,96 L141,120 C133,127 124,122 122,113 L78,113 C76,122 67,127 59,120 Z" />,
        front: <path d="M66,88 C63,57 80,43 101,43 C122,43 137,57 134,88 C131,74 124,64 112,60 C104,66 88,70 76,70 C71,75 68,81 66,88 Z" />,
        shine: 'M84,50 Q98,45 114,49',
      }
    case 'wavy':
      return {
        back: <path d="M60,98 C55,56 76,37 100,37 C124,37 145,56 140,98 C143,110 146,120 140,130 C136,136 130,134 128,128 C124,134 118,132 118,124 L82,124 C82,132 76,134 72,128 C70,134 64,136 60,130 C54,120 57,110 60,98 Z" />,
        front: <path d="M66,92 C62,58 80,42 100,42 C120,42 138,58 134,92 C131,76 122,64 104,60 C102,62 101,66 100,70 C99,66 98,62 96,60 C78,64 69,76 66,92 Z" />,
        shine: 'M80,54 Q88,47 97,46',
      }
    case 'long':
      return {
        back: <path d="M58,100 C54,52 76,35 100,35 C124,35 146,52 142,100 L147,160 C134,169 121,161 118,150 L82,150 C79,161 66,169 53,160 Z" />,
        front: <path d="M66,92 C62,56 80,42 100,42 C120,42 138,56 134,92 C130,72 118,60 102,55 L100,58 L98,55 C82,60 70,72 66,92 Z" />,
        shine: 'M78,58 Q86,48 96,46',
      }
    case 'braids':
      return {
        back: (
          <g>
            <path d="M60,100 C56,54 76,38 100,38 C124,38 144,54 140,100 Z" />
            {[-1, 1].flatMap((s) =>
              [37, 43, 49].map((dx) => (
                <g key={`${s}${dx}`}>
                  {Array.from({ length: 12 }, (_, k) => <ellipse key={k} cx={100 + s * dx} cy={96 + k * 6.4} rx={3.6} ry={4} />)}
                </g>
              )),
            )}
          </g>
        ),
        front: <path d={parted} />,
      }
    case 'ponytail':
      return { back: <path d="M124,58 C152,58 162,92 153,130 C149,143 139,145 137,134 C143,106 141,84 122,72 Z" />, front: <path d={slick} />, shine: 'M84,50 Q98,45 112,48' }
    case 'bun':
      return { back: <circle cx={100} cy={37} r={16} />, front: <path d={slick} />, shine: 'M84,50 Q98,45 112,48' }
    case 'manbun':
      return { back: <circle cx={100} cy={41} r={11.5} />, front: <path d={slick} />, shine: 'M84,50 Q98,45 112,48' }
    case 'spacebuns':
      return {
        back: (
          <g>
            <circle cx={73} cy={47} r={13} />
            <circle cx={127} cy={47} r={13} />
          </g>
        ),
        front: <path d={parted} />,
      }
    default:
      return {}
  }
}

/**
 * An illustrated bust portrait drawn in SVG: sharp at every size and cheap to draw.
 * All shapes live in a 200 × 200 box, clipped to a circle (or a rounded square).
 */
export const Avatar = memo(function Avatar({ config: a, size = 64, shape = 'circle', focus = 'bust', className }: { config: AvatarConfig; size?: number; shape?: 'circle' | 'square' | 'none'; focus?: 'bust' | 'head'; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const id = (k: string) => `${uid}${k}`
  const url = (k: string) => `url(#${id(k)})`
  const [skin, shade, light] = SKINS[a.skin] ?? SKINS[2]
  const hair = HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0]
  const hairLight = mix(hair, '#ffffff', 0.22)
  const hairDark = mix(hair, '#000000', 0.28)
  const cloth = COLORS[a.outfitColor] ?? COLORS[0]
  const clothDark = mix(cloth, '#000000', 0.25)
  const second = COLORS[a.printColor] ?? COLORS[1]
  const gear = COLORS[a.headColor] ?? COLORS[0]
  const gearDark = mix(gear, '#000000', 0.28)
  const iris = EYE_COLORS[a.eyeColor] ?? EYE_COLORS[0]
  const lip = LIP_COLORS[a.lipColor] || ''
  const line = lip || '#7A2E28'
  const [bgTop, bgBottom] = BACKGROUNDS[a.bg] ?? BACKGROUNDS[0]
  const { sw, nw, trap } = BUILD[a.build] ?? BUILD.athletic
  const L = 100 - sw
  const R = 100 + sw
  const f = FACE[a.face] ?? FACE.oval
  const { cw, jw, chin } = f
  const head = headPath(f)
  const clothD = clothPath(a.outfit, sw, nw)
  const exposed = a.outfit === 'tank' || a.outfit === 'stringer' || a.outfit === 'muscle'
  const covered = a.head === 'cap' || a.head === 'capback' || a.head === 'beanie'
  const h = hairParts(a.hair)
  const browColor = a.hair === 'none' || a.hairColor >= 8 ? mix(shade, '#000000', 0.4) : hairDark
  const trim = a.outfitColor === 1 ? COLORS[0] : '#ffffff'

  // ----- eyes -----
  const eyeY = 92
  const eye = (x: number, o: -1 | 1) => {
    const kind = a.eyes
    if (kind === 'happy' || (kind === 'wink' && o === 1)) {
      return kind === 'wink' ? (
        <path key={o} d={`M${x - 4.6},${eyeY} Q${x},${eyeY + 2.6} ${x + 4.6},${eyeY}`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
      ) : (
        <path key={o} d={`M${x - 4.8},${eyeY + 1.2} Q${x},${eyeY - 4.6} ${x + 4.8},${eyeY + 1.2}`} fill="none" stroke={INK} strokeWidth={2.7} strokeLinecap="round" />
      )
    }
    const almond = kind === 'almond' || kind === 'lashes' || kind === 'focused'
    const top = kind === 'focused' ? 87.8 : 85.6
    const bottom = kind === 'focused' ? 95.8 : 97.6
    const sclera = almond ? `M${x + 6 * o},91.4 Q${x},${top} ${x - 6 * o},92.8 Q${x},${bottom} ${x + 6 * o},91.4 Z` : `M${x - 5.1},${eyeY} a5.1,4.7 0 1,0 10.2,0 a5.1,4.7 0 1,0 -10.2,0 Z`
    const lash = almond ? `M${x + 6.4 * o},91.2 Q${x},${top - 0.2} ${x - 6 * o},92.8` : `M${x - 5.4},91.4 Q${x},85.2 ${x + 5.4},91.4`
    const clipId = id(`e${o}`)
    return (
      <g key={o}>
        <clipPath id={clipId}>
          <path d={sclera} />
        </clipPath>
        <path d={sclera} fill="#FBFAF8" />
        <g clipPath={`url(#${clipId})`}>
          <circle cx={x} cy={92.4} r={3.4} fill={url('iris')} />
          <circle cx={x} cy={92.4} r={1.6} fill="#120C0A" />
          <circle cx={x + 1.4} cy={90.8} r={1.15} fill="#fff" />
          <circle cx={x - 1.2} cy={94} r={0.6} fill="#fff" opacity={0.7} />
          {kind === 'sleepy' && <path d={`M${x - 6},84 L${x + 6},84 L${x + 6},91.4 Q${x},88.6 ${x - 6},91.4 Z`} fill={skin} />}
        </g>
        <path d={kind === 'sleepy' ? `M${x - 5.2},91.3 Q${x},88.8 ${x + 5.2},91.3` : lash} fill="none" stroke={INK} strokeWidth={kind === 'lashes' ? 2.3 : 1.9} strokeLinecap="round" />
        {kind === 'lashes' && (
          <g stroke={INK} strokeWidth={1.4} strokeLinecap="round">
            <path d={`M${x + 6 * o},91.3 l${2.6 * o},-2.2`} />
            <path d={`M${x + 4 * o},88.6 l${2 * o},-2.6`} />
          </g>
        )}
      </g>
    )
  }

  // ----- brows (drawn for the left side, mirrored for the right) -----
  const BROWS: Record<AvatarConfig['brows'], [string, number]> = {
    natural: ['M80,81 Q86.5,77 93,79.5', 3.3],
    thick: ['M80,81 Q86.5,76.6 93,79.5', 5],
    thin: ['M80.5,80.8 Q86.5,77.6 92.5,79.6', 1.9],
    arched: ['M80,82 Q85,74.5 93,79', 3],
    straight: ['M80,80.5 Q86.5,79 93,79.5', 3.4],
    angry: ['M80,78.8 Q87,79 93.5,83', 3.6],
  }
  const brow = BROWS[a.brows] ?? BROWS.natural

  // ----- nose -----
  const nose = (() => {
    switch (a.nose) {
      case 'button':
        return <path d="M96.8,102.6 Q100,106.6 103.2,102.6" fill="none" stroke={shade} strokeWidth={2.1} strokeLinecap="round" />
      case 'wide':
        return (
          <g fill="none" stroke={shade} strokeLinecap="round">
            <path d="M94.5,103.4 Q96.8,106.8 100,105.6 Q103.2,106.8 105.5,103.4" strokeWidth={2.1} />
            <path d="M100,95 L99.4,100.5" strokeWidth={1.6} opacity={0.5} />
          </g>
        )
      case 'pointed':
        return <path d="M100.5,94 L97,104.6 Q99.6,106.4 102.8,105" fill="none" stroke={shade} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      case 'round':
        return (
          <g>
            <ellipse cx={100.5} cy={103.4} rx={4.4} ry={3.3} fill={shade} opacity={0.42} />
            <ellipse cx={99.4} cy={102.2} rx={1.6} ry={1} fill="#fff" opacity={0.35} />
          </g>
        )
      default:
        return <path d="M100,95 Q96.5,103.5 99.6,105.6 Q102,106.6 104,104.6" fill="none" stroke={shade} strokeWidth={2.1} strokeLinecap="round" />
    }
  })()

  // ----- mouth -----
  const mouth = (() => {
    switch (a.mouth) {
      case 'grin':
        return (
          <g>
            <path d="M89.5,111 Q100,125 110.5,111 Z" fill="#5B1F1D" />
            <path d="M91.6,111.6 L108.4,111.6 Q107.6,114.6 105.6,115.4 L94.4,115.4 Q92.4,114.6 91.6,111.6 Z" fill="#fff" />
            {lip && <path d="M89.5,111 Q100,125 110.5,111" fill="none" stroke={lip} strokeWidth={1.8} strokeLinecap="round" />}
          </g>
        )
      case 'laugh':
        return (
          <g>
            <path d="M88.5,110.5 Q100,129 111.5,110.5 Z" fill="#5B1F1D" />
            <path d="M90.8,111.2 L109.2,111.2 Q108.4,114.4 106.2,115.2 L93.8,115.2 Q91.6,114.4 90.8,111.2 Z" fill="#fff" />
            <path d="M94,121.4 Q100,116.4 106,121.4 Q100,125.2 94,121.4 Z" fill="#E8737A" />
            {lip && <path d="M88.5,110.5 Q100,129 111.5,110.5" fill="none" stroke={lip} strokeWidth={1.8} strokeLinecap="round" />}
          </g>
        )
      case 'lips':
        return (
          <g>
            <path d="M90,112.4 Q94.5,108.8 100,111 Q105.5,108.8 110,112.4 Q100,114.4 90,112.4 Z" fill={lip || mix(shade, '#B4473F', 0.45)} />
            <path d="M90.6,112.6 Q100,121.6 109.4,112.6 Q100,114.6 90.6,112.6 Z" fill={lip ? mix(lip, '#ffffff', 0.08) : mix(shade, '#C4574F', 0.4)} />
            <ellipse cx={101.5} cy={116.3} rx={3} ry={1} fill="#fff" opacity={0.28} />
            <path d="M90.5,112.5 Q100,114.6 109.5,112.5" fill="none" stroke={mix(lip || shade, '#000000', 0.35)} strokeWidth={1} strokeLinecap="round" />
          </g>
        )
      case 'tongue':
        return (
          <g>
            <path d="M100.5,115.4 Q100.8,122 104.6,121.6 Q108.2,120.8 106.8,114.4 Z" fill="#E8737A" />
            <path d="M91,112 Q100,120.5 109,112" fill="none" stroke={line} strokeWidth={2.8} strokeLinecap="round" />
          </g>
        )
      default:
        return (
          <path
            d={a.mouth === 'smirk' ? 'M92,114 Q102,117.5 109,110.5' : a.mouth === 'neutral' ? 'M93,114.2 Q100,115.2 107,114.2' : 'M91,112 Q100,120.5 109,112'}
            fill="none"
            stroke={line}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        )
    }
  })()

  // ----- beard -----
  const beardFull = `M${100 - cw + 0.8},90 C${100 - cw + 0.5},108 ${100 - jw - 6},${chin - 4} ${100 - jw * 0.5},${chin + 5} Q100,${chin + 9} ${100 + jw * 0.5},${chin + 5} C${100 + jw + 6},${chin - 4} ${100 + cw - 0.5},108 ${100 + cw - 0.8},90 C${100 + cw - 4},104 118,108.5 111,109 C106,106.5 94,106.5 89,109 C82,108.5 ${100 - cw + 4},104 ${100 - cw + 0.8},90 Z`
  const chinstrap = `M${100 - cw + 0.8},90 C${100 - cw + 0.5},108 ${100 - jw - 6},${chin - 4} ${100 - jw * 0.5},${chin + 5} Q100,${chin + 9} ${100 + jw * 0.5},${chin + 5} C${100 + jw + 6},${chin - 4} ${100 + cw - 0.5},108 ${100 + cw - 0.8},90 L${100 + cw - 4.5},92 C${100 + cw - 4.5},106 ${100 + jw + 1},${chin - 7} ${100 + jw * 0.4},${chin} Q100,${chin + 2.5} ${100 - jw * 0.4},${chin} C${100 - jw - 1},${chin - 7} ${100 - cw + 4.5},106 ${100 - cw + 4.5},92 Z`
  const mustache = 'M87.5,111 C91,104.5 109,104.5 112.5,111 C107,108.6 93,108.6 87.5,111 Z'

  const neckSkin = `M${100 - nw},100 L${100 - nw},140 Q100,146 ${100 + nw},140 L${100 + nw},100 Z`
  const shoulderLine = (s: -1 | 1, off: number) =>
    s === -1
      ? `M${100 - nw - 7},${139 + off} C${L + sw * 0.45},${142 + off} ${L + sw * 0.2},${146 + off} ${L + sw * 0.08},${154 + off} C${L - 2},${164 + off} ${L - 6},${182 + off} ${L - 7},240`
      : `M${100 + nw + 7},${139 + off} C${R - sw * 0.45},${142 + off} ${R - sw * 0.2},${146 + off} ${R - sw * 0.08},${154 + off} C${R + 2},${164 + off} ${R + 6},${182 + off} ${R + 7},240`

  const frame = shape === 'circle' ? <circle cx={100} cy={100} r={100} /> : <rect width={200} height={200} rx={shape === 'square' ? 44 : 0} />
  const frontHair = !!h.front && !covered

  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Avatar">
      <defs>
        <clipPath id={id('c')}>{frame}</clipPath>
        <clipPath id={id('body')}>
          <path d={torsoPath(sw, nw, trap)} />
        </clipPath>
        <clipPath id={id('cl')}>
          <path d={clothD} clipRule="evenodd" />
        </clipPath>
        <clipPath id={id('hc')}>
          <path d={head} />
        </clipPath>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={bgTop} />
          <stop offset="1" stopColor={bgBottom} />
        </linearGradient>
        <radialGradient id={id('h')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={skin} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
        <radialGradient id={id('sk')} cx="0.5" cy="0.15" r="0.75">
          <stop offset="0" stopColor={light} />
          <stop offset="0.6" stopColor={skin} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
        <radialGradient id={id('iris')} cx="0.45" cy="0.4" r="0.6">
          <stop offset="0" stopColor={mix(iris, '#ffffff', 0.35)} />
          <stop offset="1" stopColor={mix(iris, '#000000', 0.25)} />
        </radialGradient>
        <linearGradient id={id('hair')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={hairLight} />
          <stop offset="0.7" stopColor={hair} />
          <stop offset="1" stopColor={hairDark} />
        </linearGradient>
        <linearGradient id={id('cloth')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.18} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.24} />
        </linearGradient>
        <linearGradient id={id('gear')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(gear, '#ffffff', 0.2)} />
          <stop offset="1" stopColor={gearDark} />
        </linearGradient>
        <radialGradient id={id('gold')} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#FFF1B8" />
          <stop offset="0.5" stopColor={GOLD} />
          <stop offset="1" stopColor="#A9761E" />
        </radialGradient>
        <linearGradient id={id('lens')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF8A5B" />
          <stop offset="0.5" stopColor="#B05CF0" />
          <stop offset="1" stopColor="#2B7FF0" />
        </linearGradient>
        <linearGradient id={id('avi')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4A5A48" />
          <stop offset="1" stopColor="#141A14" />
        </linearGradient>
      </defs>
      <g clipPath={shape === 'none' ? undefined : `url(#${id('c')})`}>
        {shape !== 'none' && (
          <>
            <rect width={200} height={200} fill={url('bg')} />
            <g fill="#fff" stroke="#fff">
              {a.bgStyle === 'rays' && (
                <g opacity={0.12} stroke="none">
                  {Array.from({ length: 12 }, (_, i) => <path key={i} d="M100,110 L100,-200 L160,-190 Z" transform={`rotate(${i * 30} 100 110)`} />)}
                </g>
              )}
              {a.bgStyle === 'rings' && (
                <g fill="none" opacity={0.14} strokeWidth={9}>
                  {[36, 66, 96, 126].map((r) => <circle key={r} cx={100} cy={110} r={r} />)}
                </g>
              )}
              {a.bgStyle === 'dots' && (
                <g opacity={0.18} stroke="none">
                  {Array.from({ length: 13 * 13 }, (_, i) => <circle key={i} cx={(i % 13) * 16 + (Math.floor(i / 13) % 2) * 8} cy={Math.floor(i / 13) * 16} r={2.2} />)}
                </g>
              )}
              {a.bgStyle === 'stripes' && (
                <g opacity={0.1} stroke="none">
                  {Array.from({ length: 10 }, (_, i) => <rect key={i} x={-100 + i * 36} y={-60} width={14} height={340} transform="rotate(30 100 100)" />)}
                </g>
              )}
              {a.bgStyle === 'plates' && (
                <g fill="none" opacity={0.15}>
                  <circle cx={28} cy={44} r={30} strokeWidth={14} />
                  <circle cx={28} cy={44} r={9} strokeWidth={5} />
                  <circle cx={176} cy={150} r={24} strokeWidth={11} />
                  <circle cx={176} cy={150} r={7} strokeWidth={4} />
                </g>
              )}
            </g>
            <circle cx={40} cy={30} r={90} fill="#fff" opacity={0.12} />
          </>
        )}

        {/* the figure, zoomed so the face fills the frame */}
        <g transform={focus === 'head' ? 'translate(100 106) scale(1.62) translate(-100 -84)' : 'translate(100 108) scale(1.12) translate(-100 -100)'}>
          {a.head === 'capback' && <ellipse cx={100} cy={34} rx={24} ry={6} fill={gearDark} />}
          {h.back && <g fill={url('hair')}>{h.back}</g>}

          {/* body */}
          <path d={torsoPath(sw, nw, trap)} fill={url('sk')} />
          <g clipPath={url('body')}>
            <ellipse cx={100} cy={124} rx={nw + 4} ry={10} fill={shade} opacity={0.65} />
            {exposed && (
              <g fill="none" stroke={shade} strokeLinecap="round" opacity={0.5}>
                <path d={`M${100 - nw - 2},139 Q${100 - sw * 0.35},141 ${L + sw * 0.4},143`} strokeWidth={1.6} />
                <path d={`M${100 + nw + 2},139 Q${100 + sw * 0.35},141 ${R - sw * 0.4},143`} strokeWidth={1.6} />
                <path d={`M${L + sw * 0.3},150 C${L + sw * 0.36},160 ${L + sw * 0.36},172 ${L + sw * 0.3},184`} strokeWidth={1.8} />
                <path d={`M${R - sw * 0.3},150 C${R - sw * 0.36},160 ${R - sw * 0.36},172 ${R - sw * 0.3},184`} strokeWidth={1.8} />
              </g>
            )}
            {/* the top, cut to the body */}
            <path d={clothD} fillRule="evenodd" fill={cloth} />
            <g clipPath={url('cl')}>
              {a.print === 'twotone' && <path d={`M-20,96 H220 V150 C${R - sw * 0.2},158 ${100 + nw + 10},150 100,152 C${100 - nw - 10},150 ${L + sw * 0.2},158 -20,150 Z`} fill={second} />}
              {(a.print === 'stripes' || a.outfit === 'jacket') && (
                <g fill="none" stroke={a.print === 'stripes' ? second : '#fff'} strokeWidth={2.6} opacity={0.95}>
                  <path d={shoulderLine(-1, 4)} />
                  <path d={shoulderLine(-1, 9)} />
                  <path d={shoulderLine(1, 4)} />
                  <path d={shoulderLine(1, 9)} />
                </g>
              )}
              {a.outfit === 'jersey' && (
                <g fill="none" stroke={trim} strokeWidth={5} opacity={0.9}>
                  <path d={shoulderLine(-1, 2)} />
                  <path d={shoulderLine(1, 2)} />
                </g>
              )}
              {a.print === 'logo' && <path d="M2,0 L-3,7 L0.5,7 L-1.5,13 L4,4.5 L0.5,4.5 L2.5,0 Z" fill={second} transform={`translate(${100 + Math.max(nw + 10, sw * 0.42)} 150) scale(1.3)`} />}
              {a.print === 'number' && (
                <text x={100} y={180} textAnchor="middle" fontSize={26} fontWeight={800} fontFamily="ui-rounded, 'SF Pro Rounded', system-ui, sans-serif" fill={second}>
                  7
                </text>
              )}
              <path d={clothD} fillRule="evenodd" fill={url('cloth')} />
              {a.outfit === 'jacket' && (
                <g>
                  <path d="M100,121 L100,240" stroke={clothDark} strokeWidth={1.8} />
                  <rect x={98.2} y={132} width={3.6} height={7} rx={1.2} fill="#D9D9DE" />
                </g>
              )}
              {a.outfit === 'polo' && (
                <g>
                  <path d="M100,146 L100,170" stroke={clothDark} strokeWidth={1.2} />
                  <circle cx={100} cy={154} r={1.4} fill={mix(cloth, '#ffffff', 0.5)} />
                  <circle cx={100} cy={163} r={1.4} fill={mix(cloth, '#ffffff', 0.5)} />
                </g>
              )}
            </g>
            <path d={clothD} fillRule="evenodd" fill="none" stroke={clothDark} strokeWidth={1.1} opacity={0.6} />
            {a.outfit === 'compression' && <path d={`M${100 - nw},128 Q100,133 ${100 + nw},128`} fill="none" stroke={clothDark} strokeWidth={1.4} />}
            {a.outfit === 'jacket' && <path d={`M${100 - nw},123 Q100,128 ${100 + nw},123`} fill="none" stroke={clothDark} strokeWidth={1.4} />}
            {a.outfit === 'jersey' && <path d={`M${100 - nw - 3},134 L100,157 L${100 + nw + 3},134`} fill="none" stroke={trim} strokeWidth={2.4} />}
            {a.outfit === 'polo' && (
              <g fill={cloth} stroke={clothDark} strokeWidth={1.1} strokeLinejoin="round">
                <path d={`M${100 - nw - 1.5},130 Q${100 - nw - 12},138 ${100 - nw - 10},149 L98.5,149 Z`} />
                <path d={`M${100 + nw + 1.5},130 Q${100 + nw + 12},138 ${100 + nw + 10},149 L101.5,149 Z`} />
              </g>
            )}
          </g>
          {a.outfit === 'hoodie' && (
            <g>
              <path
                d={`M${100 - nw - 17},148 C${100 - nw - 21},120 ${100 + nw + 21},120 ${100 + nw + 17},148 Q100,158 ${100 - nw - 17},148 Z M${100 - nw - 8},142 C${100 - nw - 9},128 ${100 + nw + 9},128 ${100 + nw + 8},142 Q100,151 ${100 - nw - 8},142 Z`}
                fillRule="evenodd"
                fill={clothDark}
              />
              <path d={neckSkin} fill={url('sk')} />
              <ellipse cx={100} cy={124} rx={nw + 4} ry={10} fill={shade} opacity={0.65} />
              <g stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.85}>
                <path d="M95,152 L94,174" />
                <path d="M105,152 L106,174" />
              </g>
            </g>
          )}

          {/* neck pieces */}
          {(a.neck === 'chain' || a.neck === 'silver') && (
            <g fill="none" strokeLinecap="round">
              <path d={`M${100 - nw - 1},127 Q100,155 ${100 + nw + 1},127`} stroke={a.neck === 'chain' ? '#9A6A14' : '#7E848E'} strokeWidth={3} />
              <path d={`M${100 - nw - 1},127 Q100,155 ${100 + nw + 1},127`} stroke={a.neck === 'chain' ? GOLD : '#D9DDE3'} strokeWidth={2.4} strokeDasharray="2.4 1.3" />
              <circle cx={100} cy={142.5} r={2.6} fill={a.neck === 'chain' ? url('gold') : '#D9DDE3'} stroke="none" />
            </g>
          )}
          {a.neck === 'whistle' && (
            <g>
              <path d={`M${100 - nw - 1},127 Q97,160 100,166 Q103,160 ${100 + nw + 1},127`} fill="none" stroke="#FF3D6E" strokeWidth={2.2} />
              <rect x={95} y={164} width={11} height={6.5} rx={3} fill="#D9DDE3" stroke="#8A9099" strokeWidth={0.8} />
            </g>
          )}
          {a.neck === 'medal' && (
            <g>
              <path d={`M${100 - nw - 3},126 L${100 - nw + 3.5},126 L101.6,158 L98.4,158 Z`} fill="#2B7FF0" />
              <path d={`M${100 + nw + 3},126 L${100 + nw - 3.5},126 L98.4,158 L101.6,158 Z`} fill="#FF3D6E" />
              <circle cx={100} cy={164} r={8} fill={url('gold')} stroke="#A9761E" strokeWidth={1} />
              <path d="M100,159.6 L101.4,162.6 L104.6,162.9 L102.2,165 L102.9,168.2 L100,166.6 L97.1,168.2 L97.8,165 L95.4,162.9 L98.6,162.6 Z" fill="#FFF1B8" />
            </g>
          )}
          {a.neck === 'towel' && (
            <g>
              <path d={`M${100 - nw - 3},127 C${100 - nw - 9},134 ${L + sw * 0.32},140 ${L + sw * 0.1},152 L${L + sw * 0.04},240 L${L + sw * 0.3},240 L${L + sw * 0.34},160 C${L + sw * 0.42},150 ${100 - nw - 6},146 ${100 - nw + 5},139 Z`} fill="#F6F4EE" stroke="#D6D2C8" strokeWidth={1} />
              <path d={`M${L + sw * 0.07},172 L${L + sw * 0.33},172`} stroke={gear} strokeWidth={3} />
            </g>
          )}

          {/* head */}
          <g fill={skin}>
            <ellipse cx={100 - cw + 0.5} cy={93} rx={6.5} ry={9.5} />
            <ellipse cx={100 + cw - 0.5} cy={93} rx={6.5} ry={9.5} />
          </g>
          <g fill={shade} opacity={0.6}>
            <ellipse cx={100 - cw + 1} cy={94} rx={3} ry={5} />
            <ellipse cx={100 + cw - 1} cy={94} rx={3} ry={5} />
          </g>
          {a.ears === 'studs' && (
            <g fill={url('gold')}>
              <circle cx={100 - cw - 0.5} cy={100.5} r={1.9} />
              <circle cx={100 + cw + 0.5} cy={100.5} r={1.9} />
            </g>
          )}
          {a.ears === 'hoops' && (
            <g fill="none" stroke={GOLD} strokeWidth={1.7}>
              <circle cx={100 - cw - 0.5} cy={104.5} r={4} />
              <circle cx={100 + cw + 0.5} cy={104.5} r={4} />
            </g>
          )}
          <path d={head} fill={url('h')} />
          {a.hair === 'none' && !covered && <ellipse cx={86} cy={58} rx={11} ry={5} fill="#fff" opacity={0.28} transform="rotate(-22 86 58)" />}
          {/* hair shadow on the forehead */}
          {frontHair && (
            <g clipPath={url('hc')}>
              <g transform="translate(0 2.6)" fill={shade} opacity={0.38}>
                {h.front}
              </g>
            </g>
          )}

          {/* face details */}
          <g fill="#FF6B6B" opacity={a.detail === 'blush' ? 0.32 : 0.13}>
            <circle cx={79} cy={105} r={a.detail === 'blush' ? 7.5 : 6.5} />
            <circle cx={121} cy={105} r={a.detail === 'blush' ? 7.5 : 6.5} />
          </g>
          {a.detail === 'freckles' && (
            <g fill={mix(shade, '#5A2E1A', 0.35)} opacity={0.6}>
              {[[78, 101], [82, 104], [76, 105], [80, 108], [85, 101.5], [122, 101], [118, 104], [124, 105], [120, 108], [115, 101.5], [96, 99.5], [104, 99.5]].map(([x, y]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={0.95} />
              ))}
            </g>
          )}
          {a.detail === 'eyeblack' && (
            <g fill="#17171C">
              <rect x={80} y={100} width={13} height={3.6} rx={1.4} transform="rotate(-4 86 102)" />
              <rect x={107} y={100} width={13} height={3.6} rx={1.4} transform="rotate(4 114 102)" />
            </g>
          )}
          {a.detail === 'facepaint' && (
            <g stroke={second} strokeWidth={2.4} strokeLinecap="round" opacity={0.9}>
              <path d="M76,101 L84,107" />
              <path d="M75,106 L82,111" />
              <path d="M124,101 L116,107" />
              <path d="M125,106 L118,111" />
            </g>
          )}
          {a.detail === 'scar' && <path d="M83,74.5 L87.5,87" stroke={mix(skin, '#ffffff', 0.35)} strokeWidth={1.6} strokeLinecap="round" />}
          {a.detail === 'mole' && <circle cx={112.5} cy={108.5} r={1.2} fill="#3B2418" />}

          <path d={brow[0]} fill="none" stroke={browColor} strokeWidth={brow[1]} strokeLinecap="round" />
          <path d={brow[0]} fill="none" stroke={browColor} strokeWidth={brow[1]} strokeLinecap="round" transform="matrix(-1 0 0 1 200 0)" />
          {eye(87, -1)}
          {eye(113, 1)}
          {nose}

          {a.beard !== 'none' && (
            <g fill={url('hair')}>
              {a.beard === 'full' && <path d={beardFull} />}
              {a.beard === 'stubble' && <path d={beardFull} opacity={0.3} />}
              {a.beard === 'chinstrap' && <path d={chinstrap} fillRule="evenodd" />}
              {a.beard === 'goatee' && <path d={`M91.5,117 C91.5,123 95.5,${chin + 4} 100,${chin + 4} C104.5,${chin + 4} 108.5,123 108.5,117 C104,119.5 96,119.5 91.5,117 Z`} />}
              {(a.beard === 'full' || a.beard === 'goatee' || a.beard === 'mustache') && <path d={mustache} />}
            </g>
          )}
          {mouth}

          {frontHair && <g fill={url('hair')}>{h.front}</g>}
          {frontHair && h.shine && <path d={h.shine} fill="none" stroke="#fff" strokeOpacity={0.22} strokeWidth={3} strokeLinecap="round" />}

          {/* eyewear */}
          {(a.eyewear === 'round' || a.eyewear === 'square') && (
            <g>
              <g fill="#fff" fillOpacity={0.12} stroke={INK} strokeWidth={a.eyewear === 'square' ? 2.8 : 2.3}>
                {a.eyewear === 'round' ? (
                  <>
                    <circle cx={87} cy={92} r={7.6} />
                    <circle cx={113} cy={92} r={7.6} />
                  </>
                ) : (
                  <>
                    <rect x={76.5} y={85} width={21} height={14.5} rx={3.5} />
                    <rect x={102.5} y={85} width={21} height={14.5} rx={3.5} />
                  </>
                )}
              </g>
              <g fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round">
                <path d={a.eyewear === 'round' ? 'M94.6,90.5 Q100,88 105.4,90.5' : 'M97.5,90.5 Q100,88.5 102.5,90.5'} />
                <path d={`M${a.eyewear === 'round' ? 79.4 : 76.5},90 L${100 - cw + 1},88`} />
                <path d={`M${a.eyewear === 'round' ? 120.6 : 123.5},90 L${100 + cw - 1},88`} />
              </g>
              <path d="M81,88 L85,92 M107,88 L111,92" stroke="#fff" strokeWidth={1.4} opacity={0.45} strokeLinecap="round" />
            </g>
          )}
          {a.eyewear === 'sport' && (
            <g>
              <path d="M72.5,88 C80,82 120,82 127.5,88 L126.5,96 C120,101.5 106,101.5 100,96.5 C94,101.5 80,101.5 73.5,96 Z" fill={url('lens')} stroke={INK} strokeWidth={1.8} strokeLinejoin="round" />
              <path d="M78,88 Q90,85 98,87" stroke="#fff" strokeWidth={1.6} opacity={0.5} fill="none" strokeLinecap="round" />
              <path d={`M72.5,89 L${100 - cw + 1},87.5 M127.5,89 L${100 + cw - 1},87.5`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
            </g>
          )}
          {a.eyewear === 'aviator' && (
            <g>
              <g fill={url('avi')} stroke="#C9A040" strokeWidth={1.5} strokeLinejoin="round">
                <path d="M76.5,86 L97,86 Q98.4,96 92,99.6 Q85,102.4 79.6,98 Q75.6,93 76.5,86 Z" />
                <path d="M123.5,86 L103,86 Q101.6,96 108,99.6 Q115,102.4 120.4,98 Q124.4,93 123.5,86 Z" />
              </g>
              <g fill="none" stroke="#C9A040" strokeWidth={1.4} strokeLinecap="round">
                <path d="M97,87 Q100,85.2 103,87" />
                <path d="M96.5,86 Q100,83.4 103.5,86" />
                <path d={`M76.5,87 L${100 - cw + 1},86 M123.5,87 L${100 + cw - 1},86`} />
              </g>
              <path d="M80,89 L86,95 M106,89 L112,95" stroke="#fff" strokeWidth={1.6} opacity={0.3} strokeLinecap="round" />
            </g>
          )}

          {/* head gear */}
          {a.head === 'headband' && (
            <g>
              <path d="M65.5,70 C80,57.5 120,57.5 134.5,70 L134.5,79.5 C120,68 80,68 65.5,79.5 Z" fill={url('gear')} />
              <path d="M66,75 C80,63.5 120,63.5 134,75" fill="none" stroke="#fff" strokeOpacity={0.35} strokeWidth={1.3} />
            </g>
          )}
          {a.head === 'bandana' && (
            <g fill={url('gear')}>
              <path d="M65,72 C80,58 120,58 135,72 L135,80.5 C120,68 80,68 65,80.5 Z" />
              <path d="M132,71 L147,64 L144.5,76 Z" />
              <path d="M133,76 L147,84.5 L139.5,87 Z" />
              <g fill="#fff" opacity={0.55}>
                {[78, 90, 102, 114, 126].map((x) => <circle key={x} cx={x} cy={69 - Math.abs(x - 101) * 0.05} r={1.1} />)}
              </g>
            </g>
          )}
          {a.head === 'cap' && (
            <g>
              <path d="M63,80 C61,44 80,31 100,31 C120,31 139,44 137,80 Z" fill={url('gear')} />
              <path d="M100,33 L100,78" stroke={gearDark} strokeWidth={1.6} opacity={0.5} />
              <circle cx={100} cy={32} r={3.2} fill={gearDark} />
              <path d="M57,80 C80,71 120,71 143,80 C143,89 121,87 100,87 C79,87 57,89 57,80 Z" fill={gearDark} />
            </g>
          )}
          {a.head === 'capback' && (
            <g>
              <path d="M63,79 C61,44 80,31 100,31 C120,31 139,44 137,79 C124,73 112,71 100,71 C88,71 76,73 63,79 Z" fill={url('gear')} />
              <path d="M91.5,73 Q100,61 108.5,73 Q100,71 91.5,73 Z" fill={url('hair')} />
              <path d="M90.5,73.5 Q100,59.5 109.5,73.5" fill="none" stroke={gearDark} strokeWidth={2} />
              <path d="M100,33 L100,60" stroke={gearDark} strokeWidth={1.6} opacity={0.5} />
            </g>
          )}
          {a.head === 'beanie' && (
            <g>
              <circle cx={100} cy={25} r={8.5} fill={mix(gear, '#ffffff', 0.35)} />
              <path d="M62,80 C60,40 80,27 100,27 C120,27 140,40 138,80 Z" fill={url('gear')} />
              <path d="M60.5,68 C80,62 120,62 139.5,68 L139.5,82 C120,76 80,76 60.5,82 Z" fill={gearDark} />
              <g stroke="#000" strokeOpacity={0.18} strokeWidth={1.2}>
                {Array.from({ length: 15 }, (_, i) => (
                  <path key={i} d={`M${64 + i * 5},${66 - (i > 2 && i < 12 ? 1.6 : 0)} L${64 + i * 5},${80 - (i > 2 && i < 12 ? 2.4 : 0)}`} />
                ))}
              </g>
            </g>
          )}
          {a.head === 'headphones' && (
            <g>
              <path d="M62,94 C58,40 142,40 138,94" fill="none" stroke={gearDark} strokeWidth={7} strokeLinecap="round" />
              <rect x={56} y={82} width={14} height={25} rx={6} fill={url('gear')} />
              <rect x={130} y={82} width={14} height={25} rx={6} fill={url('gear')} />
            </g>
          )}
        </g>
      </g>
    </svg>
  )
})
