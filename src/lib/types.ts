import type { AvatarConfig } from '@/features/avatar/config'
import type { RankState } from '@/features/progress/ranks'
// ---------- Profile ----------
export type Sex = 'male' | 'female'
export type Goal = 'muscle' | 'fatloss' | 'strength' | 'fitness' | 'endurance'
export type Experience = 'beginner' | 'intermediate' | 'advanced'
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very'
export type Limitation = 'knee' | 'back' | 'shoulder' | 'wrist' | 'impact'

export type Equipment =
  | 'bodyweight'
  | 'pullupbar'
  | 'dumbbell'
  | 'barbell'
  | 'bench'
  | 'kettlebell'
  | 'bands'
  | 'cable'
  | 'machine'
  | 'ezbar'
  | 'medball'
  | 'ball'
  | 'rope'

export interface Profile {
  id: 'me'
  name: string
  sex: Sex
  birthYear: number
  heightCm: number
  weightKg: number
  goal: Goal
  experience: Experience
  activity: Activity
  daysPerWeek: number
  minutesPerSession: number
  equipment: Equipment[]
  /** Heaviest dumbbell available (kg), helps cap suggestions */
  maxDumbbellKg?: number
  limitations: Limitation[]
  createdAt: number
  /** your drawn character; until set, one is made up from your name */
  avatar?: AvatarConfig
}

// ---------- Exercises ----------
export type Pattern =
  | 'skill'
  | 'push_h'
  | 'push_v'
  | 'pull_h'
  | 'pull_v'
  | 'squat'
  | 'hinge'
  | 'lunge'
  | 'core'
  | 'biceps'
  | 'triceps'
  | 'shoulders'
  | 'chest_iso'
  | 'legs_iso'
  | 'calves'
  | 'conditioning'
  | 'mobility'

export type LoadType = 'weight' | 'bodyweight' | 'time'

export interface RawExercise {
  id: string
  name: string
  level: 'beginner' | 'intermediate' | 'expert'
  mechanic: 'compound' | 'isolation' | null
  force: 'push' | 'pull' | 'static' | null
  equipment: string | null
  category: string
  primary: string[]
  secondary: string[]
  steps: string[]
  images: number
}

export interface Exercise extends RawExercise {
  /** German display name (falls back to English name) */
  title: string
  pattern?: Pattern
  requires: Equipment[]
  load: LoadType
  avoid: Limitation[]
  /** Bodyweight progression ladder: id of the easier / harder variant */
  easier?: string
  harder?: string
  /** German steps + common mistakes for curated exercises */
  stepsDe?: string[]
  mistakesDe?: string[]
  /** Core lift = stays the same over a whole block */
  core?: boolean
  /** Can be counted with the camera */
  camera?: 'pushup' | 'squat' | 'situp' | 'jack'
  curated: boolean
  /** Custom exercise created by the user */
  custom?: boolean
}

// ---------- Plan ----------
export interface PlanExercise {
  exerciseId: string
  sets: number
  repMin: number
  repMax: number
  /** For time-based exercises: seconds */
  seconds?: number
  restSec: number
  /** Suggested weight for next session (kg) */
  weightKg?: number
  pattern?: Pattern
}

export interface PlanDay {
  id: string
  name: string
  focus: string
  exercises: PlanExercise[]
}

export type Split = 'fullbody' | 'upperlower' | 'ppl'

export interface Plan {
  id: string
  createdAt: number
  split: Split
  /** 1-based block counter. Accessories rotate per block. */
  block: number
  /** Week within block, 1-based. Last week is a deload. */
  week: number
  blockLength: number
  days: PlanDay[]
  /** index of the next day to train */
  nextDay: number
  active: 1 | 0
  /** profile settings the plan was made for (to notice when they changed) */
  basis?: PlanBasis
}

export interface PlanBasis {
  /** version of the plan generator that made it */
  v?: number
  goal: Goal
  days: number
  minutes: number
  equipment: string
  limitations: string
  experience: Experience
}

// ---------- Sessions ----------
export interface SetLog {
  reps: number
  weightKg?: number
  seconds?: number
  done: boolean
  rpe?: number
  /** counted with camera */
  camera?: boolean
  formScore?: number
  /** camera proof (snapshots) */
  proofId?: string
}

/** Camera proof of a set: snapshots with skeleton and the rep timeline. */
export interface Proof {
  id: string
  sessionId?: string
  exerciseId: string
  createdAt: number
  reps: number
  seconds: number
  formScore: number
  issues: Record<string, number>
  repTimes: number[]
  images: Blob[]
}

