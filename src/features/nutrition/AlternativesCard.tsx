import { Leaf, Loader2, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNav } from '@/app/nav'
import type { Food, Meal } from '@/lib/types'
import { Button, Section } from '@/ui'
import { fetchPrices, findAlternatives, getPosition, type Alternative, type Price } from './alternatives'
import { healthReport } from './health'

// cache per product so going back and forth does not hit the APIs again
const cache = new Map<string, Alternative[]>()

function priceText(p?: Price, stores?: string): string {
  if (p) {
    const where = [p.store, p.city].filter(Boolean).join(', ')
    const dist = p.distanceKm !== undefined ? `, ${p.distanceKm < 1 ? '< 1' : Math.round(p.distanceKm)} km` : ''
    return `${p.currency} ${p.price.toFixed(2)}${where ? ` bei ${where}` : ''}${dist}`
  }
  return stores ? `Erhältlich bei ${stores.split(',').slice(0, 3).join(',')}` : 'Noch kein Preis gemeldet'
}

export function AlternativesCard({ food, meal, date }: { food: Food; meal: Meal; date: string }) {
  const push = useNav((s) => s.push)
  const key = food.barcode ?? food.id
  const [alts, setAlts] = useState<Alternative[] | null>(cache.get(key) ?? null)
  const [prices, setPrices] = useState<Record<string, Price>>({})
  const [locating, setLocating] = useState(false)
  const [near, setNear] = useState(false)
  const [error, setError] = useState(false)
  const own = healthReport(food).score

  useEffect(() => {
    const ctrl = new AbortController()
    const run = async () => {
      try {
        const list = cache.get(key) ?? (await findAlternatives(food, ctrl.signal))
        cache.set(key, list)
        setAlts(list)
        setPrices(await fetchPrices(list.map((a) => a.food.barcode!).filter(Boolean), undefined, ctrl.signal))
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError(true)
      }
    }
    void run()
    return () => ctrl.abort()
  }, [food, key])

  const locate = async () => {
    if (!alts) return
    setLocating(true)
    const here = await getPosition()
    if (here) {
      setPrices(await fetchPrices(alts.map((a) => a.food.barcode!).filter(Boolean), here))
      setNear(true)
    }
    setLocating(false)
  }

  if (error) return null
  return (
    <Section
      title={<span className="flex items-center gap-1.5"><Leaf size={14} /> Gesündere Alternativen</span>}
      footer="Ähnliche Produkte aus der Schweiz mit besserem Score. Preise sind von Nutzern gemeldet (Open Prices) und können abweichen."
    >
      {!alts ? (
        <p className="flex items-center gap-2 px-4 py-4 text-[15px] text-[color:var(--ink-2)]"><Loader2 size={16} className="animate-spin" /> Suche Alternativen …</p>
      ) : alts.length === 0 ? (
        <p className="px-4 py-4 text-[15px] text-[color:var(--ink-2)]">{own >= 75 ? 'Dieses Produkt gehört schon zu den besten seiner Art.' : 'Keine bessere Alternative in der Datenbank gefunden.'}</p>
      ) : (
        <>
          {alts.map((a) => {
            const h = healthReport(a.food)
            const p = prices[a.food.barcode ?? '']
            return (
              <button key={a.food.id} onClick={() => push({ name: 'food', food: a.food, meal, date })} className="group flex w-full items-center gap-3 pl-4 text-left active:bg-[var(--fill)]">
                {a.food.image ? <img src={a.food.image} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-[10px] bg-white object-contain" /> : <span className="h-12 w-12 shrink-0 rounded-[10px] bg-[var(--fill)]" />}
                <div className="flex min-h-[68px] min-w-0 flex-1 items-center gap-2 border-b border-[color:var(--line)] py-2 pr-4 group-last:border-b-0">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[16px] font-medium">{a.food.name}</div>
                    <div className="truncate text-[13px] text-[color:var(--ink-2)]">{a.food.brand ? `${a.food.brand}, ` : ''}{a.food.per100.kcal} kcal / 100 g</div>
                    <div className="truncate text-[13px] font-medium text-[color:var(--color-sage)]">{priceText(p, a.food.stores)}</div>
                  </div>
                  <span className="num grid h-10 w-10 shrink-0 place-items-center rounded-full text-[15px] font-bold text-white" style={{ background: h.color }}>{h.score}</span>
                </div>
              </button>
            )
          })}
          {!near && (
            <div className="border-t border-[color:var(--line)] p-3">
              <Button size="sm" variant="tinted" icon={locating ? Loader2 : MapPin} disabled={locating} onClick={locate} className="w-full">Preise in meiner Nähe</Button>
            </div>
          )}
        </>
      )}
    </Section>
  )
}
