// Remembers which real product (scanned barcode) belongs to a dish part the photo AI names,
// e.g. "Naturjoghurt" → "Emmi Jogurt Nature". Next time the AI sees it, the app suggests it.

export interface FoodLink {
  foodId: string
  /** how often this link was confirmed */
  n: number
  last: number
}

export type FoodLinks = Record<string, FoodLink>

const STOP = new Set(['mit', 'und', 'ohne', 'in', 'aus', 'der', 'die', 'das', 'ein', 'eine', 'gekocht', 'gebraten', 'frisch', 'portion', 'stück', 'scheibe', 'scheiben'])

/** Lowercase words without umlauts or punctuation; small filler words removed. */
export function tokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t))
}

export const linkKey = (name: string) => tokens(name).sort().join(' ')

/** Words match if one contains the other ("joghurt" in "naturjoghurt"). */
const close = (a: string, b: string) => a === b || (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b))

function similarity(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0
  const hit = a.filter((t) => b.some((u) => close(t, u))).length
  return hit / Math.max(a.length, b.length)
}

/** Best remembered product for a name the AI gave (exact first, then similar words). */
export function findLink(links: FoodLinks | undefined, name: string): (FoodLink & { key: string; exact: boolean }) | undefined {
  if (!links) return undefined
  const key = linkKey(name)
  if (links[key]) return { ...links[key], key, exact: true }
  const t = tokens(name)
  let best: (FoodLink & { key: string; exact: boolean }) | undefined
  let bestScore = 0
  for (const [k, l] of Object.entries(links)) {
    const s = similarity(t, k.split(' '))
    if (s >= 0.5 && (s > bestScore || (s === bestScore && best && l.n > best.n))) {
      best = { ...l, key: k, exact: false }
      bestScore = s
    }
  }
  return best
}

export function remember(links: FoodLinks | undefined, name: string, foodId: string, now = Date.now()): FoodLinks {
  const key = linkKey(name)
  if (!key) return links ?? {}
  const prev = links?.[key]
  const next: FoodLinks = { ...(links ?? {}), [key]: { foodId, n: prev?.foodId === foodId ? prev.n + 1 : 1, last: now } }
  // keep the 300 most recent links
  const entries = Object.entries(next).sort((a, b) => b[1].last - a[1].last).slice(0, 300)
  return Object.fromEntries(entries)
}

export function forget(links: FoodLinks | undefined, name: string): FoodLinks {
  const next = { ...(links ?? {}) }
  delete next[linkKey(name)]
  return next
}

/** Auto-apply only when the link was confirmed at least twice; otherwise just suggest it. */
export const isSure = (l: FoodLink & { exact: boolean }) => l.n >= 2 && l.exact
