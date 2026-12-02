import { AlertTriangle, BadgeCheck, Info, Package, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Screen, Section, cx } from '@/ui'
import { checkIngredients, type Concern, type Product } from './products'

const LEVEL: Record<Concern, { label: string; color: string }> = {
  hoch: { label: 'Bedenklich', color: '#ff453a' },
  mittel: { label: 'Umstritten', color: '#f5a623' },
  gering: { label: 'Hinweis', color: '#8e8e93' },
}

/** Check for non-food products: deodorant, shampoo, cream, cleaning products … */
export function ProductScreen({ product }: { product: Product }) {
  const c = checkIngredients(product)
  const [showAll, setShowAll] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  return (
    <Screen title={product.kind === 'beauty' ? 'Pflegeprodukt' : 'Produkt'} back="Ernährung">
      <div className="mx-4 flex items-center gap-4">
        {product.image ? (
          <img src={product.image} alt="" className="h-24 w-24 shrink-0 rounded-[16px] bg-white object-contain p-1" />
        ) : (
          <span className="grid h-24 w-24 shrink-0 place-items-center rounded-[16px] bg-[var(--fill)] text-[color:var(--ink-3)]"><Package size={36} /></span>
        )}
        <div className="min-w-0">
          <h2 className="text-[21px] font-bold leading-tight">{product.name}</h2>
          <p className="mt-0.5 text-[15px] text-[color:var(--ink-2)]">{[product.brand, product.quantity].filter(Boolean).join(', ')}</p>
          <p className="mt-1 text-[13px] text-[color:var(--ink-3)]">Kein Lebensmittel, wird nicht im Tagebuch gezählt.</p>
        </div>
      </div>

      <Section title="Inhaltsstoff-Check" footer={product.kind === 'beauty' ? 'Eigene Bewertung der Inhaltsstoffe. Daten: Open Beauty Facts.' : 'Eigene Bewertung der Inhaltsstoffe. Daten: Open Products Facts.'}>
        {c.unknown ? (
          <div className="flex gap-3 px-4 py-4 text-[15px] text-[color:var(--ink-2)]"><Info size={20} className="mt-0.5 shrink-0" />Für dieses Produkt sind noch keine Inhaltsstoffe erfasst. Du kannst sie auf openbeautyfacts.org ergänzen.</div>
        ) : (
          <>
            <div className="flex items-center gap-4 px-4 py-4">
              <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${c.color} ${c.score * 3.6}deg, var(--fill) 0)` }}>
                <div className="grid h-[58px] w-[58px] place-items-center rounded-full bg-[var(--surface)]"><span className="num text-[22px] font-bold">{c.score}</span></div>
              </div>
              <div>
                <div className="text-[20px] font-bold" style={{ color: c.color }}>{c.label}</div>
                <div className="text-[14px] text-[color:var(--ink-2)]">{c.flags.length === 0 ? 'Keine kritischen Inhaltsstoffe gefunden' : `${c.flags.length} ${c.flags.length === 1 ? 'Inhaltsstoff' : 'Inhaltsstoffe'} zum Beachten`}</div>
              </div>
            </div>
            {c.good.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-[color:var(--line)] px-4 py-3">
                {c.good.map((g) => <span key={g} className="flex items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--color-sage)_16%,transparent)] px-2.5 py-1 text-[13px] font-semibold text-[color:var(--color-sage)]"><BadgeCheck size={14} />{g}</span>)}
              </div>
            )}
            {c.flags.map((f) => (
              <button key={f.name} onClick={() => setOpen(open === f.name ? null : f.name)} className="block w-full border-t border-[color:var(--line)] px-4 py-3 text-left">
                <div className="flex items-center gap-2">
                  {f.level === 'gering' ? <Info size={17} style={{ color: LEVEL[f.level].color }} /> : <AlertTriangle size={17} style={{ color: LEVEL[f.level].color }} />}
                  <span className="flex-1 text-[15px] font-semibold">{f.name}</span>
                  <span className="text-[12px] font-semibold" style={{ color: LEVEL[f.level].color }}>{LEVEL[f.level].label}</span>
                </div>
                <p className={cx('mt-1 text-[14px] leading-snug text-[color:var(--ink-2)]', open !== f.name && 'line-clamp-1')}>{f.why}</p>
              </button>
            ))}
          </>
        )}
      </Section>

      {product.ingredients && (
        <Section title="Inhaltsstoffe">
          <button onClick={() => setShowAll(!showAll)} className="block w-full px-4 py-3 text-left">
            <p className={cx('text-[14px] leading-snug text-[color:var(--ink-2)]', !showAll && 'line-clamp-3')}>{product.ingredients}</p>
            <span className="mt-1 block text-[14px] font-semibold text-[color:var(--accent)]">{showAll ? 'Weniger anzeigen' : 'Alle anzeigen'}</span>
          </button>
        </Section>
      )}
      <p className="mx-6 mt-3 flex gap-1.5 text-[13px] text-[color:var(--ink-3)]"><Sparkles size={14} className="mt-0.5 shrink-0" />Die Bewertung zeigt Stoffe, die oft kritisiert werden. Sie ersetzt keine ärztliche Beratung, bei Allergien zählt immer die Packungsangabe.</p>
    </Screen>
  )
}
