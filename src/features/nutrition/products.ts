// Non-food products (deodorant, shower gel, sunscreen, household …) from Open Beauty Facts
// and Open Products Facts, with an ingredient check for questionable substances.

export interface Product {
  id: string
  barcode: string
  name: string
  brand?: string
  image?: string
  quantity?: string
  kind: 'beauty' | 'product'
  categories?: string[]
  ingredients?: string
  ingredientTags?: string[]
  labels?: string[]
}

type Raw = Record<string, unknown>

export function parseNonFood(p: Raw, barcode: string, kind: Product['kind']): Product | null {
  const name = String(p.product_name_de || p.product_name || p.generic_name || '').trim()
  if (!name) return null
  const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : undefined)
  return {
    id: `${kind}:${barcode}`,
    barcode,
    name,
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() || undefined : undefined,
    image: typeof p.image_front_small_url === 'string' ? p.image_front_small_url : undefined,
    quantity: typeof p.quantity === 'string' ? p.quantity : undefined,
    kind,
    categories: arr(p.categories_tags),
    ingredients: String(p.ingredients_text_de || p.ingredients_text || '') || undefined,
    ingredientTags: arr(p.ingredients_tags),
    labels: arr(p.labels_tags),
  }
}

export type Concern = 'hoch' | 'mittel' | 'gering'

interface Rule {
  /** matched against the normalized ingredient text and tags */
  re: RegExp
  name: string
  level: Concern
  why: string
}

/**
 * Ingredients that are often criticised. "hoch" = banned in the EU or strong evidence of harm,
 * "mittel" = debated or a common allergen, "gering" = mostly a matter of preference or sensitive skin.
 */
const RULES: Rule[] = [
  { re: /alumini?um[- ](chlorohydrate|zirconium|chloride|sesquichlorohydrate)/, name: 'Aluminiumsalze', level: 'mittel', why: 'Wirkstoff in Antitranspirants. Umstritten; nicht auf frisch rasierter oder verletzter Haut verwenden. Deos ohne Aluminium sind eine Alternative.' },
  { re: /isobutylparaben|isopropylparaben|phenylparaben|benzylparaben|pentylparaben/, name: 'Verbotene Parabene', level: 'hoch', why: 'In der EU seit 2015 verboten, weil sie hormonell wirken können.' },
  { re: /\b(propyl|butyl)paraben/, name: 'Propyl- oder Butylparaben', level: 'mittel', why: 'Konservierungsstoffe mit möglicher hormoneller Wirkung, in der EU nur begrenzt erlaubt.' },
  { re: /\b(methyl|ethyl)paraben/, name: 'Methyl- oder Ethylparaben', level: 'gering', why: 'Gut untersuchte Konservierungsstoffe, gelten in kleinen Mengen als unbedenklich.' },
  { re: /triclosan|triclocarban/, name: 'Triclosan', level: 'hoch', why: 'Antibakterieller Stoff, kann Resistenzen fördern und hormonell wirken.' },
  { re: /\bbha\b|butylated hydroxyanisole/, name: 'BHA', level: 'hoch', why: 'Antioxidans, steht im Verdacht krebserregend und hormonell wirksam zu sein.' },
  { re: /\bbht\b|butylated hydroxytoluene/, name: 'BHT', level: 'mittel', why: 'Antioxidans, steht im Verdacht hormonell zu wirken.' },
  { re: /dmdm[- ]hydantoin|imidazolidinyl[- ]urea|diazolidinyl[- ]urea|quaternium[- ]15|bronopol|2-bromo-2-nitropropane|sodium[- ]hydroxymethylglycinate|formaldehyde/, name: 'Formaldehyd-Abspalter', level: 'hoch', why: 'Konservierungsstoffe, die Formaldehyd freisetzen. Formaldehyd ist ein bekanntes Allergen und krebserregend.' },
  { re: /methylchloroisothiazolinone|methylisothiazolinone/, name: 'Isothiazolinone', level: 'mittel', why: 'Konservierungsstoffe, die häufig Kontaktallergien auslösen.' },
  { re: /butylphenyl[- ]methylpropional|\blilial\b|hydroxyisohexyl[- ]3[- ]cyclohexene|\blyral\b/, name: 'Verbotene Duftstoffe (Lilial, Lyral)', level: 'hoch', why: 'In der EU inzwischen verboten (fortpflanzungsschädlich bzw. starke Allergene).' },
  { re: /benzophenone[- ]3|oxybenzone|octinoxate|ethylhexyl[- ]methoxycinnamate|homosalate|octocrylene/, name: 'Chemische UV-Filter', level: 'mittel', why: 'Einige UV-Filter stehen im Verdacht hormonell zu wirken und schaden Korallenriffen.' },
  { re: /cyclotetrasiloxane|cyclopentasiloxane|cyclohexasiloxane/, name: 'Zyklische Silikone (D4, D5, D6)', level: 'mittel', why: 'Bauen sich in der Umwelt kaum ab, in abwaschbaren Produkten in der EU eingeschränkt.' },
  { re: /polyethylene|polypropylene|nylon[- ]?(6|12)|acrylates[- ](copolymer|crosspolymer)|polymethyl[- ]methacrylate/, name: 'Mikroplastik / synthetische Polymere', level: 'mittel', why: 'Kunststoffe, die über das Abwasser in die Umwelt gelangen.' },
  { re: /p-phenylenediamine|resorcinol/, name: 'Haarfarbstoffe (PPD, Resorcin)', level: 'mittel', why: 'Starke Kontaktallergene.' },
  { re: /paraffinum[- ]liquidum|mineral[- ]oil|petrolatum|cera[- ]microcristallina/, name: 'Mineralöl', level: 'gering', why: 'Aus Erdöl, pflegt nur oberflächlich. Kann Spuren von Mineralöl-Kohlenwasserstoffen enthalten.' },
  { re: /\bpeg[- ]\d+|\bppg[- ]\d+/, name: 'PEG/PPG-Verbindungen', level: 'gering', why: 'Emulgatoren, können die Haut durchlässiger für andere Stoffe machen.' },
  { re: /sodium[- ]lauryl[- ]sulfate/, name: 'Natriumlaurylsulfat (SLS)', level: 'gering', why: 'Starkes Tensid, kann empfindliche Haut reizen und austrocknen.' },
  { re: /\btalc\b/, name: 'Talkum', level: 'gering', why: 'Puder, als Pulver eingeatmet bedenklich.' },
  { re: /triethanolamine/, name: 'Triethanolamin', level: 'gering', why: 'Kann die Haut reizen.' },
  { re: /alcohol[- ]denat/, name: 'Denaturierter Alkohol', level: 'gering', why: 'Kann die Haut austrocknen.' },
  { re: /limonene|linalool|citronellol|geraniol|eugenol|coumarin|citral|cinnamal|hexyl[- ]cinnamal|benzyl[- ](salicylate|benzoate|alcohol)|hydroxycitronellal|alpha[- ]isomethyl[- ]ionone|allergenic[- ]fragrances/, name: 'Deklarierte Duftstoff-Allergene', level: 'gering', why: 'Duftstoffe, die bei empfindlichen Menschen Allergien auslösen können. Für empfindliche Haut besser parfümfreie Produkte.' },
]