export interface SessionExercise {
  exerciseId: string
  target: PlanExercise
  sets: SetLog[]
  /** coaching hint from the plan or skill (e.g. "Pro Seite") */
  note?: string
  /** your own note, carried over to the next time (e.g. "Sitz auf Stufe 4") */
  myNote?: string
  /** exercises with the same group id are a superset: done in turns, rest after each round */
  group?: string
}

/** A workout you saved to start again later (e.g. "Mein Push-Tag"). */
export interface WorkoutTemplate {
  id: string
  name: string
  created: number
  exercises: { exerciseId: string; target: PlanExercise; group?: string; myNote?: string }[]
}

export type Feedback = 'easy' | 'right' | 'hard'

export interface Session {
  id: string
  planId?: string
  dayId?: string
  dayName: string
  startedAt: number
  endedAt?: number
  exercises: SessionExercise[]
  feedback?: Feedback
  readiness?: number
  deload?: boolean
  note?: string
}

// ---------- Settings ----------
export type ThemeMode = 'auto' | 'light' | 'dark'
export type Palette = 'classic' | 'ocean' | 'sunset' | 'forest' | 'lavender' | 'candy' | 'sand' | 'aurora'
export type CardStyle = 'flat' | 'glass' | 'outline'
export type Corners = 'normal' | 'soft' | 'sharp'
export type TabStyle = 'floating' | 'classic'
export type DayKind = 'training' | 'rest'
export type TodayCard = 'rings' | 'next' | 'rank' | 'readiness' | 'nutrition' | 'badges' | 'challenge' | 'skill' | 'habits'

export interface PostureCheck {
  id: string
  date: string
  score: number
  findings: { id: string; title: string; severity: 1 | 2; value: string }[]
  /** exercise ids of the daily routine (see posture.ts) */
  routine: string[]
}
export interface Settings {
  id: 'app'
  theme: ThemeMode
  palette?: Palette
  cards?: CardStyle
  corners?: Corners
  tabStyle?: TabStyle
  accent: string
  units: 'kg' | 'lb'
  voice: boolean
  sounds: boolean
  autoRest: boolean
  restDefaultSec: number
  geminiKey?: string
  geminiModel: string
  /** OpenRouter key for the food photo AI (stays on this device) */
  openrouterKey?: string
  /** fine-tuning of the top / bottom bars in px */
  adjTop?: number
  adjBottom?: number
  /** haptic feedback on taps */
  haptics?: boolean
  /** camera: coloured flash of the frame per rep */
  repFlash?: boolean
  /** camera: draw the skeleton */
  showSkeleton?: boolean
  /** camera: speak the rep count */
  voiceCount?: boolean
  /** show labels under the tab icons */
  tabLabels?: boolean
  /** bumped when new Today cards are introduced (adds them once) */
  cardsVersion?: number
  /** cards on the Today screen, in order (missing = hidden) */
  todayCards?: TodayCard[]
  waterGoalMl: number
  /** adapt calories/carbs to training and rest days (default on) */
  dayCycling?: boolean
  /** how much more/less on training/rest days in % (default 10) */
  cyclePct?: number
  /** skill courses (handstand, pull-up …) */
  skills?: { id: string; stage: number; start: string; stageStart: string; attempts?: { stage: number; date: string; value: number }[]; done?: string }[]
  /** photo AI item name → product you scanned for it (see foodLinks.ts) */
  foodLinks?: Record<string, { foodId: string; n: number; last: number }>
  /** daily habits (see habits.ts) */
  habits?: { id: string; title: string; emoji: string; days?: number[]; auto?: 'workout' | 'protein' | 'water' | 'posture' | 'food'; created: string }[]
  /** date → ids of the habits done that day */
  habitLog?: Record<string, string[]>
  /** posture checks, numbers only (last 20) */
  postureChecks?: PostureCheck[]
  /** days the posture routine was done */
  postureDays?: string[]
  templates?: WorkoutTemplate[]
  /** last known ranks and their ups and downs */
  rankState?: RankState
  /** the 'take the strength test' hint on Today was dismissed */
  hideTestHint?: boolean
  /** strength test results (last 10) */
  strengthTests?: { date: string; score: number; results: { station: 'push' | 'pull' | 'legs' | 'core' | 'shoulders'; passed: number; value: number; levels: number }[] }[]
  /** training focus from the strength test: one extra set for these areas */
  focus?: ('push' | 'pull' | 'legs' | 'core' | 'shoulders')[]
  /** training focus from the physique scan */
  physiqueFocus?: ('push' | 'pull' | 'legs' | 'core' | 'shoulders')[]
  /** physique scans, numbers only (last 12) */
  physiqueScans?: PhysiqueScan[]
  /** running challenges */
  challenges?: { id: string; start: string }[]
  /** finished challenges (trophies) */
  challengesDone?: { id: string; date: string }[]
  /** manual day type per date (YYYY-MM-DD) */
  dayKinds?: Record<string, DayKind>
  /** push reminders (see app/notify.ts) */
  notify?: NotifyPrefs
  /** 'auto' (default): targets follow your profile and what you really burn; 'manual': yours */
  targetsMode?: 'auto' | 'manual'
  /** last check of the nutrition coach */
  coach?: { date: string; expenditure: number; formula: number; source: 'formula' | 'mixed' | 'data'; loggedDays: number; avgIntake?: number; trendPerWeek?: number }
  kcalTarget?: number
  proteinTarget?: number
  carbsTarget?: number
  fatTarget?: number
}

