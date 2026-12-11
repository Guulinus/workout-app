// Food photo analysis with a free vision model on OpenRouter.
// The user's own key is stored only on the device (settings) and sent only to OpenRouter.

/**
 * Shared key injected at build time from the GitHub secret OPENROUTER_KEY
 * (never stored in the repository). Empty when not configured.
 */
export const SHARED_KEY: string = import.meta.env.VITE_OPENROUTER_KEY ?? ''

/** Own key from the settings wins over the shared one. */
export function effectiveKey(own?: string): string | undefined {
  return own?.trim() || SHARED_KEY || undefined
}

export interface AiItem {
  name: string
  /** how many pieces (3 apples, 2 croissants); grams and nutrients are for all of them */
  count?: number
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export interface AiResult {
  items: AiItem[]
  confidence: number
  model: string
}

/** Preferred free models with image input (tried in this order). */
const PREFERRED = ['nvidia/nemotron-3.5-super-vl:free', 'google/gemma-4-26b-a4b-it:free', 'google/gemma-4-31b-it:free']

let modelList: Promise<string[]> | null = null
/** Free image models currently offered (falls back to the preferred list if the lookup fails). */
async function freeVisionModels(): Promise<string[]> {
  modelList ??= fetch('https://openrouter.ai/api/v1/models')
    .then((r) => r.json())
    .then((j: { data: { id: string; architecture?: { input_modalities?: string[] } }[] }) => {
      const free = j.data.filter((m) => m.id.endsWith(':free') && m.architecture?.input_modalities?.includes('image')).map((m) => m.id)
      return [...PREFERRED.filter((p) => free.includes(p)), ...free.filter((f) => !PREFERRED.includes(f))]
    })
    .catch(() => PREFERRED)
  return modelList
}

const PROMPT = `Du bist Ernährungsberater. Analysiere das Essen auf dem Foto.
Liste jede erkennbare Komponente einzeln auf (z.B. Reis, Poulet, Sauce, Salat) mit realistischer Menge in Gramm
und den Nährwerten für genau diese Menge. Nutze Teller, Besteck und Hände als Grössenreferenz.
Gleiche Stücke (z.B. 3 Äpfel, 2 Gipfeli, 2 Tassen Kaffee) als EIN Eintrag mit "count" = Anzahl;
grams und Nährwerte gelten dann für alle Stücke zusammen.
Antworte NUR mit JSON in diesem Format, ohne weiteren Text:
{"items":[{"name":"deutscher Name","count":1,"grams":0,"kcal":0,"protein":0,"carbs":0,"fat":0}],"confidence":0.0}
Wenn kein Essen zu sehen ist: {"items":[],"confidence":0}`

/** Downscale to max 768 px JPEG: faster upload, cheaper for the model, plenty for food. */
export function toDataUrl(src: CanvasImageSource & { width: number; height: number }, max = 768): string {
  const scale = Math.min(1, max / Math.max(src.width, src.height))
  const c = document.createElement('canvas')
  c.width = Math.round(src.width * scale)
  c.height = Math.round(src.height * scale)
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.82)
}

export function parseAiJson(text: string): Omit<AiResult, 'model'> | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const j = JSON.parse(text.slice(start, end + 1)) as { items?: Partial<AiItem>[]; confidence?: number }
    const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : Number.parseFloat(String(v)) || 0)
    const items = (j.items ?? [])
      .filter((i) => i && typeof i.name === 'string' && i.name.trim())
      .map((i) => ({ name: String(i.name).trim(), count: Math.max(1, Math.min(20, Math.round(num(i.count) || 1))), grams: Math.round(num(i.grams)), kcal: Math.round(num(i.kcal)), protein: Math.round(num(i.protein) * 10) / 10, carbs: Math.round(num(i.carbs) * 10) / 10, fat: Math.round(num(i.fat) * 10) / 10 }))
      .filter((i) => i.grams > 0 && i.kcal >= 0)
    return { items, confidence: Math.max(0, Math.min(1, num(j.confidence))) }
  } catch {
    return null
  }
}

export class AiError extends Error {}

