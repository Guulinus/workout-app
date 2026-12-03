import { memo, useId } from 'react'
import { BACKGROUNDS, HAIR_COLORS, OUTFIT_COLORS, SKINS, type AvatarConfig } from './config'

/** Mix two #rrggbb colours, t = share of b. */
function mix(a: string, b: string, t: number) {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  const c = [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t))
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const INK = '#231C1A'
const BUILD = { lean: { sw: 52, nw: 11.5 }, athletic: { sw: 67, nw: 14 }, strong: { sw: 86, nw: 19 } }

/**
 * An illustrated bust portrait drawn in SVG: sharp at every size and cheap to draw.
 * All shapes live in a 200 × 200 box, clipped to a circle (or a rounded square).
 */
export const Avatar = memo(function Avatar({ config: a, size = 64, shape = 'circle', focus = 'bust', className }: { config: AvatarConfig; size?: number; shape?: 'circle' | 'square' | 'none'; focus?: 'bust' | 'head'; className?: string }) {
  const uid = useId().replace(/:/g, '')
  const id = (k: string) => `${uid}${k}`
  const [skin, shade, light] = SKINS[a.skin] ?? SKINS[1]
  const hair = HAIR_COLORS[a.hairColor] ?? HAIR_COLORS[0]
  const hairLight = mix(hair, '#ffffff', 0.22)
  const hairDark = mix(hair, '#000000', 0.25)
  const cloth = OUTFIT_COLORS[a.outfitColor] ?? OUTFIT_COLORS[0]
  const clothDark = mix(cloth, '#000000', 0.22)
  const extra = OUTFIT_COLORS[a.extraColor] ?? OUTFIT_COLORS[2]
  const extraDark = mix(extra, '#000000', 0.25)
  const [bgTop, bgBottom] = BACKGROUNDS[a.bg] ?? BACKGROUNDS[0]
  const { sw, nw } = BUILD[a.build] ?? BUILD.athletic
  const L = 100 - sw
  const R = 100 + sw

  // face geometry
  const rx = a.face === 'round' ? 35.5 : 33
  const jaw = a.face === 'round' ? 124 : a.face === 'square' ? 127 : 125
  const head =
    a.face === 'square' ? (
      <path d="M67,82 C67,54 82,47 100,47 C118,47 133,54 133,82 L133,98 C133,116 122,126 106,127 L94,127 C78,126 67,116 67,98 Z" />
    ) : a.face === 'round' ? (
      <ellipse cx={100} cy={87} rx={35.5} ry={37} />
    ) : (
      <ellipse cx={100} cy={86} rx={33} ry={39} />
    )

  // torso with neck and traps
  const torso = `M${L - 10},200 C${L - 8},170 ${L + 2},152 ${L + 24},147 C${L + 40},143 ${100 - nw - 6},140 ${100 - nw},128 L${100 - nw},108 L${100 + nw},108 L${100 + nw},128 C${100 + nw + 6},140 ${R - 40},143 ${R - 24},147 C${R - 2},152 ${R + 8},170 ${R + 10},200 Z`
  const shirt = (neck: string) =>
    `M${L - 11},200 C${L - 9},170 ${L + 1},151 ${L + 24},146 C${L + 40},143 ${100 - nw - 14},141 ${100 - nw - 3},140.5 ${neck} C${100 + nw + 14},141 ${R - 40},143 ${R - 24},146 C${R - 1},151 ${R + 9},170 ${R + 11},200 Z`
  const outfit = (() => {
    switch (a.outfit) {
      case 'tank':
        return `M${L + 14},200 C${L + 16},178 ${100 - nw - 16},166 ${100 - nw - 9},142 L${100 - nw - 1},140.5 Q100,166 ${100 + nw + 1},140.5 L${100 + nw + 9},142 C${100 + nw + 16},166 ${R - 16},178 ${R - 14},200 Z`
      case 'stringer':
        return `M${L + 26},200 C${L + 26},180 ${100 - nw - 9},170 ${100 - nw - 5},142 L${100 - nw + 1},141 Q100,178 ${100 + nw - 1},141 L${100 + nw + 5},142 C${100 + nw + 9},170 ${R - 26},180 ${R - 26},200 Z`
      case 'compression':
        return shirt(`L${100 - nw - 1},134 Q100,140 ${100 + nw + 1},134 L${100 + nw + 3},140.5`)
      case 'jersey':
        return shirt(`L100,162 L${100 + nw + 3},140.5`)
      default:
        return shirt(`Q100,157 ${100 + nw + 3},140.5`)
    }
  })()
  const showsShoulders = a.outfit === 'tank' || a.outfit === 'stringer'

  // hair: what sits behind the head and what sits on top of it
  const back = (() => {
    switch (a.hair) {
      case 'afro':
        return <circle cx={100} cy={76} r={53} />
      case 'long':
        return <path d="M58,100 C54,52 76,35 100,35 C124,35 146,52 142,100 L147,160 C134,169 121,161 118,150 L82,150 C79,161 66,169 53,160 Z" />
      case 'bob':
        return <path d="M60,96 C56,54 76,38 100,38 C124,38 144,54 140,96 L141,120 C133,127 124,122 122,113 L78,113 C76,122 67,127 59,120 Z" />
      case 'ponytail':
        return <path d="M124,58 C152,58 162,92 153,130 C149,143 139,145 137,134 C143,106 141,84 122,72 Z" />
      case 'bun':
        return <circle cx={100} cy={37} r={16} />
      default:
        return null
    }
  })()
  const front = (() => {
    switch (a.hair) {
      case 'short':
        return <path d="M65,92 C61,58 78,40 101,40 C124,40 140,57 135,92 C133,80 130,72 125,66 C116,70 104,68 96,62 C90,68 78,70 72,68 C68,74 66,82 65,92 Z" />
      case 'buzz':
        return <path opacity={0.88} d="M67,84 C66,57 82,45 100,45 C118,45 134,57 133,84 C131,72 125,64 116,60 C106,57 94,57 84,60 C75,64 69,72 67,84 Z" />
      case 'quiff':
        return <path d="M65,90 C60,60 72,40 92,33 C102,26 119,26 129,35 C141,46 141,66 135,90 C133,78 129,70 124,64 C114,66 101,60 93,53 C87,62 77,68 71,70 C67,76 66,82 65,90 Z" />
      case 'sidepart':
        return <path d="M65,92 C60,56 80,40 102,40 C126,40 141,58 135,90 C133,77 128,69 121,63 C107,62 92,58 82,51 C80,60 74,68 69,73 C67,79 65,85 65,92 Z" />
      case 'curly':
        return (
          <g>
            <path d="M66,88 C62,58 80,44 100,44 C120,44 138,58 134,88 C128,72 116,64 100,64 C84,64 72,72 66,88 Z" />
            {Array.from({ length: 11 }, (_, i) => {
              const t = Math.PI * (1.04 - i * 0.108)
              return <circle key={i} cx={100 + 37 * Math.cos(t)} cy={80 - 37 * Math.sin(t)} r={i % 2 ? 10 : 11} />
            })}
            {Array.from({ length: 5 }, (_, i) => (
              <circle key={`f${i}`} cx={78 + i * 11} cy={58 + (i === 0 || i === 4 ? 4 : 0)} r={8} />
            ))}
          </g>
        )
      case 'afro':
        return (
          <g>
            {Array.from({ length: 7 }, (_, i) => (
              <circle key={i} cx={70 + i * 10} cy={57 + Math.abs(3 - i) * 2.2} r={9} />
            ))}
          </g>
        )
      case 'mohawk':
        return (
          <g>
            <path opacity={0.35} d="M67,84 C66,57 82,45 100,45 C118,45 134,57 133,84 C131,72 125,64 116,60 C106,57 94,57 84,60 C75,64 69,72 67,84 Z" />
            <path d="M91,64 C88,44 93,24 101,14 C108,25 112,44 109,64 C104,60 96,60 91,64 Z" />
          </g>
        )
      case 'bob':
        return <path d="M66,88 C63,57 80,43 101,43 C122,43 137,57 134,88 C131,74 124,64 112,60 C104,66 88,70 76,70 C71,75 68,81 66,88 Z" />
      case 'long':
        return <path d="M66,92 C62,56 80,42 100,42 C120,42 138,56 134,92 C130,72 118,60 102,55 L100,58 L98,55 C82,60 70,72 66,92 Z" />
      case 'ponytail':
      case 'bun':
        return <path d="M66,88 C63,56 80,42 100,42 C120,42 137,56 134,88 C130,70 118,58 100,57 C82,58 70,70 66,88 Z" />
      default:
        return null
    }
  })()

  const eyeY = 92
  const eye = (x: number) => (
    <g key={x}>
      <ellipse cx={x} cy={eyeY} rx={3.7} ry={a.eyes === 'focused' ? 3.3 : 4.4} fill={INK} />
      <circle cx={x + 1.3} cy={eyeY - 1.6} r={1.35} fill="#fff" />
    </g>
  )
  const arc = (x: number) => <path key={x} d={`M${x - 4.5},${eyeY + 1} Q${x},${eyeY - 4.5} ${x + 4.5},${eyeY + 1}`} fill="none" stroke={INK} strokeWidth={2.7} strokeLinecap="round" />
  const brows =
    a.eyes === 'focused'
      ? ['M80,79 Q87,79.5 93.5,83', 'M106.5,83 Q113,79.5 120,79']
      : a.eyes === 'happy'
        ? ['M80,79 Q86.5,75 93,78', 'M107,78 Q113.5,75 120,79']
        : ['M80,81 Q86.5,77 93,79.5', 'M107,79.5 Q113.5,77 120,81']
  const browColor = a.hair === 'none' || HAIR_COLORS.indexOf(hair) >= 7 ? mix(shade, '#000000', 0.35) : hairDark

  const beardFull = `M${100 - rx + 0.8},90 C${100 - rx},113 84,${jaw + 6} 100,${jaw + 7} C116,${jaw + 6} ${100 + rx},113 ${100 + rx - 0.8},90 C${100 + rx - 4},104 118,108.5 111,109 C106,106.5 94,106.5 89,109 C82,108.5 ${100 - rx + 4},104 ${100 - rx + 0.8},90 Z`
  const mustache = 'M87.5,111 C91,104.5 109,104.5 112.5,111 C107,108.6 93,108.6 87.5,111 Z'

  const clip = shape === 'circle' ? <circle cx={100} cy={100} r={100} /> : <rect width={200} height={200} rx={shape === 'square' ? 44 : 0} />

  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Avatar">
      <defs>
        <clipPath id={id('c')}>{clip}</clipPath>
        <linearGradient id={id('bg')} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor={bgTop} />
          <stop offset="1" stopColor={bgBottom} />
        </linearGradient>
        <radialGradient id={id('h')} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={skin} />
          <stop offset="1" stopColor={shade} />
        </radialGradient>
        <linearGradient id={id('hair')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={hairLight} />
          <stop offset="0.7" stopColor={hair} />
          <stop offset="1" stopColor={hairDark} />
        </linearGradient>
        <linearGradient id={id('cloth')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0.16} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0} />
          <stop offset="1" stopColor="#000" stopOpacity={0.22} />
        </linearGradient>
        <linearGradient id={id('extra')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(extra, '#ffffff', 0.18)} />
          <stop offset="1" stopColor={extraDark} />
        </linearGradient>
      </defs>
      <g clipPath={shape === 'none' ? undefined : `url(#${id('c')})`}>
        {shape !== 'none' && (
          <>
            <rect width={200} height={200} fill={`url(#${id('bg')})`} />
            <circle cx={40} cy={30} r={90} fill="#fff" opacity={0.14} />
          </>
        )}

        {/* the figure, zoomed so the face fills the frame */}
        <g transform={focus === 'head' ? 'translate(100 106) scale(1.62) translate(-100 -84)' : 'translate(100 113) scale(1.2) translate(-100 -100)'}>
        {back && <g fill={`url(#${id('hair')})`}>{back}</g>}

        {/* body */}
        <path d={torso} fill={skin} />
        <ellipse cx={100} cy={122} rx={nw + 3} ry={9} fill={shade} opacity={0.7} />
        {showsShoulders && (
          <g fill={shade} opacity={0.35}>
            <ellipse cx={L + 16} cy={166} rx={15} ry={19} />
            <ellipse cx={R - 16} cy={166} rx={15} ry={19} />
          </g>
        )}
        <path d={outfit} fill={cloth} />
        <path d={outfit} fill={`url(#${id('cloth')})`} />
        {a.outfit === 'tee' && (
          <g stroke={clothDark} strokeWidth={1.6} fill="none" opacity={0.55} strokeLinecap="round">
            <path d={`M${L + 10},170 C${L + 8},182 ${L + 6},192 ${L + 6},200`} />
            <path d={`M${R - 10},170 C${R - 8},182 ${R - 6},192 ${R - 6},200`} />
          </g>
        )}
        {a.outfit === 'jersey' && (
          <g fill="none" strokeLinecap="round" stroke={a.outfitColor === 1 ? '#1F2026' : '#ffffff'} opacity={0.85}>
            <path d={`M${100 - nw - 3},140.5 L100,162 L${100 + nw + 3},140.5`} strokeWidth={3} />
            <path d={`M${L + 4},162 C${L + 14},150 ${L + 28},146 ${100 - nw - 10},142`} strokeWidth={4} />
            <path d={`M${R - 4},162 C${R - 14},150 ${R - 28},146 ${100 + nw + 10},142`} strokeWidth={4} />
          </g>
        )}
        {a.outfit === 'compression' && (
          <g fill="none" stroke="#fff" strokeLinecap="round" opacity={0.18} strokeWidth={2}>
            <path d={`M${100 - 6},176 C${100 - 16},182 ${100 - 30},182 ${L + 26},172`} />
            <path d={`M${100 + 6},176 C${100 + 16},182 ${100 + 30},182 ${R - 26},172`} />
            <path d="M100,150 L100,200" opacity={0.6} />
          </g>
        )}
        {a.outfit === 'hoodie' && (
          <g>
            <path d={`M${100 - nw - 17},147 C${100 - nw - 19},127 ${100 + nw + 19},127 ${100 + nw + 17},147 Q100,163 ${100 - nw - 17},147 Z`} fill={clothDark} />
            <path d={`M${100 - nw - 9},142 C${100 - nw - 8},133 ${100 + nw + 8},133 ${100 + nw + 9},142 Q100,152 ${100 - nw - 9},142 Z`} fill={shade} opacity={0.9} />
            <g stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.85}>
              <path d="M95,152 L94,172" />
              <path d="M105,152 L106,172" />
            </g>
          </g>
        )}

        {/* head */}
        <g fill={skin}>
          <ellipse cx={100 - rx + 0.5} cy={93} rx={6.5} ry={9.5} />
          <ellipse cx={100 + rx - 0.5} cy={93} rx={6.5} ry={9.5} />
        </g>
        <g fill={shade} opacity={0.6}>
          <ellipse cx={100 - rx + 1} cy={94} rx={3} ry={5} />
          <ellipse cx={100 + rx - 1} cy={94} rx={3} ry={5} />
        </g>
        <g fill={`url(#${id('h')})`}>{head}</g>
        {a.hair === 'none' && <ellipse cx={86} cy={58} rx={11} ry={5} fill="#fff" opacity={0.28} transform="rotate(-22 86 58)" />}

        {/* face */}
        <g fill="#FF6B6B" opacity={0.15}>
          <circle cx={79} cy={105} r={6.5} />
          <circle cx={121} cy={105} r={6.5} />
        </g>
        <g fill="none" stroke={browColor} strokeWidth={3.3} strokeLinecap="round">
          {brows.map((d) => <path key={d} d={d} />)}
        </g>
        {a.eyes === 'happy' ? [arc(87), arc(113)] : a.eyes === 'wink' ? [eye(87), <path key="w" d={`M108.5,${eyeY} Q113,${eyeY + 2.5} 117.5,${eyeY}`} fill="none" stroke={INK} strokeWidth={2.7} strokeLinecap="round" />] : [eye(87), eye(113)]}
        <path d="M100,95 Q96.5,103.5 99.6,105.6 Q102,106.6 104,104.6" fill="none" stroke={shade} strokeWidth={2.1} strokeLinecap="round" />

        {a.beard !== 'none' && (
          <g fill={`url(#${id('hair')})`}>
            {a.beard === 'full' && <path d={beardFull} />}
            {a.beard === 'stubble' && <path d={beardFull} opacity={0.3} />}
            {a.beard === 'goatee' && <path d={`M91.5,117 C91.5,123 95.5,${jaw + 4} 100,${jaw + 4} C104.5,${jaw + 4} 108.5,123 108.5,117 C104,119.5 96,119.5 91.5,117 Z`} />}
            {(a.beard === 'full' || a.beard === 'goatee' || a.beard === 'mustache') && <path d={mustache} />}
          </g>
        )}

        {a.mouth === 'grin' ? (
          <g>
            <path d="M89.5,111 Q100,125 110.5,111 Z" fill="#5B1F1D" />
            <path d="M91.6,111.6 L108.4,111.6 Q107.6,114.6 105.6,115.4 L94.4,115.4 Q92.4,114.6 91.6,111.6 Z" fill="#fff" />
          </g>
        ) : (
          <path
            d={a.mouth === 'smirk' ? 'M92,114 Q102,117.5 109,110.5' : a.mouth === 'neutral' ? 'M93,114.2 Q100,115.2 107,114.2' : 'M91,112 Q100,120.5 109,112'}
            fill="none"
            stroke="#7A2E28"
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        )}

        {front && a.extra !== 'cap' && <g fill={`url(#${id('hair')})`}>{front}</g>}

        {/* extras */}
        {a.extra === 'headband' && <path d="M65.5,70 C80,57.5 120,57.5 134.5,70 L134.5,79.5 C120,68 80,68 65.5,79.5 Z" fill={`url(#${id('extra')})`} />}
        {a.extra === 'cap' && (
          <g>
            <path d="M63,80 C61,44 80,31 100,31 C120,31 139,44 137,80 Z" fill={`url(#${id('extra')})`} />
            <path d="M100,33 L100,78" stroke={extraDark} strokeWidth={1.6} opacity={0.5} />
            <circle cx={100} cy={32} r={3.2} fill={extraDark} />
            <path d="M57,80 C80,71 120,71 143,80 C143,89 121,87 100,87 C79,87 57,89 57,80 Z" fill={extraDark} />
          </g>
        )}
        {(a.extra === 'glasses' || a.extra === 'shades') && (
          <g>
            <g fill={a.extra === 'shades' ? '#15151C' : '#ffffff'} fillOpacity={a.extra === 'shades' ? 0.94 : 0.14} stroke={INK} strokeWidth={2.6}>
              <rect x={76.5} y={84.5} width={21} height={15} rx={a.extra === 'shades' ? 5 : 6.5} />
              <rect x={102.5} y={84.5} width={21} height={15} rx={a.extra === 'shades' ? 5 : 6.5} />
            </g>
            <g fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round">
              <path d="M97.5,90 Q100,88 102.5,90" />
              <path d="M76.5,89 L68,87.5" />
              <path d="M123.5,89 L132,87.5" />
            </g>
            {a.extra === 'shades' && <path d="M80,88 L86,95 M106,88 L112,95" stroke="#fff" strokeWidth={2} opacity={0.3} strokeLinecap="round" />}
          </g>
        )}
        {a.extra === 'earbuds' && (
          <g>
            <path d="M62,94 C58,40 142,40 138,94" fill="none" stroke={extraDark} strokeWidth={7} strokeLinecap="round" />
            <rect x={56} y={82} width={14} height={25} rx={6} fill={`url(#${id('extra')})`} />
            <rect x={130} y={82} width={14} height={25} rx={6} fill={`url(#${id('extra')})`} />
          </g>
        )}
        </g>
      </g>
    </svg>
  )
})