const GOOD_LABELS: Record<string, string> = {
  'en:vegan': 'Vegan',
  'en:organic': 'Bio',
  'en:eu-organic': 'EU-Bio',
  'en:natrue-label': 'NATRUE',
  'en:cosmos-organic': 'COSMOS Organic',
  'en:cosmos-natural': 'COSMOS Natural',
  'en:cruelty-free': 'Tierversuchsfrei',
  'en:leaping-bunny': 'Leaping Bunny',
  'en:without-aluminium': 'Ohne Aluminium',
  'en:no-aluminium': 'Ohne Aluminium',
  'en:fragrance-free': 'Parfümfrei',
}

export interface IngredientCheck {
  score: number
  label: 'Ausgezeichnet' | 'Gut' | 'Mässig' | 'Schlecht' | 'Unbekannt'
  color: string
  flags: { name: string; level: Concern; why: string }[]
  good: string[]
  /** no ingredient list available */
  unknown: boolean
}

const norm = (s: string) => s.toLowerCase().replace(/[_]/g, ' ').replace(/^[a-z]{2}:/gm, '')

export function checkIngredients(p: Product): IngredientCheck {
  const text = norm([p.ingredients ?? '', ...(p.ingredientTags ?? []).map((t) => t.replace(/^[a-z]{2}:/, ''))].join(' , '))
  const good = [...new Set((p.labels ?? []).map((l) => GOOD_LABELS[l]).filter(Boolean))]
  if (!text.trim()) return { score: 0, label: 'Unbekannt', color: '#8e8e93', flags: [], good, unknown: true }
  const flags = RULES.filter((r) => r.re.test(text)).map(({ name, level, why }) => ({ name, level, why }))
  // the specific paraben rule wins over the general one
  const names = new Set(flags.map((f) => f.name))
  const dedup = flags.filter((f) => !(f.name === 'Methyl- oder Ethylparaben' && names.has('Verbotene Parabene')))
  const weight = { hoch: 25, mittel: 12, gering: 4 }
  let score = 100 - dedup.reduce((a, f) => a + weight[f.level], 0) + Math.min(10, good.length * 5)
  score = Math.max(0, Math.min(100, score))
  const label = score >= 80 ? 'Ausgezeichnet' : score >= 60 ? 'Gut' : score >= 35 ? 'Mässig' : 'Schlecht'
  const color = score >= 80 ? '#30b35a' : score >= 60 ? '#8bc34a' : score >= 35 ? '#f5a623' : '#ff453a'
  const order = { hoch: 0, mittel: 1, gering: 2 }
  return { score, label, color, flags: dedup.sort((a, b) => order[a.level] - order[b.level]), good, unknown: false }
}
