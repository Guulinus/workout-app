import type { Ingredient, Meal, Recipe, RecipeTag, ShopCategory } from '@/lib/types'

/**
 * Ingredients as you buy them (raw values per 100 g), so recipe macros and
 * the shopping list both use the same amounts.
 * [name, kcal, protein, carbs, fat, category, grams per piece]
 */
type I = [string, number, number, number, number, ShopCategory, number?]

export const INGREDIENTS: Record<string, I> = {
  oats: ['Haferflocken', 372, 13.5, 59, 7, 'grains'],
  rice: ['Reis', 350, 7, 77, 0.6, 'grains'],
  pasta: ['Pasta', 355, 12.5, 71, 1.5, 'grains'],
  pasta_ww: ['Vollkornpasta', 340, 13, 64, 2.5, 'grains'],
  quinoa: ['Quinoa', 368, 14, 64, 6, 'grains'],
  couscous: ['Couscous', 356, 12.5, 72, 1.1, 'grains'],
  rice_noodles: ['Reisnudeln', 360, 6, 80, 0.6, 'grains'],
  bread_ww: ['Vollkornbrot', 220, 8, 39, 2.5, 'grains', 50],
  wraps: ['Tortilla-Wraps', 300, 8.5, 50, 7, 'grains', 60],
  potatoes: ['Kartoffeln', 77, 2, 17, 0.1, 'produce'],
  sweet_potato: ['Süsskartoffeln', 86, 1.6, 20, 0.1, 'produce', 300],
  egg: ['Eier', 143, 12.6, 0.7, 9.5, 'dairy', 60],
  milk: ['Milch', 58, 3.3, 4.8, 2.7, 'dairy'],
  oat_milk: ['Hafermilch', 46, 1, 6.5, 1.5, 'dairy'],
  skyr: ['Skyr', 63, 11, 4, 0.2, 'dairy'],
  quark: ['Magerquark', 67, 12, 4, 0.2, 'dairy'],
  yogurt_gr: ['Griechischer Joghurt', 115, 6, 4, 8.5, 'dairy'],
  cottage: ['Hüttenkäse', 98, 11, 3.4, 4.3, 'dairy'],
  feta: ['Feta', 265, 14, 4, 21, 'dairy'],
  parmesan: ['Parmesan', 392, 36, 0, 28, 'dairy'],
  cream: ['Halbrahm', 190, 2.7, 3.5, 18, 'dairy'],
  butter: ['Butter', 741, 0.7, 0.6, 82, 'dairy'],
  chicken: ['Pouletbrust', 110, 23, 0, 1.5, 'meat'],
  beef_mince: ['Rindshackfleisch', 200, 19, 0, 14, 'meat'],
  beef_strips: ['Rindsgeschnetzeltes', 130, 22, 0, 4.5, 'meat'],
  salmon: ['Lachsfilet', 200, 20, 0, 13, 'meat'],
  shrimp: ['Crevetten', 85, 20, 0.5, 0.5, 'frozen'],
  tofu: ['Tofu natur', 144, 15, 3, 8.7, 'other'],
  hummus: ['Hummus', 175, 8, 14, 10, 'other'],
  tuna: ['Thunfisch (Dose, abgetropft)', 116, 26, 0, 1, 'pantry', 130],
  lentils_red: ['Rote Linsen', 340, 24, 50, 1.5, 'pantry'],
  chickpeas: ['Kichererbsen (Dose, abgetropft)', 120, 7, 16, 2.6, 'pantry', 240],
  kidney: ['Kidneybohnen (Dose, abgetropft)', 105, 7, 15, 0.5, 'pantry', 250],
  corn: ['Mais (Dose, abgetropft)', 80, 2.7, 14, 1.2, 'pantry', 140],
  tomatoes_can: ['Gehackte Tomaten (Dose)', 22, 1.2, 3.5, 0.2, 'pantry', 400],
  coconut_milk: ['Kokosmilch light', 110, 1, 2.5, 11, 'pantry', 400],
  soy_sauce: ['Sojasauce', 60, 8, 6, 0.1, 'pantry'],
  pesto: ['Pesto', 480, 5, 5, 48, 'pantry'],
  curry_paste: ['Currypaste', 120, 2, 12, 7, 'pantry'],
  olive_oil: ['Olivenöl', 884, 0, 0, 100, 'pantry'],
  peanut_butter: ['Erdnussbutter', 588, 25, 20, 50, 'pantry'],
  honey: ['Honig', 304, 0.3, 82, 0, 'pantry'],
  almonds: ['Mandeln', 579, 21, 22, 50, 'pantry'],
  walnuts: ['Baumnüsse', 654, 15, 14, 65, 'pantry'],
  chia: ['Chiasamen', 486, 17, 42, 31, 'pantry'],
  protein_powder: ['Proteinpulver', 380, 78, 7, 5, 'pantry'],
  onion: ['Zwiebeln', 40, 1.1, 9, 0.1, 'produce', 100],
  garlic: ['Knoblauch', 149, 6.4, 33, 0.5, 'produce', 5],
  ginger: ['Ingwer', 80, 1.8, 18, 0.8, 'produce'],
  broccoli: ['Broccoli', 34, 2.8, 7, 0.4, 'produce', 400],
  spinach: ['Spinat', 23, 2.9, 3.6, 0.4, 'produce'],
  zucchini: ['Zucchetti', 17, 1.2, 3.1, 0.3, 'produce', 200],
  peppers: ['Peperoni', 31, 1, 6, 0.3, 'produce', 150],
  carrots: ['Karotten', 41, 0.9, 10, 0.2, 'produce', 80],
  mushrooms: ['Champignons', 22, 3.1, 3.3, 0.3, 'produce'],
  tomatoes: ['Tomaten', 18, 0.9, 3.9, 0.2, 'produce', 120],
  cucumber: ['Gurke', 15, 0.7, 3.6, 0.1, 'produce', 300],
  lettuce: ['Blattsalat', 15, 1.4, 2.9, 0.2, 'produce'],
  avocado: ['Avocado', 160, 2, 9, 15, 'produce', 140],
  lemon: ['Zitrone', 29, 1.1, 9, 0.3, 'produce', 100],
  spring_onion: ['Frühlingszwiebeln', 32, 1.8, 7, 0.2, 'produce'],
  banana: ['Bananen', 89, 1.1, 23, 0.3, 'produce', 120],
  apple: ['Äpfel', 52, 0.3, 14, 0.2, 'produce', 180],
  peas: ['Erbsen (TK)', 81, 5.4, 14, 0.4, 'frozen'],
  berries: ['Beeren (TK oder frisch)', 45, 0.8, 10, 0.4, 'frozen'],
}

