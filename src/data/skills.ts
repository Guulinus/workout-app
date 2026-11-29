// Calisthenics skill courses. Each skill is a path of stages; every stage has a short
// routine and a test. Pass the test to unlock the next stage. The paths follow the
// usual progressions from calisthenics coaching (e.g. wall handstand before free
// balance, negatives and band help before the first pull-up).
import type { Equipment, LoadType } from '@/lib/types'

/** Drills that are not in the exercise database. Added to the catalog with pattern "skill". */
export interface SkillExercise {
  id: string
  en: string
  de: string
  load: LoadType
  level: 'beginner' | 'intermediate' | 'expert'
  primary: string
  secondary: string[]
  requires?: Equipment[]
  steps: string[]
  mistakes?: string[]
}

export const SKILL_EXERCISES: SkillExercise[] = [
  { id: 'skill_wrist_prep', en: 'Wrist Warm-up', de: 'Handgelenke aufwärmen', load: 'time', level: 'beginner', primary: 'forearms', secondary: [],
    steps: ['Im Vierfüsslerstand die Handflächen flach auf den Boden.', 'Langsam nach vorne, hinten und zur Seite schaukeln.', 'Dann Handrücken auf den Boden und sanft dehnen.', 'Zum Schluss Fäuste machen und kreisen.'] },
  { id: 'skill_wall_walk', en: 'Wall Walk', de: 'Wall Walk (Wand hochlaufen)', load: 'bodyweight', level: 'beginner', primary: 'shoulders', secondary: ['triceps', 'abdominals'],
    steps: ['In Liegestützposition, Füsse an der Wand.', 'Mit den Füssen die Wand hochlaufen und die Hände näher zur Wand setzen.', 'So weit gehen, wie es sich sicher anfühlt, kurz halten.', 'Kontrolliert wieder zurücklaufen.'],
    mistakes: ['Hohlkreuz', 'Zu schnell hochlaufen'] },
  { id: 'skill_ctw_handstand', en: 'Chest-to-Wall Handstand', de: 'Handstand Brust zur Wand', load: 'time', level: 'intermediate', primary: 'shoulders', secondary: ['triceps', 'abdominals'], requires: [],
    steps: ['Wie beim Wall Walk hochlaufen, bis Bauch und Brust fast die Wand berühren.', 'Hände schulterbreit, ca. eine Handbreite von der Wand.', 'Arme durchstrecken, Schultern zu den Ohren schieben.', 'Bauch und Po fest, Körper eine gerade Linie, Zehen zeigen nach oben.'],
    mistakes: ['Schultern nicht ganz geöffnet', 'Hohlkreuz', 'Kopf weit in den Nacken'] },
  { id: 'skill_shoulder_taps_wall', en: 'Wall Handstand Shoulder Taps', de: 'Schulter-Taps im Wand-Handstand', load: 'bodyweight', level: 'intermediate', primary: 'shoulders', secondary: ['abdominals'],
    steps: ['Im Handstand Brust zur Wand.', 'Gewicht auf eine Hand verlagern.', 'Mit der anderen Hand kurz die Schulter berühren.', 'Abwechselnd, ohne dass der Körper stark schwankt.'] },
  { id: 'skill_heel_pulls', en: 'Wall Handstand Heel Pulls', de: 'Handstand: Füsse von der Wand lösen', load: 'time', level: 'intermediate', primary: 'shoulders', secondary: ['abdominals', 'forearms'],
    steps: ['Rücken zur Wand in den Handstand (Aufschwung oder Wall Walk).', 'Mit den Fingern Druck geben, bis die Füsse sich von der Wand lösen.', 'So lange wie möglich frei balancieren.', 'Fallen die Füsse zurück, wieder lösen.'],
    mistakes: ['Mit der Schulter statt mit den Fingern korrigieren', 'Beine nicht zusammen'] },
  { id: 'skill_kick_up', en: 'Handstand Kick-up', de: 'Handstand-Aufschwung', load: 'bodyweight', level: 'intermediate', primary: 'shoulders', secondary: ['abdominals'],
    steps: ['Ausfallschritt, Arme gestreckt über dem Kopf.', 'Hände auf den Boden setzen, hinteres Bein gestreckt hochschwingen.', 'Das Sprungbein folgt, bis beide Beine oben zusammen sind.', 'Vorher das Abrollen oder Seitwärts-Abfallen üben.'] },
  { id: 'skill_freestanding_hs', en: 'Freestanding Handstand', de: 'Freier Handstand', load: 'time', level: 'expert', primary: 'shoulders', secondary: ['abdominals', 'forearms'],
    steps: ['Aufschwung in den Handstand ohne Wand.', 'Arme gestreckt, Schultern offen, Körper gerade.', 'Fällt der Körper nach vorne: Finger in den Boden drücken.', 'Fällt er nach hinten: Handballen drücken.'] },
  { id: 'skill_dead_hang', en: 'Dead Hang', de: 'Hängen an der Stange', load: 'time', level: 'beginner', primary: 'forearms', secondary: ['lats'], requires: ['pullupbar'],
    steps: ['Schulterbreit an die Stange greifen.', 'Mit gestreckten Armen hängen, Füsse vom Boden.', 'Schultern leicht aktiv, nicht ganz in die Ohren sinken lassen.'] },
  { id: 'skill_flexed_hang', en: 'Flexed Arm Hang', de: 'Oben halten (Kinn über der Stange)', load: 'time', level: 'beginner', primary: 'lats', secondary: ['biceps'], requires: ['pullupbar'],
    steps: ['Mit Hilfe (Stuhl oder Sprung) nach oben, Kinn über die Stange.', 'Ellbogen eng, Brust zur Stange.', 'Position so lange wie möglich halten.'] },
  { id: 'skill_explosive_pullup', en: 'Explosive Chest-to-Bar Pull-up', de: 'Explosive Klimmzüge (Brust zur Stange)', load: 'bodyweight', level: 'expert', primary: 'lats', secondary: ['biceps', 'middle back'], requires: ['pullupbar'],
    steps: ['Aus dem Hang so schnell und hoch wie möglich ziehen.', 'Ziel: die Brust berührt die Stange.', 'Kontrolliert wieder ablassen.'] },
  { id: 'skill_straight_bar_dip', en: 'Straight Bar Dip', de: 'Dips an der Stange', load: 'bodyweight', level: 'intermediate', primary: 'triceps', secondary: ['chest', 'shoulders'], requires: ['pullupbar'],
    steps: ['Oben auf der Stange stützen, Stange vor dem Bauch.', 'Oberkörper nach vorne lehnen und ablassen, bis die Stange auf Brusthöhe ist.', 'Wieder hochdrücken bis die Arme gestreckt sind.'] },
  { id: 'skill_false_grip_hang', en: 'False Grip Hang', de: 'Hängen im False Grip', load: 'time', level: 'intermediate', primary: 'forearms', secondary: ['biceps'], requires: ['pullupbar'],
    steps: ['Die Stange liegt im Handgelenk, nicht in den Fingern.', 'Handgelenke über die Stange geklappt.', 'So hängen, Griff nicht verlieren.'] },
  { id: 'skill_negative_muscleup', en: 'Negative Muscle-up', de: 'Negativer Muscle-up', load: 'bodyweight', level: 'expert', primary: 'lats', secondary: ['triceps', 'chest'], requires: ['pullupbar'],
    steps: ['Mit Sprung oben auf die Stange in den Stütz.', 'Langsam (3–5 s) über den Übergang in die Klimmzug-Position ablassen.', 'Dann kontrolliert in den Hang.'] },
  { id: 'skill_muscleup', en: 'Muscle-up', de: 'Muscle-up', load: 'bodyweight', level: 'expert', primary: 'lats', secondary: ['triceps', 'chest', 'biceps'], requires: ['pullupbar'],
    steps: ['Leichter Schwung, dann explosiv zur Hüfte ziehen.', 'Oben die Handgelenke schnell über die Stange drehen.', 'Brust nach vorne über die Stange bringen.', 'In den Stütz hochdrücken.'] },
  { id: 'skill_deep_squat_hold', en: 'Deep Squat Hold', de: 'Tiefe Hocke halten', load: 'time', level: 'beginner', primary: 'quadriceps', secondary: ['glutes', 'calves'],
    steps: ['Füsse etwa schulterbreit, Zehen leicht nach aussen.', 'So tief wie möglich in die Hocke, Fersen am Boden.', 'Rücken lang, Knie über den Zehen.'] },
  { id: 'skill_box_pistol', en: 'Box Pistol Squat', de: 'Pistol auf eine Box', load: 'bodyweight', level: 'intermediate', primary: 'quadriceps', secondary: ['glutes'],
    steps: ['Vor eine Bank oder Box stellen (zu Beginn Kniehöhe).', 'Ein Bein nach vorne strecken.', 'Auf einem Bein langsam absetzen, dann wieder aufstehen.', 'Box mit der Zeit tiefer wählen.'] },
  { id: 'skill_assisted_pistol', en: 'Assisted Pistol Squat', de: 'Pistol mit Halt', load: 'bodyweight', level: 'intermediate', primary: 'quadriceps', secondary: ['glutes'],
    steps: ['An einem Türrahmen oder Band festhalten.', 'Auf einem Bein ganz tief gehen, anderes Bein gestreckt vorne.', 'So wenig wie möglich mit den Armen ziehen.'] },
  { id: 'skill_pistol_negative', en: 'Pistol Squat Negative', de: 'Pistol negativ (langsam ablassen)', load: 'bodyweight', level: 'intermediate', primary: 'quadriceps', secondary: ['glutes'],
    steps: ['Auf einem Bein stehen.', 'In 4–5 Sekunden ganz nach unten.', 'Mit beiden Beinen wieder aufstehen.'] },
  { id: 'skill_support_hold', en: 'Support Hold', de: 'Stütz halten', load: 'time', level: 'beginner', primary: 'triceps', secondary: ['shoulders'],
    steps: ['Zwischen zwei stabilen Stühlen, Barren oder Parallettes.', 'Arme gestreckt, Schultern weg von den Ohren drücken.', 'Füsse vom Boden heben und halten.'] },
  { id: 'skill_compression', en: 'Seated Pike Compression', de: 'Beinheben im Sitzen (Kompression)', load: 'bodyweight', level: 'beginner', primary: 'abdominals', secondary: ['quadriceps'],
    steps: ['Mit gestreckten Beinen sitzen, Hände neben den Knien.', 'Beide Fersen ein paar Zentimeter anheben.', 'Kurz halten, langsam absetzen.'] },
  { id: 'skill_tuck_lsit', en: 'Tuck L-Sit', de: 'L-Sit gehockt', load: 'time', level: 'beginner', primary: 'abdominals', secondary: ['triceps'],
    steps: ['Im Stütz die Knie zur Brust ziehen.', 'Arme gestreckt, Schultern runter.', 'Halten, ohne dass die Füsse den Boden berühren.'] },
  { id: 'skill_one_leg_lsit', en: 'One-Leg L-Sit', de: 'L-Sit mit einem Bein', load: 'time', level: 'intermediate', primary: 'abdominals', secondary: ['quadriceps', 'triceps'],
    steps: ['Aus dem gehockten L-Sit ein Bein nach vorne strecken.', 'Halten, dann Seite wechseln.'] },
  { id: 'skill_lsit', en: 'L-Sit', de: 'L-Sit', load: 'time', level: 'expert', primary: 'abdominals', secondary: ['quadriceps', 'triceps'],
    steps: ['Im Stütz beide Beine gestreckt nach vorne heben.', 'Beine waagrecht, Zehen gestreckt.', 'Schultern runter, Arme gestreckt.'] },
  { id: 'skill_crow_lean', en: 'Crow Lean', de: 'Krähe vorbereiten (Gewicht nach vorne)', load: 'time', level: 'beginner', primary: 'shoulders', secondary: ['forearms', 'abdominals'],
    steps: ['In der Hocke Hände schulterbreit auf den Boden, Finger gespreizt.', 'Knie an die Oberarme legen.', 'Gewicht nach vorne auf die Hände verlagern, Zehen bleiben am Boden.'] },
  { id: 'skill_crow', en: 'Crow Pose', de: 'Krähe', load: 'time', level: 'intermediate', primary: 'shoulders', secondary: ['forearms', 'abdominals'],
    steps: ['Wie bei der Vorbereitung, Knie an den Oberarmen.', 'Weiter nach vorne lehnen, bis die Füsse abheben.', 'Blick nach vorne, nicht nach unten.', 'Ein Kissen vor den Kopf legen.'] },
  { id: 'skill_tuck_fl', en: 'Tuck Front Lever', de: 'Front Lever gehockt', load: 'time', level: 'intermediate', primary: 'lats', secondary: ['abdominals'], requires: ['pullupbar'],
    steps: ['An der Stange hängen, Knie zur Brust.', 'Mit gestreckten Armen den Körper nach hinten kippen, bis der Rücken waagrecht ist.', 'Schulterblätter nach unten ziehen und halten.'] },
  { id: 'skill_fl_raise', en: 'Tuck Front Lever Raise', de: 'Front-Lever-Heben gehockt', load: 'bodyweight', level: 'intermediate', primary: 'lats', secondary: ['abdominals'], requires: ['pullupbar'],
    steps: ['Aus dem Hang gehockt mit gestreckten Armen in den Front Lever heben.', 'Kurz halten, langsam wieder ablassen.'] },
  { id: 'skill_adv_tuck_fl', en: 'Advanced Tuck Front Lever', de: 'Front Lever fortgeschritten gehockt', load: 'time', level: 'expert', primary: 'lats', secondary: ['abdominals'], requires: ['pullupbar'],
    steps: ['Wie gehockt, aber der Rücken ist flach und die Hüfte geöffnet (Oberschenkel senkrecht).', 'Halten, Arme gestreckt.'] },
  { id: 'skill_straddle_fl', en: 'Straddle Front Lever', de: 'Front Lever gegrätscht', load: 'time', level: 'expert', primary: 'lats', secondary: ['abdominals'], requires: ['pullupbar'],
    steps: ['Beine gestreckt und weit gegrätscht.', 'Körper waagrecht halten, Hüfte nicht abknicken.'] },
  { id: 'skill_front_lever', en: 'Front Lever', de: 'Front Lever', load: 'time', level: 'expert', primary: 'lats', secondary: ['abdominals'], requires: ['pullupbar'],
    steps: ['Beine geschlossen und gestreckt.', 'Der ganze Körper waagrecht unter der Stange.'] },
  { id: 'skill_elevated_oap', en: 'Elevated One-Arm Push-up', de: 'Einarmiger Liegestütz erhöht', load: 'bodyweight', level: 'intermediate', primary: 'chest', secondary: ['triceps', 'abdominals'],
    steps: ['Eine Hand auf eine Bank oder Tischkante.', 'Füsse weit auseinander, freie Hand auf den Rücken.', 'Brust zur Kante senken, Hüfte nicht verdrehen.', 'Mit der Zeit tiefer werden.'] },
  { id: 'skill_oap_negative', en: 'One-Arm Push-up Negative', de: 'Einarmiger Liegestütz negativ', load: 'bodyweight', level: 'expert', primary: 'chest', secondary: ['triceps', 'abdominals'],
    steps: ['Einarmige Liegestütz-Position am Boden.', 'In 4–5 Sekunden ganz nach unten.', 'Mit beiden Händen wieder hochdrücken.'] },
  { id: 'skill_planche_lean', en: 'Planche Lean', de: 'Planche Lean', load: 'time', level: 'intermediate', primary: 'shoulders', secondary: ['chest', 'abdominals'],
    steps: ['Liegestützposition, Finger zeigen zur Seite oder nach hinten.', 'Schultern weit vor die Hände schieben.', 'Arme gestreckt, Rücken leicht rund, halten.'] },
  { id: 'skill_pseudo_ppu', en: 'Pseudo Planche Push-up', de: 'Pseudo-Planche-Liegestütz', load: 'bodyweight', level: 'intermediate', primary: 'shoulders', secondary: ['chest', 'triceps'],
    steps: ['Hände auf Hüfthöhe, Schultern weit vor den Händen.', 'Liegestütz ausführen, ohne die Schultern zurückzunehmen.'] },
  { id: 'skill_tuck_planche', en: 'Tuck Planche', de: 'Planche gehockt', load: 'time', level: 'expert', primary: 'shoulders', secondary: ['chest', 'abdominals'],
    steps: ['Hände auf dem Boden oder Parallettes, Arme gestreckt.', 'Knie zur Brust, Füsse heben ab.', 'Schultern vor die Hände, Rücken rund, halten.'] },
  { id: 'skill_elevated_pike', en: 'Elevated Pike Push-up', de: 'Pike Push-up mit erhöhten Füssen', load: 'bodyweight', level: 'intermediate', primary: 'shoulders', secondary: ['triceps'],
    steps: ['Füsse auf einer Bank oder einem Stuhl, Hüfte hoch.', 'Kopf in einem Dreieck vor den Händen zum Boden senken.', 'Wieder hochdrücken.'] },
  { id: 'skill_hspu_negative', en: 'Wall Handstand Push-up Negative', de: 'Handstand-Liegestütz negativ (Wand)', load: 'bodyweight', level: 'expert', primary: 'shoulders', secondary: ['triceps'],
    steps: ['Handstand an der Wand.', 'In 4–5 Sekunden langsam bis der Kopf den Boden (Kissen) berührt.', 'Herauskommen und neu starten.'] },
]

