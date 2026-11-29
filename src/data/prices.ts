/**
 * Approximate shelf prices in Swiss supermarkets (standard lines, not organic),
 * per typical pack. Used to estimate what the shopping list costs.
 * They are reference values and can be changed per item in the app.
 * [pack size in g, price in CHF]
 */
export const PRICES: Record<string, [number, number]> = {
  oats: [500, 1.6],
  rice: [1000, 2.9],
  pasta: [500, 1.9],
  pasta_ww: [500, 2.3],
  quinoa: [500, 4.5],
  couscous: [500, 2.2],
  rice_noodles: [250, 2.5],
  bread_ww: [500, 3.2],
  wraps: [370, 3.2],
  potatoes: [2500, 4.5],
  sweet_potato: [1000, 4.5],
  egg: [360, 3.9],
  milk: [1000, 1.65],
  oat_milk: [1000, 2.5],
  skyr: [450, 3.3],
  quark: [500, 2.6],
  yogurt_gr: [500, 3.5],
  cottage: [200, 1.95],
  feta: [200, 3.4],
  parmesan: [150, 4.9],
  cream: [250, 2.4],
  butter: [250, 3.9],
  chicken: [500, 13.5],
  beef_mince: [500, 9.9],
  beef_strips: [400, 14],
  salmon: [250, 8.5],
  shrimp: [400, 9.9],
  tofu: [250, 2.95],
  hummus: [200, 2.95],
  tuna: [130, 1.8],
  lentils_red: [500, 2.6],
  chickpeas: [240, 1.2],
  kidney: [250, 1.2],
  corn: [140, 1.1],
  tomatoes_can: [400, 1.1],
  coconut_milk: [400, 2.4],
  soy_sauce: [250, 2.9],
  pesto: [190, 3.5],
  curry_paste: [110, 3.2],
  olive_oil: [500, 7.9],
  peanut_butter: [350, 3.9],
  honey: [500, 6.5],
  almonds: [200, 3.9],
  walnuts: [200, 4.2],
  chia: [300, 4.5],
  protein_powder: [750, 24.9],
  onion: [1000, 2.4],
  garlic: [250, 2.2],
  ginger: [150, 1.5],
  broccoli: [400, 2.9],
  spinach: [250, 3.2],
  zucchini: [500, 2.4],
  peppers: [500, 3.5],
  carrots: [1000, 2.2],
  mushrooms: [250, 2.9],
  tomatoes: [500, 3.2],
  cucumber: [300, 1.3],
  lettuce: [200, 2.2],
  avocado: [280, 3.2],
  lemon: [500, 2.5],
  spring_onion: [100, 1.5],
  banana: [1000, 2.7],
  apple: [1000, 3.9],
  peas: [750, 3.2],
  berries: [500, 5.5],
}

/** Pantry items you usually have at home and that last for weeks. */
export const STAPLES = new Set(['olive_oil', 'soy_sauce', 'honey', 'peanut_butter', 'protein_powder', 'curry_paste', 'chia', 'garlic', 'ginger'])

export interface PriceEstimate {
  chf: number
  packs: number
  packG: number
  /** price for the amount actually used (for long-lasting pantry items) */
  usedChf: number
}

/** Price for buying enough whole packs to cover `grams`. */
export function estimatePrice(key: string, grams?: number): PriceEstimate | undefined {
  const p = PRICES[key]
  if (!p) return undefined
  const [packG, price] = p
  const need = grams && grams > 0 ? grams : packG
  const packs = Math.max(1, Math.ceil(need / packG - 0.05))
  return { chf: round(packs * price), packs, packG, usedChf: round((need / packG) * price) }
}

export const round = (x: number) => Math.round(x * 20) / 20

export function chf(x: number): string {
  return `CHF ${x.toFixed(2)}`
}
