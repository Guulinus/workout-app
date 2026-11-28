// Open Food Facts: free, open product database (no key needed).
import type { Food, Nutrients } from '@/lib/types'

const FIELDS = [
  'code',
  'product_name',
  'product_name_de',
  'generic_name_de',
  'brands',
  'nutriments',
  'nutriscore_grade',
  'nova_group',
  'additives_tags',
  'allergens_tags',
  'ingredients_text_de',
  'ingredients_text',
  'serving_quantity',
  'serving_size',
  'image_front_small_url',
  'nutrient_levels',
  'quantity',
  'categories_tags',
  'stores',
].join(',')

const ALLERGENS_DE: Record<string, string> = {
  gluten: 'Gluten',
  milk: 'Milch',
  eggs: 'Eier',
  nuts: 'Nüsse',
  peanuts: 'Erdnüsse',
  soybeans: 'Soja',
  fish: 'Fisch',
  crustaceans: 'Krebstiere',
  molluscs: 'Weichtiere',
  celery: 'Sellerie',
  mustard: 'Senf',
  'sesame-seeds': 'Sesam',
  'sulphur-dioxide-and-sulphites': 'Sulfite',
  lupin: 'Lupinen',
}

type OffProduct = Record<string, unknown> & { nutriments?: Record<string, number | string> }

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) ? n : undefined
}

export function parseProduct(p: OffProduct, barcode?: string): Food | null {
  const n = p.nutriments ?? {}
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined)
  if (kcal === undefined) return null
  const per100: Nutrients = {
    kcal: Math.round(kcal),
    protein: num(n['proteins_100g']) ?? 0,
    carbs: num(n['carbohydrates_100g']) ?? 0,
    fat: num(n['fat_100g']) ?? 0,
    sugar: num(n['sugars_100g']),
    fiber: num(n['fiber_100g']),
    salt: num(n['salt_100g']),
    satFat: num(n['saturated-fat_100g']),
  }
  const name = String(p.product_name_de || p.product_name || p.generic_name_de || 'Unbekanntes Produkt').trim()
  const code = String(p.code ?? barcode ?? '')
  const grade = typeof p.nutriscore_grade === 'string' && /^[a-e]$/.test(p.nutriscore_grade) ? p.nutriscore_grade : undefined
  const serving = num(p.serving_quantity)
  return {
    id: `off:${code}`,
    name,
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() || undefined : undefined,
    barcode: code || undefined,
    per100,
    servingG: serving && serving > 0 && serving < 2000 ? serving : undefined,
    servingLabel: typeof p.serving_size === 'string' ? p.serving_size : undefined,
    unit: /ml|cl|l\b/i.test(String(p.quantity ?? '')) ? 'ml' : 'g',
    source: 'off',
    image: typeof p.image_front_small_url === 'string' ? p.image_front_small_url : undefined,
    nutriScore: grade,
    nova: num(p.nova_group),
    additives: Array.isArray(p.additives_tags) ? (p.additives_tags as string[]) : undefined,
    allergens: Array.isArray(p.allergens_tags)
      ? (p.allergens_tags as string[]).map((a) => a.replace(/^en:/, '')).map((a) => ALLERGENS_DE[a] ?? a)
      : undefined,
    ingredients: String(p.ingredients_text_de || p.ingredients_text || '') || undefined,
    levels: (p.nutrient_levels as Food['levels']) ?? undefined,
    categories: Array.isArray(p.categories_tags) ? (p.categories_tags as string[]) : undefined,
    stores: typeof p.stores === 'string' && p.stores.trim() ? p.stores : undefined,
  }
}

export class OffError extends Error {}

export async function fetchByBarcode(barcode: string, signal?: AbortSignal): Promise<Food | null> {
  const clean = barcode.replace(/\D/g, '')
  if (clean.length < 6) throw new OffError('Dieser Barcode ist zu kurz.')
  let res: Response
  try {
    res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}&lc=de`, { signal })
  } catch {
    throw new OffError('Keine Verbindung zu Open Food Facts. Prüf deine Internetverbindung.')
  }
  if (res.status === 404) return null
  if (!res.ok) throw new OffError('Open Food Facts antwortet gerade nicht. Versuch es gleich nochmal.')
  const data = (await res.json()) as { status?: number; product?: OffProduct }
  if (!data.product || data.status === 0) return null
  return parseProduct(data.product, clean)
}

export async function searchProducts(query: string, signal?: AbortSignal): Promise<Food[]> {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=24&lc=de&fields=${FIELDS}`
  let res: Response
  try {
    res = await fetch(url, { signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new OffError('Keine Verbindung zu Open Food Facts.')
  }
  if (res.status === 429) throw new OffError('Zu viele Suchen in kurzer Zeit. Warte einen Moment.')
  if (!res.ok) throw new OffError('Die Online-Suche ist gerade nicht erreichbar.')
  const data = (await res.json()) as { products?: OffProduct[] }
  return (data.products ?? []).map((p) => parseProduct(p)).filter((f): f is Food => !!f && f.name !== 'Unbekanntes Produkt')
}