export interface Drill {
  ex: string
  sets: number
  reps?: number
  seconds?: number
  /** reps/seconds per side */
  side?: boolean
}

export interface SkillTest {
  ex: string
  reps?: number
  seconds?: number
  side?: boolean
}

export interface SkillStage {
  name: string
  focus: string
  drills: Drill[]
  test: SkillTest
}

export interface Skill {
  id: string
  name: string
  tagline: string
  level: 'Einsteiger' | 'Fortgeschritten' | 'Profi'
  /** practice days per week */
  perWeek: number
  minutes: number
  equipment: string
  /** another skill that should be done first */
  after?: { skill: string; stage: number; text: string }
  /** emoji-free icon key */
  icon: 'handstand' | 'pullup' | 'muscleup' | 'pistol' | 'lsit' | 'crow' | 'lever' | 'pushup' | 'planche' | 'hspu'
  stages: SkillStage[]
}

const d = (ex: string, sets: number, dose: { r?: number; s?: number; side?: boolean } = {}): Drill => ({ ex, sets, reps: dose.r, seconds: dose.s, side: dose.side })
const WRIST = d('skill_wrist_prep', 1, { s: 60 })

export const SKILLS: Skill[] = [
  {
    id: 'handstand', name: 'Handstand', tagline: 'Vom Wand-Handstand zu 30 Sekunden frei', level: 'Fortgeschritten', perWeek: 5, minutes: 15, equipment: 'Eine freie Wand', icon: 'handstand',
    stages: [
      { name: 'Grundlagen', focus: 'Schulterkraft und Körperspannung aufbauen.', drills: [WRIST, d('custom_hollow_hold', 3, { s: 20 }), d('custom_pike_pushup', 3, { r: 8 }), d('skill_wall_walk', 3, { r: 2 })], test: { ex: 'skill_ctw_handstand', seconds: 20 } },
      { name: 'Wand-Handstand', focus: 'Lange und gerade an der Wand stehen.', drills: [WRIST, d('skill_ctw_handstand', 4, { s: 30 }), d('skill_shoulder_taps_wall', 3, { r: 6, side: true }), d('custom_hollow_hold', 3, { s: 30 })], test: { ex: 'skill_ctw_handstand', seconds: 60 } },
      { name: 'Balance an der Wand', focus: 'Mit den Fingern balancieren lernen, Aufschwung üben.', drills: [WRIST, d('skill_ctw_handstand', 2, { s: 45 }), d('skill_heel_pulls', 5, { s: 10 }), d('skill_kick_up', 5, { r: 3 })], test: { ex: 'skill_heel_pulls', seconds: 15 } },
      { name: 'Erste freie Sekunden', focus: 'Viele kurze Versuche ohne Wand.', drills: [WRIST, d('skill_kick_up', 6, { r: 3 }), d('skill_freestanding_hs', 8, { s: 5 }), d('skill_ctw_handstand', 1, { s: 60 })], test: { ex: 'skill_freestanding_hs', seconds: 10 } },
      { name: 'Freier Handstand', focus: 'Die Balance verlängern.', drills: [WRIST, d('skill_freestanding_hs', 10, { s: 12 }), d('skill_ctw_handstand', 2, { s: 60 })], test: { ex: 'skill_freestanding_hs', seconds: 30 } },
    ],
  },
  {
    id: 'pullup', name: 'Klimmzug', tagline: 'Vom ersten Klimmzug bis zu 10 sauberen', level: 'Einsteiger', perWeek: 3, minutes: 20, equipment: 'Klimmzugstange', icon: 'pullup',
    stages: [
      { name: 'Hängen und Rudern', focus: 'Griffkraft und Rücken vorbereiten.', drills: [d('skill_dead_hang', 3, { s: 20 }), d('Scapular_Pull-Up', 3, { r: 8 }), d('Inverted_Row', 3, { r: 8 })], test: { ex: 'skill_dead_hang', seconds: 30 } },
      { name: 'Negative Klimmzüge', focus: 'Langsam ablassen baut die Kraft für den ersten Klimmzug.', drills: [d('custom_negative_pullup', 4, { r: 3 }), d('skill_flexed_hang', 3, { s: 10 }), d('Inverted_Row', 3, { r: 10 })], test: { ex: 'skill_flexed_hang', seconds: 20 } },
      { name: 'Mit Unterstützung', focus: 'Die ganze Bewegung mit Band, dazu Negative.', drills: [d('Band_Assisted_Pull-Up', 4, { r: 6 }), d('custom_negative_pullup', 3, { r: 3 }), d('Scapular_Pull-Up', 2, { r: 10 })], test: { ex: 'Pullups', reps: 1 } },
      { name: 'Erste Wiederholungen', focus: 'Viele kurze Sätze, nie bis zum Versagen.', drills: [d('Pullups', 5, { r: 2 }), d('custom_negative_pullup', 3, { r: 3 }), d('Band_Assisted_Pull-Up', 2, { r: 6 })], test: { ex: 'Pullups', reps: 5 } },
      { name: 'Zehn saubere', focus: 'Volumen aufbauen.', drills: [d('Pullups', 5, { r: 4 }), d('Inverted_Row', 3, { r: 12 })], test: { ex: 'Pullups', reps: 10 } },
    ],
  },
  {
    id: 'muscleup', name: 'Muscle-up', tagline: 'Über die Stange: Kraft, Schnelligkeit, Übergang', level: 'Profi', perWeek: 3, minutes: 25, equipment: 'Klimmzugstange', icon: 'muscleup',
    after: { skill: 'pullup', stage: 5, text: 'Am besten erst 10 Klimmzüge schaffen (Skill Klimmzug).' },
    stages: [
      { name: 'Basis', focus: 'Genug Zug- und Druckkraft.', drills: [d('Pullups', 4, { r: 6 }), d('Dips_-_Triceps_Version', 4, { r: 8 }), d('custom_hollow_hold', 3, { s: 20 })], test: { ex: 'Pullups', reps: 10 } },
      { name: 'Explosiv ziehen', focus: 'Hoch und schnell ziehen, bis die Brust die Stange berührt.', drills: [d('skill_explosive_pullup', 5, { r: 3 }), d('skill_straight_bar_dip', 3, { r: 6 }), d('skill_false_grip_hang', 3, { s: 15 })], test: { ex: 'skill_explosive_pullup', reps: 5 } },
      { name: 'Übergang', focus: 'Den Übergang über die Stange langsam lernen.', drills: [d('skill_negative_muscleup', 4, { r: 2 }), d('skill_false_grip_hang', 3, { s: 20 }), d('skill_explosive_pullup', 4, { r: 3 }), d('skill_straight_bar_dip', 3, { r: 8 })], test: { ex: 'skill_negative_muscleup', reps: 3 } },
      { name: 'Erster Muscle-up', focus: 'Frische Versuche, gute Technik vor Menge.', drills: [d('skill_muscleup', 6, { r: 1 }), d('skill_negative_muscleup', 3, { r: 2 }), d('skill_explosive_pullup', 3, { r: 3 })], test: { ex: 'skill_muscleup', reps: 1 } },
      { name: 'Saubere Muscle-ups', focus: 'Mehrere am Stück.', drills: [d('skill_muscleup', 5, { r: 2 }), d('skill_straight_bar_dip', 3, { r: 10 })], test: { ex: 'skill_muscleup', reps: 3 } },
    ],
  },
  {
    id: 'pistol', name: 'Pistol Squat', tagline: 'Kniebeuge auf einem Bein', level: 'Fortgeschritten', perWeek: 3, minutes: 20, equipment: 'Bank oder Box, Türrahmen', icon: 'pistol',
    stages: [
      { name: 'Kraft und Beweglichkeit', focus: 'Tiefe Hocke und Beinkraft.', drills: [d('Bodyweight_Squat', 3, { r: 20 }), d('skill_deep_squat_hold', 3, { s: 30 }), d('custom_bulgarian_split_squat', 3, { r: 8, side: true })], test: { ex: 'Bodyweight_Squat', reps: 30 } },
      { name: 'Pistol auf Box', focus: 'Auf einem Bein absetzen und aufstehen.', drills: [d('skill_box_pistol', 4, { r: 6, side: true }), d('custom_bulgarian_split_squat', 3, { r: 10, side: true }), d('skill_deep_squat_hold', 2, { s: 45 })], test: { ex: 'skill_box_pistol', reps: 8, side: true } },
      { name: 'Mit Halt', focus: 'Volle Tiefe, die Arme helfen nur noch wenig.', drills: [d('skill_assisted_pistol', 4, { r: 5, side: true }), d('skill_box_pistol', 3, { r: 6, side: true })], test: { ex: 'skill_assisted_pistol', reps: 6, side: true } },
      { name: 'Negativ', focus: 'Langsam und frei ganz nach unten.', drills: [d('skill_pistol_negative', 4, { r: 3, side: true }), d('skill_assisted_pistol', 3, { r: 5, side: true })], test: { ex: 'skill_pistol_negative', reps: 5, side: true } },
      { name: 'Pistol Squat', focus: 'Frei runter und wieder hoch.', drills: [d('custom_pistol_squat', 5, { r: 2, side: true }), d('skill_pistol_negative', 2, { r: 3, side: true })], test: { ex: 'custom_pistol_squat', reps: 3, side: true } },
    ],
  },
  {
    id: 'lsit', name: 'L-Sit', tagline: 'Beine waagrecht im Stütz halten', level: 'Fortgeschritten', perWeek: 4, minutes: 12, equipment: 'Zwei stabile Stühle oder Parallettes', icon: 'lsit',
    stages: [
      { name: 'Stütz', focus: 'Schultern und Trizeps stark machen.', drills: [d('skill_support_hold', 4, { s: 20 }), d('skill_compression', 3, { r: 10 })], test: { ex: 'skill_support_hold', seconds: 30 } },
      { name: 'Gehockt', focus: 'Knie hoch, Füsse frei.', drills: [d('skill_tuck_lsit', 5, { s: 10 }), d('skill_compression', 3, { r: 12 }), d('skill_support_hold', 2, { s: 30 })], test: { ex: 'skill_tuck_lsit', seconds: 15 } },
      { name: 'Ein Bein gestreckt', focus: 'Abwechselnd ein Bein strecken.', drills: [d('skill_one_leg_lsit', 4, { s: 8, side: true }), d('skill_tuck_lsit', 3, { s: 15 }), d('skill_compression', 3, { r: 15 })], test: { ex: 'skill_one_leg_lsit', seconds: 10, side: true } },
      { name: 'L-Sit', focus: 'Beide Beine gestreckt.', drills: [d('skill_lsit', 6, { s: 5 }), d('skill_one_leg_lsit', 3, { s: 10, side: true }), d('skill_compression', 3, { r: 15 })], test: { ex: 'skill_lsit', seconds: 10 } },
      { name: 'Langer L-Sit', focus: 'Die Haltezeit verdoppeln.', drills: [d('skill_lsit', 5, { s: 10 }), d('skill_compression', 3, { r: 20 })], test: { ex: 'skill_lsit', seconds: 20 } },
    ],
  },
  {
    id: 'crow', name: 'Krähe', tagline: 'Die erste Balance auf den Händen', level: 'Einsteiger', perWeek: 5, minutes: 10, equipment: 'Keine, ein Kissen', icon: 'crow',
    stages: [
      { name: 'Vorbereitung', focus: 'Gewicht nach vorne bringen, Zehen bleiben am Boden.', drills: [WRIST, d('skill_crow_lean', 4, { s: 15 }), d('custom_hollow_hold', 3, { s: 20 })], test: { ex: 'skill_crow_lean', seconds: 30 } },
      { name: 'Erste Sekunden', focus: 'Viele kurze Versuche.', drills: [WRIST, d('skill_crow', 6, { s: 5 }), d('skill_crow_lean', 2, { s: 20 })], test: { ex: 'skill_crow', seconds: 10 } },
      { name: 'Krähe halten', focus: 'Ruhig und lang halten.', drills: [WRIST, d('skill_crow', 5, { s: 15 })], test: { ex: 'skill_crow', seconds: 30 } },
    ],
  },
  {
    id: 'frontlever', name: 'Front Lever', tagline: 'Waagrecht unter der Stange', level: 'Profi', perWeek: 3, minutes: 20, equipment: 'Klimmzugstange', icon: 'lever',
    after: { skill: 'pullup', stage: 4, text: 'Am besten erst 5 bis 8 Klimmzüge schaffen.' },
    stages: [
      { name: 'Basis', focus: 'Zugkraft und Körperspannung.', drills: [d('Pullups', 4, { r: 6 }), d('custom_hollow_hold', 3, { s: 30 }), d('Scapular_Pull-Up', 3, { r: 10 })], test: { ex: 'Pullups', reps: 8 } },
      { name: 'Gehockt', focus: 'Rücken waagrecht, Knie an der Brust.', drills: [d('skill_tuck_fl', 6, { s: 8 }), d('skill_fl_raise', 3, { r: 5 }), d('custom_hollow_hold', 2, { s: 30 })], test: { ex: 'skill_tuck_fl', seconds: 15 } },
      { name: 'Fortgeschritten gehockt', focus: 'Hüfte öffnen, Rücken flach.', drills: [d('skill_adv_tuck_fl', 6, { s: 6 }), d('skill_tuck_fl', 2, { s: 12 }), d('skill_fl_raise', 3, { r: 5 })], test: { ex: 'skill_adv_tuck_fl', seconds: 10 } },
      { name: 'Gegrätscht', focus: 'Längerer Hebel mit gestreckten Beinen.', drills: [d('skill_straddle_fl', 6, { s: 4 }), d('skill_adv_tuck_fl', 3, { s: 10 })], test: { ex: 'skill_straddle_fl', seconds: 8 } },
      { name: 'Front Lever', focus: 'Beine geschlossen.', drills: [d('skill_front_lever', 6, { s: 3 }), d('skill_straddle_fl', 3, { s: 6 })], test: { ex: 'skill_front_lever', seconds: 5 } },
    ],
  },
  {
    id: 'oap', name: 'Einarmiger Liegestütz', tagline: 'Liegestütz mit nur einer Hand', level: 'Fortgeschritten', perWeek: 3, minutes: 20, equipment: 'Bank oder Tisch', icon: 'pushup',
    stages: [
      { name: 'Basis', focus: 'Viele saubere Liegestütze.', drills: [d('Pushups', 4, { r: 15 }), d('custom_hollow_hold', 3, { s: 30 })], test: { ex: 'Pushups', reps: 30 } },
      { name: 'Archer', focus: 'Eine Seite trägt mehr Gewicht.', drills: [d('custom_archer_pushup', 4, { r: 5, side: true }), d('Push-Ups_-_Close_Triceps_Position', 3, { r: 10 })], test: { ex: 'custom_archer_pushup', reps: 6, side: true } },
      { name: 'Erhöht', focus: 'Einarmig mit Händen auf einer Kante.', drills: [d('skill_elevated_oap', 4, { r: 5, side: true }), d('custom_archer_pushup', 3, { r: 6, side: true })], test: { ex: 'skill_elevated_oap', reps: 8, side: true } },
      { name: 'Negativ', focus: 'Am Boden langsam ablassen.', drills: [d('skill_oap_negative', 4, { r: 3, side: true }), d('skill_elevated_oap', 3, { r: 6, side: true })], test: { ex: 'skill_oap_negative', reps: 5, side: true } },
      { name: 'Einarmiger Liegestütz', focus: 'Ganz runter und wieder hoch.', drills: [d('Single-Arm_Push-Up', 5, { r: 1, side: true }), d('skill_oap_negative', 3, { r: 3, side: true })], test: { ex: 'Single-Arm_Push-Up', reps: 3, side: true } },
    ],
  },
  {
    id: 'planche', name: 'Planche gehockt', tagline: 'Den Körper nur auf den Händen tragen', level: 'Profi', perWeek: 3, minutes: 20, equipment: 'Keine, Parallettes helfen', icon: 'planche',
    after: { skill: 'crow', stage: 3, text: 'Am besten erst die Krähe 30 Sekunden halten.' },
    stages: [
      { name: 'Lehnen', focus: 'Schultern vor die Hände bringen.', drills: [WRIST, d('skill_planche_lean', 4, { s: 15 }), d('skill_pseudo_ppu', 3, { r: 8 }), d('custom_hollow_hold', 3, { s: 20 })], test: { ex: 'skill_planche_lean', seconds: 30 } },
      { name: 'Krähe mit gestreckten Armen', focus: 'Balance und Schulterkraft.', drills: [WRIST, d('skill_crow', 5, { s: 15 }), d('skill_planche_lean', 3, { s: 20 }), d('skill_pseudo_ppu', 3, { r: 10 })], test: { ex: 'skill_crow', seconds: 30 } },
      { name: 'Erste Sekunden', focus: 'Füsse heben ab, Arme bleiben gestreckt.', drills: [WRIST, d('skill_tuck_planche', 8, { s: 3 }), d('skill_planche_lean', 3, { s: 20 })], test: { ex: 'skill_tuck_planche', seconds: 5 } },
      { name: 'Planche gehockt', focus: 'Halten verlängern.', drills: [WRIST, d('skill_tuck_planche', 6, { s: 6 }), d('skill_pseudo_ppu', 3, { r: 12 })], test: { ex: 'skill_tuck_planche', seconds: 10 } },
    ],
  },
  {
    id: 'hspu', name: 'Handstand-Liegestütz', tagline: 'Liegestütz kopfüber an der Wand', level: 'Profi', perWeek: 3, minutes: 20, equipment: 'Eine freie Wand, Kissen', icon: 'hspu',
    after: { skill: 'handstand', stage: 2, text: 'Am besten erst 60 Sekunden Handstand an der Wand halten.' },
    stages: [
      { name: 'Pike Push-ups', focus: 'Schulterdrücken mit dem eigenen Gewicht.', drills: [d('custom_pike_pushup', 4, { r: 10 }), d('skill_ctw_handstand', 3, { s: 30 })], test: { ex: 'custom_pike_pushup', reps: 15 } },
      { name: 'Füsse erhöht', focus: 'Mehr Gewicht auf die Schultern.', drills: [d('skill_elevated_pike', 4, { r: 8 }), d('skill_ctw_handstand', 2, { s: 45 })], test: { ex: 'skill_elevated_pike', reps: 10 } },
      { name: 'Negative an der Wand', focus: 'Langsam im Handstand ablassen.', drills: [d('skill_hspu_negative', 5, { r: 3 }), d('skill_elevated_pike', 3, { r: 8 })], test: { ex: 'skill_hspu_negative', reps: 5 } },
      { name: 'Erste Wiederholung', focus: 'Ganz runter und wieder hoch.', drills: [d('Handstand_Push-Ups', 6, { r: 1 }), d('skill_hspu_negative', 3, { r: 3 })], test: { ex: 'Handstand_Push-Ups', reps: 1 } },
      { name: 'Mehrere am Stück', focus: 'Volumen aufbauen.', drills: [d('Handstand_Push-Ups', 4, { r: 3 }), d('skill_elevated_pike', 3, { r: 10 })], test: { ex: 'Handstand_Push-Ups', reps: 5 } },
    ],
  },
]
