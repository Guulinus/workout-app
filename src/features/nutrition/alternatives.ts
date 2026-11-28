// Healthier alternatives for a scanned product, sold in Switzerland, with crowd-sourced prices.
// Data: Open Food Facts (search + products) and Open Prices. All free, no key.
import type { Food } from '@/lib/types'
import { healthReport } from './health'
import { fetchByBarcode } from './off'

const GRADES = ['a', 'b', 'c', 'd', 'e']

interface Hit {
  code: string
  nutriscore_grade?: string
}

async function searchCategory(category: string, better: string[], country: string, signal?: AbortSignal): Promise<Hit[]> {
  const q = `categories:"${category}" AND countries:"${country}" AND nutrition_grades:(${better.join(' OR ')})`
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=12&sort_by=-unique_scans_n&fields=code,nutriscore_grade`
  const res = await fetch(url, { signal })
  if (!res.ok) return []
  const j = (await res.json()) as { hits?: Hit[] }
  return j.hits ?? []
}

export interface Alternative {
  food: Food
  score: number
  price?: Price
}

/**
 * Looks in the product's categories (most specific first) for products with a better
 * Nutri-Score that are sold in Switzerland, then keeps those our health score rates higher.
 */
export async function findAlternatives(food: Food, signal?: AbortSignal): Promise<Alternative[]> {
  const own = healthReport(food).score
  const grade = food.nutriScore ?? 'c'
  const better = GRADES.slice(0, Math.max(1, GRADES.indexOf(grade)))
  const cats = [...(food.categories ?? [])].reverse().filter((c) => c.startsWith('en:')).slice(0, 4)
  const seen = new Set<string>([food.barcode ?? ''])
  let hits: Hit[] = []
  // Swiss products first; if there are too few, neighbouring Germany (many products are sold in both).
  // Collect from several categories in parallel, then take the best Nutri-Scores first.
  for (const country of ['en:switzerland', 'en:germany']) {
    const results = await Promise.all(cats.map((c) => searchCategory(c, better, country, signal).catch(() => [] as Hit[])))
    for (const found of results)
      for (const h of found)
        if (!seen.has(h.code)) {
          seen.add(h.code)
          hits.push(h)
        }
    if (hits.length >= 4) break
  }
  hits = hits.sort((a, b) => GRADES.indexOf(a.nutriscore_grade ?? 'e') - GRADES.indexOf(b.nutriscore_grade ?? 'e'))
  const products = await Promise.all(hits.slice(0, 8).map((h) => fetchByBarcode(h.code, signal).catch(() => null)))
  return products
    .filter((p): p is Food => !!p)
    .map((p) => ({ food: p, score: healthReport(p).score }))
    .filter((a) => a.score > own + 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
}

// ---------------------------------------------------------------------------
// Prices (Open Prices: crowd-sourced receipts and price tags)
// ---------------------------------------------------------------------------
export interface Price {
  price: number
  currency: string
  store?: string
  city?: string
  date: string
  distanceKm?: number
}

interface RawPrice {
  product_code?: string
  price: number
  currency: string
  date: string
  location?: { osm_name?: string; osm_address_city?: string; osm_lat?: number; osm_lon?: number }
}

/** Default place for "nearby" prices (can be switched to the live location in the app). */
export const HOME = { name: 'Mörschwil', lat: 47.4706, lon: 9.4219 }

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLon = ((b.lon - a.lon) * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Best price per product: nearest store (if location known), else most recent in CHF, else most recent. */
export function pickPrice(list: RawPrice[], here?: { lat: number; lon: number }): Price | undefined {
  if (!list.length) return undefined
  const withDist = list.map((p) => ({
    p,
    d: here && p.location?.osm_lat !== undefined && p.location?.osm_lon !== undefined ? distanceKm(here, { lat: p.location.osm_lat, lon: p.location.osm_lon }) : undefined,
  }))
  const chf = withDist.filter((x) => x.p.currency === 'CHF')
  const pool = chf.length ? chf : withDist
  const best = here && pool.some((x) => x.d !== undefined) ? [...pool].sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9))[0] : [...pool].sort((a, b) => b.p.date.localeCompare(a.p.date))[0]
  return {
    price: best.p.price,
    currency: best.p.currency,
    store: best.p.location?.osm_name,
    city: best.p.location?.osm_address_city,
    date: best.p.date,
    distanceKm: best.d !== undefined ? Math.round(best.d * 10) / 10 : undefined,
  }
}

export async function fetchPrices(codes: string[], here?: { lat: number; lon: number }, signal?: AbortSignal): Promise<Record<string, Price>> {
  if (!codes.length) return {}
  const res = await fetch(`https://prices.openfoodfacts.org/api/v1/prices?product_code__in=${codes.join(',')}&size=100&order_by=-date`, { signal })
  if (!res.ok) return {}
  const j = (await res.json()) as { items?: RawPrice[] }
  const by: Record<string, RawPrice[]> = {}
  for (const p of j.items ?? []) if (p.product_code) (by[p.product_code] ??= []).push(p)
  const out: Record<string, Price> = {}
  for (const [code, list] of Object.entries(by)) {
    const pr = pickPrice(list, here)
    if (pr) out[code] = pr
  }
  return out
}

export function getPosition(): Promise<{ lat: number; lon: number } | undefined> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(undefined)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(undefined),
      { maximumAge: 10 * 60 * 1000, timeout: 8000 },
    )
  })
}