export interface NotifyPrefs {
  on: boolean
  training: boolean
  /** weekdays, 0 = Monday */
  days: number[]
  /** minutes after midnight */
  time: number
  streak: boolean
  ranks: boolean
  food: boolean
  foodTime: number
  water: boolean
  rest: boolean
  weekly: boolean
}

// ---------- Body ----------
export interface WeightEntry {
  id: string
  date: string // YYYY-MM-DD
  kg: number
}

export interface Readiness {
  date: string
  sleep: number // 1..5
  energy: number // 1..5
  soreness: number // 1..5 (5 = no soreness)
}

// ---------- Nutrition ----------
/** Nutrients per 100 g (or 100 ml) */
export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  fat: number
  sugar?: number
  fiber?: number
  salt?: number
  satFat?: number
}

export type FoodSource = 'off' | 'basic' | 'dish' | 'custom' | 'quick'

export interface Food {
  id: string
  name: string
  brand?: string
  barcode?: string
  per100: Nutrients
  /** typical portion in g/ml */
  servingG?: number
  servingLabel?: string
  unit?: 'g' | 'ml'
  source: FoodSource
  image?: string
  nutriScore?: string
  nova?: number
  additives?: string[]
  allergens?: string[]
  ingredients?: string
  levels?: Partial<Record<'fat' | 'saturated-fat' | 'sugars' | 'salt', 'low' | 'moderate' | 'high'>>
  /** Open Food Facts categories, general -> specific */
  categories?: string[]
  /** shops where it was seen, e.g. "Migros, Coop" */
  stores?: string
  favorite?: 0 | 1
  lastUsed?: number
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface FoodEntry {
  id: string
  date: string
  meal: Meal
  foodId: string
  name: string
  grams: number
  kcal: number
  protein: number
  carbs: number
  fat: number
  createdAt: number
}

export interface WaterDay {
  date: string
  ml: number
}

// ---------- Recipes & meal plan ----------
export type ShopCategory = 'produce' | 'meat' | 'dairy' | 'grains' | 'pantry' | 'frozen' | 'other'
export type RecipeTag = 'vegetarian' | 'vegan' | 'highprotein' | 'quick' | 'lowcarb'

export interface Ingredient {
  /** key of the ingredient (shopping list groups by it) */
  key: string
  name: string
  grams: number
  per100: Nutrients
  category: ShopCategory
  /** weight of one piece, to show "3 Stück" in the shopping list */
  pieceG?: number
}

export interface Recipe {
  id: string
  name: string
  servings: number
  minutes: number
  meals: Meal[]
  tags: RecipeTag[]
  ingredients: Ingredient[]
  steps: string[]
  custom?: boolean
  favorite?: 0 | 1
}

export interface PlanItem {
  id: string
  date: string
  meal: Meal
  recipeId: string
  servings: number
  logged?: boolean
}

export interface ShoppingItem {
  id: string
  key: string
  name: string
  grams?: number
  pieceG?: number
  category: ShopCategory
  checked: 0 | 1
  manual?: boolean
  /** own price in CHF (overrides the reference price) */
  price?: number
}

// ---------- Progress ----------
export interface Measurement {
  id: string
  date: string
  waist?: number
  chest?: number
  hips?: number
  arm?: number
  thigh?: number
  bodyFat?: number
}

export interface ProgressPhoto {
  id: string
  date: string
  pose: 'front' | 'side' | 'back'
  blob: Blob
}

// ---------- Physique scan ----------
export interface PhysiqueAi {
  muscles: Record<string, number>
  bodyFat?: string
  strengths: string[]
  weaknesses: string[]
  posture: string[]
  summary: string
  model: string
}

export interface PhysiqueScan {
  id: string
  date: string
  /** estimated sizes in cm */
  cm: Record<string, number>
  /** 1–5 per area */
  levels: Record<string, number>
  findings: string[]
  priorities: string[]
  ai?: PhysiqueAi
}