export async function analyzeFoodPhoto(dataUrl: string, key: string, signal?: AbortSignal): Promise<AiResult> {
  const models = await freeVisionModels()
  let lastError = 'Keine kostenlose Bild-KI verfügbar.'
  for (const model of models.slice(0, 5)) {
    let res: Response
    try {
      res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Forge' },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: dataUrl } }] }],
        }),
      })
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      throw new AiError('Keine Verbindung zu OpenRouter.')
    }
    if (res.status === 401 || res.status === 403) throw new AiError('Der OpenRouter-Key ist ungültig. Prüf ihn unter Ernährung → Ziele → Foto-KI.')
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number }; choices?: { message?: { content?: string } }[] }
    if (!res.ok || j.error) {
      // busy (429) or model can't take images (404): try the next free model
      lastError = res.status === 429 || j.error?.code === 429 ? 'Die kostenlosen KI-Modelle sind gerade ausgelastet. Versuch es in einer Minute nochmal.' : j.error?.message ?? lastError
      continue
    }
    const parsed = parseAiJson(j.choices?.[0]?.message?.content ?? '')
    if (parsed) return { ...parsed, model }
    lastError = 'Die KI-Antwort war unvollständig.'
  }
  throw new AiError(lastError)
}

/** Generic vision call: several images + a prompt, answer parsed by `parse` (tries several free models). */
export async function visionJson<T>(images: string[], prompt: string, key: string, parse: (text: string) => T | null, signal?: AbortSignal): Promise<T & { model: string }> {
  const models = await freeVisionModels()
  let lastError = 'Keine kostenlose Bild-KI verfügbar.'
  for (const model of models.slice(0, 5)) {
    let res: Response
    try {
      res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        signal,
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'Forge' },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, ...images.map((url) => ({ type: 'image_url', image_url: { url } }))] }],
        }),
      })
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw e
      throw new AiError('Keine Verbindung zu OpenRouter.')
    }
    if (res.status === 401 || res.status === 403) throw new AiError('Der OpenRouter-Key ist ungültig.')
    const j = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: number }; choices?: { message?: { content?: string } }[] }
    if (!res.ok || j.error) {
      lastError = res.status === 429 || j.error?.code === 429 ? 'Die kostenlosen KI-Modelle sind gerade ausgelastet. Versuch es in einer Minute nochmal.' : j.error?.message ?? lastError
      continue
    }
    const parsed = parse(j.choices?.[0]?.message?.content ?? '')
    if (parsed) return { ...parsed, model }
    lastError = 'Die KI-Antwort war unvollständig.'
  }
  throw new AiError(lastError)
}

export interface LabelValues {
  name?: string
  brand?: string
  kcal: number
  protein: number
  carbs: number
  fat: number
  sugar?: number
  salt?: number
}

const LABEL_PROMPT = `Lies die Nährwerttabelle auf dem Foto (Verpackung eines Lebensmittels).
Gib die Werte PRO 100 g bzw. 100 ml zurück. Wenn nur kJ angegeben sind, rechne in kcal um (kJ / 4.184).
Erkennst du Produktname oder Marke, gib sie mit an.
Antworte NUR mit JSON: {"name":"","brand":"","kcal":0,"protein":0,"carbs":0,"fat":0,"sugar":0,"salt":0}
Wenn keine Nährwerttabelle zu sehen ist: {"kcal":0}`

export function parseLabel(text: string): LabelValues | null {
  const a = text.indexOf('{')
  const b = text.lastIndexOf('}')
  if (a < 0 || b <= a) return null
  try {
    const j = JSON.parse(text.slice(a, b + 1)) as Record<string, unknown>
    const n = (v: unknown) => Math.max(0, Number.parseFloat(String(v ?? '').replace(',', '.')) || 0)
    if (!n(j.kcal)) return null
    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)
    return { name: str(j.name), brand: str(j.brand), kcal: Math.round(n(j.kcal)), protein: n(j.protein), carbs: n(j.carbs), fat: n(j.fat), sugar: j.sugar !== undefined ? n(j.sugar) : undefined, salt: j.salt !== undefined ? n(j.salt) : undefined }
  } catch {
    return null
  }
}

/** Reads a photographed nutrition label (for products that are missing in the database). */
export function readNutritionLabel(dataUrl: string, key: string, signal?: AbortSignal) {
  return visionJson([dataUrl], LABEL_PROMPT, key, parseLabel, signal)
}