export function ingredient(key: string, grams: number): Ingredient {
  const i = INGREDIENTS[key]
  if (!i) throw new Error(`Unknown ingredient ${key}`)
  const [name, kcal, protein, carbs, fat, category, pieceG] = i
  return { key, name, grams, per100: { kcal, protein, carbs, fat }, category, pieceG }
}

type R = {
  id: string
  name: string
  servings: number
  minutes: number
  meals: Meal[]
  tags: RecipeTag[]
  items: [string, number][]
  steps: string[]
}

const B: Meal[] = ['breakfast']
const LD: Meal[] = ['lunch', 'dinner']

const RAW: R[] = [
  // ---------------- Breakfast ----------------
  { id: 'overnight-oats', name: 'Overnight Oats mit Beeren', servings: 1, minutes: 5, meals: B, tags: ['vegetarian', 'quick'],
    items: [['oats', 60], ['skyr', 150], ['milk', 100], ['berries', 100], ['chia', 10], ['honey', 10]],
    steps: ['Haferflocken, Chiasamen, Skyr und Milch in einem Glas verrühren.', 'Über Nacht im Kühlschrank quellen lassen.', 'Am Morgen mit Beeren und Honig toppen.'] },
  { id: 'porridge-vegan', name: 'Haferbrei mit Banane', servings: 1, minutes: 10, meals: B, tags: ['vegan', 'quick'],
    items: [['oats', 70], ['oat_milk', 250], ['banana', 120], ['peanut_butter', 15], ['chia', 10]],
    steps: ['Haferflocken mit Hafermilch aufkochen und 3–4 Minuten köcheln lassen.', 'Chiasamen unterrühren.', 'Banane in Scheiben schneiden und mit Erdnussbutter darauf verteilen.'] },
  { id: 'scrambled-eggs', name: 'Rührei auf Vollkornbrot', servings: 1, minutes: 10, meals: B, tags: ['vegetarian', 'quick', 'highprotein'],
    items: [['egg', 180], ['bread_ww', 100], ['butter', 5], ['tomatoes', 120]],
    steps: ['Eier verquirlen, salzen und pfeffern.', 'In einer Pfanne mit Butter bei mittlerer Hitze langsam stocken lassen.', 'Auf getoastetem Brot mit Tomatenscheiben servieren.'] },
  { id: 'skyr-bowl', name: 'Skyr-Bowl mit Nüssen', servings: 1, minutes: 5, meals: ['breakfast', 'snack'], tags: ['vegetarian', 'quick', 'highprotein'],
    items: [['skyr', 250], ['berries', 100], ['walnuts', 20], ['oats', 20], ['honey', 10]],
    steps: ['Skyr in eine Schale geben.', 'Beeren, Haferflocken und gehackte Baumnüsse darüber verteilen.', 'Mit Honig beträufeln.'] },
  { id: 'protein-pancakes', name: 'Protein-Pancakes', servings: 2, minutes: 20, meals: B, tags: ['vegetarian', 'highprotein'],
    items: [['oats', 100], ['egg', 120], ['quark', 250], ['banana', 120], ['protein_powder', 30], ['berries', 150]],
    steps: ['Haferflocken, Eier, Quark, Banane und Proteinpulver fein pürieren.', 'Teig 5 Minuten ruhen lassen.', 'In einer beschichteten Pfanne kleine Pancakes von beiden Seiten goldbraun backen.', 'Mit Beeren servieren.'] },
  { id: 'bircher', name: 'Bircher Müesli', servings: 2, minutes: 10, meals: B, tags: ['vegetarian', 'quick'],
    items: [['oats', 120], ['quark', 200], ['milk', 200], ['apple', 180], ['almonds', 30], ['lemon', 20], ['honey', 15]],
    steps: ['Haferflocken mit Milch mischen und kurz quellen lassen.', 'Apfel grob raffeln und sofort mit Zitronensaft mischen.', 'Quark und Honig unterrühren, mit gehackten Mandeln bestreuen.'] },
  { id: 'avocado-toast', name: 'Avocado-Toast mit Ei', servings: 1, minutes: 10, meals: B, tags: ['vegetarian', 'quick'],
    items: [['bread_ww', 100], ['avocado', 70], ['egg', 120], ['lemon', 10]],
    steps: ['Eier 7 Minuten kochen, kalt abschrecken und schälen.', 'Avocado mit Zitronensaft, Salz und Pfeffer zerdrücken.', 'Auf getoastetes Brot streichen und mit Eierscheiben belegen.'] },

  // ---------------- Lunch / dinner ----------------
  { id: 'chicken-bowl', name: 'Poulet-Reis-Bowl mit Broccoli', servings: 2, minutes: 25, meals: LD, tags: ['highprotein'],
    items: [['chicken', 300], ['rice', 150], ['broccoli', 300], ['soy_sauce', 30], ['olive_oil', 10], ['garlic', 5], ['ginger', 10]],
    steps: ['Reis nach Packungsanleitung kochen.', 'Poulet in Würfel schneiden und im Öl anbraten.', 'Knoblauch, Ingwer und Broccoli dazugeben, 5 Minuten mitbraten.', 'Mit Sojasauce ablöschen und über dem Reis anrichten.'] },
  { id: 'bolognese', name: 'Spaghetti Bolognese', servings: 4, minutes: 35, meals: LD, tags: ['highprotein'],
    items: [['pasta', 400], ['beef_mince', 500], ['tomatoes_can', 800], ['onion', 100], ['carrots', 160], ['garlic', 10], ['olive_oil', 15], ['parmesan', 40]],
    steps: ['Zwiebel, Karotten und Knoblauch fein hacken und im Öl andünsten.', 'Hackfleisch dazugeben und krümelig anbraten.', 'Tomaten dazugeben, würzen und 20 Minuten köcheln lassen.', 'Spaghetti kochen und mit Sauce und Parmesan servieren.'] },
  { id: 'salmon-potatoes', name: 'Lachs mit Ofenkartoffeln und Spinat', servings: 2, minutes: 35, meals: LD, tags: ['highprotein'],
    items: [['salmon', 300], ['potatoes', 600], ['spinach', 300], ['olive_oil', 15], ['lemon', 50], ['garlic', 5]],
    steps: ['Ofen auf 200 °C vorheizen. Kartoffeln vierteln, mit Öl und Salz mischen und 25 Minuten backen.', 'Lachs würzen und die letzten 12 Minuten mitbacken.', 'Spinat mit Knoblauch kurz in der Pfanne zusammenfallen lassen.', 'Mit Zitrone servieren.'] },
  { id: 'chili-sin-carne', name: 'Chili sin Carne', servings: 4, minutes: 35, meals: LD, tags: ['vegan'],
    items: [['kidney', 500], ['corn', 280], ['tomatoes_can', 800], ['peppers', 300], ['onion', 100], ['garlic', 10], ['lentils_red', 100], ['olive_oil', 15], ['rice', 240]],
    steps: ['Zwiebel, Knoblauch und Peperoni würfeln und im Öl anbraten.', 'Linsen, Tomaten und 200 ml Wasser dazugeben, 15 Minuten köcheln.', 'Bohnen und Mais dazugeben, mit Chili, Kreuzkümmel und Paprika würzen.', 'Mit Reis servieren.'] },
  { id: 'lentil-curry', name: 'Linsen-Curry mit Reis', servings: 4, minutes: 30, meals: LD, tags: ['vegan'],
    items: [['lentils_red', 250], ['coconut_milk', 400], ['tomatoes_can', 400], ['spinach', 200], ['onion', 100], ['garlic', 10], ['ginger', 15], ['curry_paste', 40], ['rice', 240]],
    steps: ['Zwiebel, Knoblauch und Ingwer andünsten, Currypaste kurz mitrösten.', 'Linsen, Kokosmilch, Tomaten und 300 ml Wasser dazugeben.', '15 Minuten köcheln, bis die Linsen weich sind. Spinat unterheben.', 'Mit Reis servieren.'] },
  { id: 'chicken-wrap', name: 'Poulet-Wrap', servings: 2, minutes: 15, meals: ['lunch'], tags: ['quick', 'highprotein'],
    items: [['wraps', 120], ['chicken', 250], ['lettuce', 60], ['tomatoes', 120], ['cucumber', 100], ['yogurt_gr', 100], ['olive_oil', 5]],
    steps: ['Poulet in Streifen schneiden, würzen und anbraten.', 'Joghurt mit Salz, Pfeffer und etwas Knoblauch verrühren.', 'Wraps mit Sauce, Salat, Gemüse und Poulet füllen und einrollen.'] },
  { id: 'tuna-pasta', name: 'Thunfisch-Pasta mit Tomaten', servings: 2, minutes: 20, meals: LD, tags: ['quick', 'highprotein'],
    items: [['pasta_ww', 200], ['tuna', 260], ['tomatoes_can', 400], ['onion', 50], ['garlic', 5], ['olive_oil', 10], ['parmesan', 20]],
    steps: ['Pasta kochen.', 'Zwiebel und Knoblauch im Öl andünsten, Tomaten dazugeben und 10 Minuten köcheln.', 'Thunfisch unterheben und kurz erwärmen.', 'Mit der Pasta mischen und mit Parmesan servieren.'] },
  { id: 'oven-veg-feta', name: 'Ofengemüse mit Feta und Kichererbsen', servings: 2, minutes: 40, meals: LD, tags: ['vegetarian'],
    items: [['sweet_potato', 400], ['peppers', 300], ['zucchini', 200], ['chickpeas', 240], ['feta', 150], ['olive_oil', 20], ['onion', 100]],
    steps: ['Ofen auf 200 °C vorheizen.', 'Gemüse in Stücke schneiden, mit Kichererbsen, Öl und Gewürzen mischen.', '25 Minuten backen, dann Feta darüberbröckeln und 10 Minuten weiterbacken.'] },
  { id: 'tofu-noodles', name: 'Tofu-Gemüse-Pfanne mit Reisnudeln', servings: 2, minutes: 25, meals: LD, tags: ['vegan'],
    items: [['tofu', 300], ['rice_noodles', 150], ['peppers', 150], ['carrots', 160], ['broccoli', 200], ['soy_sauce', 40], ['ginger', 10], ['garlic', 5], ['peanut_butter', 20], ['spring_onion', 30]],
    steps: ['Reisnudeln nach Packung einweichen oder kochen.', 'Tofu würfeln und knusprig anbraten.', 'Gemüse mit Ingwer und Knoblauch 5 Minuten mitbraten.', 'Sojasauce mit Erdnussbutter verrühren, mit den Nudeln dazugeben und mit Frühlingszwiebeln servieren.'] },
  { id: 'quinoa-salad', name: 'Quinoa-Salat mit Feta', servings: 2, minutes: 20, meals: ['lunch'], tags: ['vegetarian', 'quick'],
    items: [['quinoa', 150], ['cucumber', 200], ['tomatoes', 240], ['feta', 120], ['olive_oil', 15], ['lemon', 50], ['spring_onion', 30]],
    steps: ['Quinoa gut spülen und 15 Minuten kochen, abkühlen lassen.', 'Gurke, Tomaten und Frühlingszwiebeln klein schneiden.', 'Alles mit Öl, Zitronensaft, Salz und Pfeffer mischen und Feta darüberbröckeln.'] },
  { id: 'veg-omelette', name: 'Gemüse-Omelette', servings: 1, minutes: 15, meals: ['breakfast', 'lunch', 'dinner'], tags: ['vegetarian', 'quick', 'lowcarb', 'highprotein'],
    items: [['egg', 180], ['peppers', 75], ['spinach', 50], ['mushrooms', 80], ['feta', 30], ['olive_oil', 5]],
    steps: ['Gemüse klein schneiden und im Öl anbraten.', 'Verquirlte Eier darübergiessen und bei kleiner Hitze stocken lassen.', 'Feta darüberbröckeln und zusammenklappen.'] },
  { id: 'mince-zucchini', name: 'Hackfleisch-Zucchetti-Pfanne', servings: 2, minutes: 25, meals: ['dinner'], tags: ['lowcarb', 'highprotein'],
    items: [['beef_mince', 300], ['zucchini', 400], ['tomatoes_can', 400], ['onion', 100], ['garlic', 5], ['feta', 60], ['olive_oil', 10]],
    steps: ['Zwiebel und Knoblauch andünsten, Hackfleisch krümelig anbraten.', 'Zucchetti würfeln und 5 Minuten mitbraten.', 'Tomaten dazugeben und 10 Minuten köcheln, mit Feta servieren.'] },
  { id: 'shrimp-couscous', name: 'Crevetten-Couscous', servings: 2, minutes: 20, meals: LD, tags: ['quick', 'highprotein'],
    items: [['shrimp', 300], ['couscous', 140], ['peas', 150], ['peppers', 150], ['lemon', 30], ['olive_oil', 15], ['garlic', 5]],
    steps: ['Couscous mit der gleichen Menge heissem Wasser übergiessen, 5 Minuten quellen lassen.', 'Crevetten mit Knoblauch im Öl anbraten.', 'Peperoni und Erbsen kurz mitbraten.', 'Alles mischen und mit Zitronensaft abschmecken.'] },
  { id: 'beef-rice', name: 'Rindsgeschnetzeltes mit Champignons und Reis', servings: 2, minutes: 30, meals: ['dinner'], tags: ['highprotein'],
    items: [['beef_strips', 300], ['mushrooms', 250], ['onion', 100], ['cream', 100], ['rice', 150], ['olive_oil', 10]],
    steps: ['Reis kochen.', 'Fleisch portionenweise scharf anbraten und herausnehmen.', 'Zwiebel und Champignons anbraten, Rahm dazugeben und kurz einkochen.', 'Fleisch zurück in die Sauce geben, würzen und mit Reis servieren.'] },
  { id: 'chicken-curry', name: 'Poulet-Curry mit Reis', servings: 3, minutes: 30, meals: LD, tags: ['highprotein'],
    items: [['chicken', 450], ['coconut_milk', 400], ['peppers', 150], ['peas', 150], ['onion', 100], ['curry_paste', 45], ['rice', 225]],
    steps: ['Reis kochen.', 'Poulet würfeln und mit Zwiebeln anbraten, Currypaste kurz mitrösten.', 'Kokosmilch, Peperoni und Erbsen dazugeben und 10 Minuten köcheln.'] },
  { id: 'pesto-pasta-chicken', name: 'Pesto-Pasta mit Poulet', servings: 2, minutes: 20, meals: LD, tags: ['quick', 'highprotein'],
    items: [['pasta', 180], ['chicken', 250], ['pesto', 50], ['tomatoes', 200], ['parmesan', 20]],
    steps: ['Pasta kochen.', 'Poulet in Streifen anbraten.', 'Pasta mit Pesto, Poulet und halbierten Tomaten mischen, mit Parmesan servieren.'] },

  // ---------------- Snacks ----------------
  { id: 'quark-berries', name: 'Magerquark mit Beeren', servings: 1, minutes: 3, meals: ['snack', 'breakfast'], tags: ['vegetarian', 'quick', 'highprotein'],
    items: [['quark', 250], ['berries', 100], ['honey', 10]],
    steps: ['Quark glatt rühren, Beeren und Honig darübergeben.'] },
  { id: 'protein-shake', name: 'Proteinshake mit Banane', servings: 1, minutes: 3, meals: ['snack', 'breakfast'], tags: ['vegetarian', 'quick', 'highprotein'],
    items: [['protein_powder', 30], ['milk', 300], ['banana', 120]],
    steps: ['Alles im Mixer oder Shaker gut mischen.'] },
  { id: 'cottage-cucumber', name: 'Hüttenkäse mit Gurke', servings: 1, minutes: 3, meals: ['snack'], tags: ['vegetarian', 'quick', 'highprotein', 'lowcarb'],
    items: [['cottage', 200], ['cucumber', 150]],
    steps: ['Gurke in Scheiben schneiden und mit Hüttenkäse, Salz und Pfeffer servieren.'] },
  { id: 'apple-pb', name: 'Apfel mit Erdnussbutter', servings: 1, minutes: 2, meals: ['snack'], tags: ['vegan', 'quick'],
    items: [['apple', 180], ['peanut_butter', 25]],
    steps: ['Apfel in Schnitze schneiden und in die Erdnussbutter tunken.'] },
  { id: 'hummus-veg', name: 'Hummus mit Gemüsesticks', servings: 1, minutes: 5, meals: ['snack'], tags: ['vegan', 'quick'],
    items: [['hummus', 100], ['carrots', 120], ['cucumber', 100], ['peppers', 75]],
    steps: ['Gemüse in Sticks schneiden und mit Hummus servieren.'] },
]

export const RECIPES: Recipe[] = RAW.map((r) => ({
  id: `recipe:${r.id}`,
  name: r.name,
  servings: r.servings,
  minutes: r.minutes,
  meals: r.meals,
  tags: r.tags,
  ingredients: r.items.map(([k, g]) => ingredient(k, g)),
  steps: r.steps,
}))

export const TAG_DE: Record<RecipeTag, string> = {
  vegetarian: 'Vegetarisch',
  vegan: 'Vegan',
  highprotein: 'Proteinreich',
  quick: 'Schnell',
  lowcarb: 'Low Carb',
}

export const CATEGORY_DE: Record<ShopCategory, string> = {
  produce: 'Obst und Gemüse',
  meat: 'Fleisch und Fisch',
  dairy: 'Milchprodukte und Eier',
  grains: 'Brot, Getreide, Pasta',
  pantry: 'Vorrat',
  frozen: 'Tiefkühl',
  other: 'Sonstiges',
}
