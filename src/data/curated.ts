import type { Equipment, Limitation, LoadType, Pattern, RawExercise } from '@/lib/types'
import { SKILL_EXERCISES } from './skills'

/**
 * Curated overlay for the free-exercise-db data: German names, movement patterns,
 * required equipment, progression ladders and German coaching cues.
 * Only exercises listed here are used by the plan generator.
 */
export interface Curated {
  de: string
  pattern: Pattern
  requires?: Equipment[]
  load?: LoadType
  avoid?: Limitation[]
  easier?: string
  harder?: string
  core?: boolean
  camera?: 'pushup' | 'squat' | 'situp' | 'jack'
  steps?: string[]
  mistakes?: string[]
}

export const CURATED: Record<string, Curated> = {
  // ---------------- Horizontal push ----------------
  custom_wall_pushup: {
    de: 'Wand-Liegestütz', pattern: 'push_h', load: 'bodyweight', harder: 'Incline_Push-Up', camera: 'pushup',
    steps: ['Stell dich eine Armlänge vor eine Wand, Hände schulterbreit auf Brusthöhe.', 'Körper bleibt eine gerade Linie von Kopf bis Ferse.', 'Beuge die Arme, bis die Brust fast die Wand berührt.', 'Drück dich kontrolliert zurück.'],
    mistakes: ['Hüfte knickt nach hinten weg', 'Ellbogen zeigen ganz nach aussen'],
  },
  'Incline_Push-Up': {
    de: 'Schräg-Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'custom_wall_pushup', harder: 'custom_knee_pushup', camera: 'pushup', avoid: ['wrist'],
    steps: ['Hände schulterbreit auf eine Bank, Stuhlkante oder Tisch.', 'Füsse nach hinten, Körper gerade, Bauch angespannt.', 'Senke die Brust zur Kante, Ellbogen ca. 45° vom Körper.', 'Drück dich hoch, bis die Arme gestreckt sind.'],
    mistakes: ['Durchhängende Hüfte', 'Nur halbe Bewegung'],
  },
  custom_knee_pushup: {
    de: 'Knie-Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'Incline_Push-Up', harder: 'Pushups', camera: 'pushup', avoid: ['wrist'],
    steps: ['Knie auf den Boden, Hände etwas breiter als die Schultern.', 'Linie von Kopf über Hüfte bis Knie, nicht im Hohlkreuz.', 'Brust bis knapp über den Boden absenken.', 'Kraftvoll hochdrücken, oben Arme strecken.'],
    mistakes: ['Po streckt nach oben', 'Kopf hängt nach unten'],
  },
  Pushups: {
    de: 'Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'custom_knee_pushup', harder: 'Push-Ups_With_Feet_Elevated', camera: 'pushup', core: true, avoid: ['wrist'],
    steps: ['Hände etwas breiter als schulterbreit, Finger nach vorne.', 'Spann Bauch und Po an: Körper ist ein Brett von Kopf bis Ferse.', 'Senke dich ab, bis die Brust ca. eine Faust über dem Boden ist. Ellbogen zeigen schräg nach hinten (ca. 45°).', 'Drück den Boden weg, bis die Arme ganz gestreckt sind.'],
    mistakes: ['Hüfte hängt durch (Hohlkreuz)', 'Po zu hoch', 'Ellbogen 90° nach aussen, belastet die Schultern', 'Kopf nach unten oder vorne strecken'],
  },
  'Push-Ups_With_Feet_Elevated': {
    de: 'Erhöhte Liegestütz (Decline)', pattern: 'push_h', load: 'bodyweight', easier: 'Pushups', harder: 'Push-Ups_-_Close_Triceps_Position', camera: 'pushup', avoid: ['wrist', 'shoulder'],
    steps: ['Füsse auf Bank oder Stuhl, Hände am Boden.', 'Körper gerade, Bauch fest.', 'Brust kontrolliert Richtung Boden.', 'Hochdrücken bis zur Streckung.'],
    mistakes: ['Hüfte knickt ein', 'Zu schnell runterfallen'],
  },
  'Push-Ups_-_Close_Triceps_Position': {
    de: 'Enge Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'Push-Ups_With_Feet_Elevated', harder: 'custom_archer_pushup', camera: 'pushup', avoid: ['wrist'],
    steps: ['Hände unter den Schultern oder enger.', 'Ellbogen bleiben nah am Körper.', 'Bis knapp über den Boden absenken.', 'Hochdrücken, Trizeps arbeitet stark.'],
  },
  custom_archer_pushup: {
    de: 'Archer-Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'Push-Ups_-_Close_Triceps_Position', harder: 'Single-Arm_Push-Up', avoid: ['wrist', 'shoulder'],
    steps: ['Hände sehr breit aufstellen.', 'Verlagere das Gewicht auf einen Arm, der andere bleibt fast gestreckt.', 'Absenken über dem arbeitenden Arm.', 'Hochdrücken, Seite wechseln.'],
  },
  'Single-Arm_Push-Up': { de: 'Einarmige Liegestütz', pattern: 'push_h', load: 'bodyweight', easier: 'custom_archer_pushup', avoid: ['wrist', 'shoulder'] },
  Dumbbell_Bench_Press: {
    de: 'Kurzhantel-Bankdrücken', pattern: 'push_h', requires: ['dumbbell', 'bench'], core: true,
    steps: ['Leg dich auf die Bank, Füsse fest am Boden, Schulterblätter zusammen.', 'Hanteln über der Brust, Handflächen nach vorne.', 'Langsam bis auf Brusthöhe absenken, Ellbogen ca. 45°.', 'Kraftvoll nach oben drücken.'],
    mistakes: ['Po hebt von der Bank ab', 'Hanteln knallen oben zusammen'],
  },
  Dumbbell_Floor_Press: { de: 'Kurzhantel-Bodendrücken', pattern: 'push_h', requires: ['dumbbell'], core: true,
    steps: ['Auf den Rücken legen, Knie angewinkelt.', 'Hanteln über der Brust.', 'Absenken, bis die Oberarme den Boden berühren.', 'Hochdrücken.'] },
  'Barbell_Bench_Press_-_Medium_Grip': {
    de: 'Bankdrücken (Langhantel)', pattern: 'push_h', requires: ['barbell', 'bench'], core: true, avoid: ['shoulder'],
    steps: ['Augen unter der Stange, Griff etwas breiter als schulterbreit.', 'Schulterblätter zurück und runter, leichtes Hohlkreuz, Füsse fest.', 'Stange kontrolliert zur unteren Brust führen.', 'Explosiv hochdrücken, Stange leicht Richtung Gesicht.'],
    mistakes: ['Stange springt von der Brust', 'Ellbogen 90° nach aussen', 'Ohne Spotter bei schweren Sätzen'],
  },
  Machine_Bench_Press: { de: 'Brustpresse (Maschine)', pattern: 'push_h', requires: ['machine'] },
  'Dips_-_Chest_Version': { de: 'Dips (Brust)', pattern: 'push_h', requires: ['pullupbar'], load: 'bodyweight', avoid: ['shoulder'] },
  Dumbbell_Flyes: { de: 'Kurzhantel-Fliegende', pattern: 'chest_iso', requires: ['dumbbell', 'bench'], avoid: ['shoulder'] },
  'Cross_Over_-_With_Bands': { de: 'Band-Crossover', pattern: 'chest_iso', requires: ['bands'] },
  Butterfly: { de: 'Butterfly (Maschine)', pattern: 'chest_iso', requires: ['machine'] },

  // ---------------- Vertical push ----------------
  custom_pike_pushup: {
    de: 'Pike-Liegestütz', pattern: 'push_v', load: 'bodyweight', harder: 'Handstand_Push-Ups', avoid: ['shoulder', 'wrist'],
    steps: ['Starte im Liegestütz und schieb den Po hoch (umgedrehtes V).', 'Kopf zwischen den Armen.', 'Beuge die Arme, Kopf Richtung Boden vor den Händen.', 'Zurück hochdrücken.'],
  },
  'Handstand_Push-Ups': { de: 'Handstand-Liegestütz (an der Wand)', pattern: 'push_v', load: 'bodyweight', easier: 'custom_pike_pushup', avoid: ['shoulder', 'wrist'] },
  Dumbbell_Shoulder_Press: {
    de: 'Kurzhantel-Schulterdrücken', pattern: 'push_v', requires: ['dumbbell'], core: true, avoid: ['shoulder'],
    steps: ['Sitzend oder stehend, Hanteln auf Schulterhöhe, Handflächen nach vorne.', 'Bauch anspannen, kein Hohlkreuz.', 'Hanteln über den Kopf drücken, bis die Arme fast gestreckt sind.', 'Kontrolliert zurück auf Schulterhöhe.'],
    mistakes: ['Starkes Hohlkreuz', 'Schwung aus den Beinen'],
  },
  Arnold_Dumbbell_Press: { de: 'Arnold Press', pattern: 'push_v', requires: ['dumbbell'], avoid: ['shoulder'] },
  Standing_Military_Press: {
    de: 'Schulterdrücken stehend (Langhantel)', pattern: 'push_v', requires: ['barbell'], core: true, avoid: ['shoulder', 'back'],
    steps: ['Stange auf Schulterhöhe, Griff knapp schulterbreit.', 'Po und Bauch fest, Rippen unten.', 'Stange gerade nach oben drücken, Kopf kurz zurück.', 'Oben Kopf "durch das Fenster" nach vorne.'],
  },
  'Shoulder_Press_-_With_Bands': { de: 'Schulterdrücken mit Band', pattern: 'push_v', requires: ['bands'], avoid: ['shoulder'] },
  'Two-Arm_Kettlebell_Military_Press': { de: 'Kettlebell-Schulterdrücken', pattern: 'push_v', requires: ['kettlebell'], avoid: ['shoulder'] },
  Machine_Shoulder_Military_Press: { de: 'Schulterpresse (Maschine)', pattern: 'push_v', requires: ['machine'], avoid: ['shoulder'] },

  // ---------------- Vertical pull ----------------
  'Scapular_Pull-Up': { de: 'Schulterblatt-Klimmzug', pattern: 'pull_v', requires: ['pullupbar'], load: 'bodyweight', harder: 'Band_Assisted_Pull-Up',
    steps: ['Häng dich mit gestreckten Armen an die Stange.', 'Zieh nur die Schulterblätter nach unten und hinten, Arme bleiben gestreckt.', 'Halte kurz, dann langsam lösen.'] },
  'Band_Assisted_Pull-Up': { de: 'Klimmzug mit Band', pattern: 'pull_v', requires: ['pullupbar', 'bands'], load: 'bodyweight', easier: 'Scapular_Pull-Up', harder: 'Chin-Up',
    steps: ['Band um die Stange, Knie oder Fuss in die Schlaufe.', 'Griff schulterbreit, Arme gestreckt.', 'Brust zur Stange ziehen, bis das Kinn darüber ist.', 'Langsam ablassen.'] },
  custom_negative_pullup: { de: 'Negativ-Klimmzug', pattern: 'pull_v', requires: ['pullupbar'], load: 'bodyweight', easier: 'Scapular_Pull-Up', harder: 'Chin-Up',
    steps: ['Spring oder steig hoch, sodass das Kinn über der Stange ist.', 'Lass dich so langsam wie möglich (3–5 Sek.) ab.', 'Unten komplett strecken, wiederholen.'] },
  'Chin-Up': { de: 'Klimmzug (Untergriff)', pattern: 'pull_v', requires: ['pullupbar'], load: 'bodyweight', easier: 'custom_negative_pullup', harder: 'Pullups', core: true,
    steps: ['Untergriff schulterbreit, Arme gestreckt.', 'Schultern runter, Brust raus.', 'Zieh dich hoch, bis das Kinn über der Stange ist.', 'Kontrolliert ganz ablassen.'],
    mistakes: ['Halbe Wiederholungen', 'Schwingen mit den Beinen'] },
  Pullups: { de: 'Klimmzug', pattern: 'pull_v', requires: ['pullupbar'], load: 'bodyweight', easier: 'Chin-Up', core: true,
    steps: ['Obergriff etwas breiter als schulterbreit.', 'Schulterblätter nach unten ziehen.', 'Ellbogen Richtung Hüfte ziehen, bis das Kinn über der Stange ist.', 'Langsam ablassen bis die Arme gestreckt sind.'],
    mistakes: ['Kipping/Schwung', 'Nicht ganz runter'] },
  'Wide-Grip_Lat_Pulldown': { de: 'Latzug', pattern: 'pull_v', requires: ['cable'], core: true,
    steps: ['Oberschenkel unter das Polster, Griff breit.', 'Leicht zurücklehnen, Brust raus.', 'Stange zur oberen Brust ziehen.', 'Langsam zurück, Arme strecken.'] },
  'Close-Grip_Front_Lat_Pulldown': { de: 'Latzug eng', pattern: 'pull_v', requires: ['cable'] },

  // ---------------- Horizontal pull ----------------
  Inverted_Row: { de: 'Australische Klimmzüge (unter dem Tisch)', pattern: 'pull_h', load: 'bodyweight', core: true,
    steps: ['Leg dich unter einen stabilen Tisch oder eine tiefe Stange.', 'Greif die Kante schulterbreit, Körper gerade, Fersen am Boden.', 'Zieh die Brust zur Kante, Schulterblätter zusammen.', 'Kontrolliert ablassen.'],
    mistakes: ['Hüfte hängt', 'Tisch nicht stabil: unbedingt testen!'] },
  custom_towel_row: { de: 'Handtuch-Rudern (Tür)', pattern: 'pull_h', load: 'bodyweight', harder: 'Inverted_Row',
    steps: ['Handtuch um einen Türgriff (beide Seiten), Tür geschlossen.', 'Füsse nahe an der Tür, zurücklehnen, Arme gestreckt.', 'Brust zur Tür ziehen.', 'Langsam zurück.'] },
  'One-Arm_Dumbbell_Row': { de: 'Einarmiges Kurzhantel-Rudern', pattern: 'pull_h', requires: ['dumbbell'], core: true,
    steps: ['Ein Knie und eine Hand auf eine Bank oder einen Stuhl.', 'Rücken gerade, Hantel hängt unter der Schulter.', 'Zieh die Hantel zur Hüfte, Ellbogen nah am Körper.', 'Langsam absenken.'],
    mistakes: ['Oberkörper dreht auf', 'Rundrücken'] },
  'Bent_Over_Two-Dumbbell_Row': { de: 'Vorgebeugtes Kurzhantel-Rudern', pattern: 'pull_h', requires: ['dumbbell'], avoid: ['back'] },
  Bent_Over_Barbell_Row: { de: 'Langhantel-Rudern', pattern: 'pull_h', requires: ['barbell'], core: true, avoid: ['back'],
    steps: ['Hüftbreit stehen, Oberkörper ca. 45° nach vorne, Rücken gerade.', 'Stange mit Obergriff, Arme gestreckt.', 'Stange zum Bauchnabel ziehen.', 'Kontrolliert absenken.'] },
  Seated_Cable_Rows: { de: 'Rudern am Kabelzug', pattern: 'pull_h', requires: ['cable'], core: true },
  'One-Arm_Kettlebell_Row': { de: 'Kettlebell-Rudern', pattern: 'pull_h', requires: ['kettlebell'] },
  custom_band_row: { de: 'Rudern mit Band', pattern: 'pull_h', requires: ['bands'],
    steps: ['Band um einen festen Pfosten oder um die Füsse (sitzend).', 'Aufrecht, Arme gestreckt.', 'Ellbogen nach hinten ziehen, Schulterblätter zusammen.', 'Langsam zurück.'] },

  // ---------------- Squat ----------------
  Bodyweight_Squat: { de: 'Kniebeuge', pattern: 'squat', load: 'bodyweight', harder: 'Split_Squats', camera: 'squat', core: true,
    steps: ['Füsse schulterbreit, Zehen leicht nach aussen.', 'Brust raus, Blick nach vorne.', 'Setz dich nach hinten-unten, bis die Oberschenkel mindestens parallel zum Boden sind.', 'Durch die ganzen Füsse hochdrücken.'],
    mistakes: ['Knie fallen nach innen', 'Fersen heben ab', 'Rundrücken unten'] },
  Split_Squats: { de: 'Split Squat', pattern: 'squat', load: 'bodyweight', easier: 'Bodyweight_Squat', harder: 'custom_bulgarian_split_squat', avoid: ['knee'] },
  custom_bulgarian_split_squat: { de: 'Bulgarische Kniebeuge', pattern: 'squat', load: 'bodyweight', easier: 'Split_Squats', harder: 'custom_pistol_squat', avoid: ['knee'],
    steps: ['Hinterer Fuss auf eine Bank oder ein Sofa.', 'Vorderer Fuss weit genug vorne.', 'Senke das hintere Knie fast bis zum Boden.', 'Über die vordere Ferse hochdrücken.'] },
  custom_pistol_squat: { de: 'Pistol Squat', pattern: 'squat', load: 'bodyweight', easier: 'custom_bulgarian_split_squat', avoid: ['knee'] },
  Goblet_Squat: { de: 'Goblet Squat', pattern: 'squat', requires: ['kettlebell'], core: true, camera: 'squat',
    steps: ['Kettlebell oder Kurzhantel vor der Brust halten.', 'Füsse schulterbreit.', 'Tief runter, Ellbogen zwischen die Knie.', 'Hochdrücken, Brust bleibt aufrecht.'] },
  Dumbbell_Squat: { de: 'Kurzhantel-Kniebeuge', pattern: 'squat', requires: ['dumbbell'], core: true, camera: 'squat' },
  Barbell_Squat: { de: 'Kniebeuge (Langhantel)', pattern: 'squat', requires: ['barbell'], core: true, avoid: ['back', 'knee'], camera: 'squat',
    steps: ['Stange auf dem oberen Rücken, nicht auf dem Nacken.', 'Tief einatmen, Bauch fest.', 'Hüfte und Knie gleichzeitig beugen, bis mindestens parallel.', 'Kraftvoll hoch, Knie zeigen über die Zehen.'],
    mistakes: ['Knie fallen nach innen', 'Oberkörper kippt stark nach vorne', 'Ohne Sicherungsablagen trainieren'] },
  Front_Barbell_Squat: { de: 'Frontkniebeuge', pattern: 'squat', requires: ['barbell'], avoid: ['knee'] },
  Leg_Press: { de: 'Beinpresse', pattern: 'squat', requires: ['machine'], core: true },
  Freehand_Jump_Squat: { de: 'Sprung-Kniebeuge', pattern: 'conditioning', load: 'bodyweight', avoid: ['knee', 'impact'] },
  'Squats_-_With_Bands': { de: 'Kniebeuge mit Band', pattern: 'squat', requires: ['bands'] },

  // ---------------- Hinge ----------------
  Butt_Lift_Bridge: { de: 'Glute Bridge', pattern: 'hinge', load: 'bodyweight', harder: 'Single_Leg_Glute_Bridge', core: true,
    steps: ['Rückenlage, Füsse hüftbreit nah am Po.', 'Drück die Fersen in den Boden und heb die Hüfte.', 'Oben Po fest zusammen, Linie Knie–Hüfte–Schulter.', 'Langsam absenken.'],
    mistakes: ['Hohlkreuz statt Po-Spannung', 'Füsse zu weit weg'] },
  Single_Leg_Glute_Bridge: { de: 'Einbeinige Glute Bridge', pattern: 'hinge', load: 'bodyweight', easier: 'Butt_Lift_Bridge', harder: 'custom_single_leg_rdl' },
  custom_single_leg_rdl: { de: 'Einbeiniges Kreuzheben (Körpergewicht)', pattern: 'hinge', load: 'bodyweight', easier: 'Single_Leg_Glute_Bridge',
    steps: ['Auf einem Bein stehen, Knie leicht gebeugt.', 'Oberkörper nach vorne kippen, freies Bein streckt nach hinten.', 'Rücken bleibt gerade, bis Oberkörper fast waagrecht.', 'Über die Hüfte zurück aufrichten.'] },
  Hyperextensions_With_No_Hyperextension_Bench: { de: 'Rückenstrecker am Boden', pattern: 'hinge', load: 'bodyweight' },
  Romanian_Deadlift: { de: 'Rumänisches Kreuzheben (Langhantel)', pattern: 'hinge', requires: ['barbell'], core: true, avoid: ['back'],
    steps: ['Stange vor den Oberschenkeln, Knie leicht gebeugt.', 'Hüfte nach hinten schieben, Stange gleitet an den Beinen runter.', 'Bis zu starker Dehnung in den hinteren Oberschenkeln, Rücken gerade.', 'Hüfte nach vorne, aufrichten.'],
    mistakes: ['Rundrücken', 'Stange weg vom Körper', 'Kniebeuge statt Hüftbewegung'] },
  'Stiff-Legged_Dumbbell_Deadlift': { de: 'Rumänisches Kreuzheben (Kurzhantel)', pattern: 'hinge', requires: ['dumbbell'], core: true, avoid: ['back'],
    steps: ['Hanteln vor den Oberschenkeln, Knie leicht gebeugt.', 'Hüfte nach hinten, Rücken gerade.', 'Hanteln bis unter die Knie.', 'Po anspannen und aufrichten.'] },
  Barbell_Deadlift: { de: 'Kreuzheben', pattern: 'hinge', requires: ['barbell'], core: true, avoid: ['back'],
    steps: ['Mittelfuss unter der Stange, hüftbreit.', 'Greifen, Schienbein an die Stange, Rücken gerade, Brust raus.', 'Beine in den Boden drücken, Stange nah am Körper hochziehen.', 'Oben Hüfte strecken, kontrolliert ablassen.'],
    mistakes: ['Rundrücken', 'Stange rollt weg vom Körper', 'Überstrecken oben'] },
  'Kettlebell_One-Legged_Deadlift': { de: 'Einbeiniges Kreuzheben (Kettlebell)', pattern: 'hinge', requires: ['kettlebell'] },
  'One-Arm_Kettlebell_Swings': { de: 'Kettlebell Swing', pattern: 'hinge', requires: ['kettlebell'], avoid: ['back'],
    steps: ['Kettlebell vor dir, Füsse etwas breiter als hüftbreit.', 'Hüfte nach hinten, Kettlebell zwischen die Beine schwingen.', 'Explosiv Hüfte nach vorne, Kettlebell schwingt bis Brusthöhe.', 'Arme sind nur Seile, die Kraft kommt aus der Hüfte.'] },
  Barbell_Hip_Thrust: { de: 'Hip Thrust', pattern: 'hinge', requires: ['barbell', 'bench'] },
  Band_Good_Morning: { de: 'Good Morning mit Band', pattern: 'hinge', requires: ['bands'], avoid: ['back'] },

  // ---------------- Lunge ----------------
  Bodyweight_Walking_Lunge: { de: 'Ausfallschritte gehend', pattern: 'lunge', load: 'bodyweight', avoid: ['knee'],
    steps: ['Grosser Schritt nach vorne.', 'Hinteres Knie Richtung Boden, vorderes Knie über dem Fuss.', 'Mit dem hinteren Bein nach vorne in den nächsten Schritt.', 'Oberkörper bleibt aufrecht.'] },
  custom_reverse_lunge: { de: 'Ausfallschritt rückwärts', pattern: 'lunge', load: 'bodyweight',
    steps: ['Aufrecht stehen.', 'Grossen Schritt nach hinten, hinteres Knie Richtung Boden.', 'Über die vordere Ferse zurück in den Stand.', 'Seite wechseln.'] },
  Dumbbell_Lunges: { de: 'Ausfallschritte mit Kurzhanteln', pattern: 'lunge', requires: ['dumbbell'], avoid: ['knee'] },
  Dumbbell_Rear_Lunge: { de: 'Ausfallschritt rückwärts (Kurzhantel)', pattern: 'lunge', requires: ['dumbbell'] },
  Split_Squat_with_Dumbbells: { de: 'Split Squat mit Kurzhanteln', pattern: 'lunge', requires: ['dumbbell'], avoid: ['knee'] },
  Dumbbell_Step_Ups: { de: 'Step-ups mit Kurzhanteln', pattern: 'lunge', requires: ['dumbbell', 'bench'] },
  Barbell_Lunge: { de: 'Ausfallschritte (Langhantel)', pattern: 'lunge', requires: ['barbell'], avoid: ['knee'] },

  // ---------------- Core ----------------
  Plank: { de: 'Unterarmstütz (Plank)', pattern: 'core', load: 'time',
    steps: ['Unterarme unter den Schultern, Beine gestreckt.', 'Bauch und Po fest, Körper ist eine Linie.', 'Ruhig weiteratmen.', 'Halten, bis die Form nachlässt.'],
    mistakes: ['Hüfte hängt durch', 'Po zu hoch', 'Luft anhalten'] },
  Side_Bridge: { de: 'Seitstütz', pattern: 'core', load: 'time' },
  Dead_Bug: { de: 'Dead Bug', pattern: 'core', load: 'bodyweight',
    steps: ['Rückenlage, Arme zur Decke, Knie 90° über der Hüfte.', 'Lendenwirbel fest in den Boden drücken.', 'Gegengleich einen Arm und ein Bein langsam strecken.', 'Zurück, Seite wechseln.'] },
  custom_hollow_hold: { de: 'Hollow Hold', pattern: 'core', load: 'time',
    steps: ['Rückenlage, unteren Rücken in den Boden drücken.', 'Schultern und Beine leicht anheben, Arme nach hinten.', 'Halten, ohne dass der Rücken abhebt.'] },
  custom_bird_dog: { de: 'Bird Dog', pattern: 'core', load: 'bodyweight',
    steps: ['Vierfüsslerstand.', 'Gegengleich einen Arm nach vorne und ein Bein nach hinten strecken.', '2 Sekunden halten, Becken bleibt ruhig.', 'Seite wechseln.'] },
  Crunches: { de: 'Crunches', pattern: 'core', load: 'bodyweight', avoid: ['back'], camera: 'situp' },
  'Sit-Up': { de: 'Sit-ups', pattern: 'core', load: 'bodyweight', avoid: ['back'], camera: 'situp',
    steps: ['Auf den Rücken legen, Knie gebeugt, Füsse am Boden.', 'Hände an die Schläfen oder vor der Brust kreuzen.', 'Oberkörper kontrolliert aufrollen, bis er fast senkrecht ist.', 'Langsam wieder ablegen.'],
    mistakes: ['Mit den Händen am Kopf ziehen.', 'Mit Schwung hochreissen.'] },
  Star_Jump: { de: 'Hampelmann', pattern: 'core', load: 'bodyweight', avoid: ['knee'], camera: 'jack',
    steps: ['Aufrecht stehen, Beine geschlossen, Arme an der Seite.', 'Springen und gleichzeitig Beine grätschen und Arme über den Kopf führen.', 'Zurückspringen in die Ausgangsposition.'],
    mistakes: ['Arme nur halb hoch.', 'Auf den Fersen landen statt auf dem Vorfuss.'] },
  Reverse_Crunch: { de: 'Reverse Crunch', pattern: 'core', load: 'bodyweight' },
  Hanging_Leg_Raise: { de: 'Beinheben hängend', pattern: 'core', requires: ['pullupbar'], load: 'bodyweight' },
  Flat_Bench_Lying_Leg_Raise: { de: 'Beinheben liegend', pattern: 'core', load: 'bodyweight', avoid: ['back'] },
  Russian_Twist: { de: 'Russian Twist', pattern: 'core', load: 'bodyweight', avoid: ['back'] },
  Ab_Roller: { de: 'Ab Roller', pattern: 'core', load: 'bodyweight', avoid: ['back'] },
  Cable_Crunch: { de: 'Kabel-Crunch', pattern: 'core', requires: ['cable'] },

  // ---------------- Arms ----------------
  Dumbbell_Bicep_Curl: { de: 'Bizepscurl (Kurzhantel)', pattern: 'biceps', requires: ['dumbbell'],
    steps: ['Aufrecht, Hanteln seitlich, Handflächen nach vorne.', 'Ellbogen bleiben am Körper.', 'Hanteln zur Schulter curlen.', 'Langsam ablassen.'], mistakes: ['Schwung aus dem Rücken'] },
  Hammer_Curls: { de: 'Hammercurl', pattern: 'biceps', requires: ['dumbbell'] },
  Barbell_Curl: { de: 'Langhantel-Curl', pattern: 'biceps', requires: ['barbell'] },
  'EZ-Bar_Curl': { de: 'SZ-Curl', pattern: 'biceps', requires: ['ezbar'] },
  custom_band_curl: { de: 'Bizepscurl mit Band', pattern: 'biceps', requires: ['bands'] },
  Bench_Dips: { de: 'Dips an der Bank/Stuhl', pattern: 'triceps', load: 'bodyweight', avoid: ['shoulder'],
    steps: ['Hände hinter dir auf eine stabile Bank oder einen Stuhl.', 'Beine nach vorne, Po vor der Kante.', 'Ellbogen nach hinten beugen bis ca. 90°.', 'Hochdrücken.'] },
  'Dips_-_Triceps_Version': { de: 'Dips (Trizeps)', pattern: 'triceps', requires: ['pullupbar'], load: 'bodyweight', avoid: ['shoulder'] },
  Standing_Dumbbell_Triceps_Extension: { de: 'Trizepsdrücken über Kopf', pattern: 'triceps', requires: ['dumbbell'] },
  Tricep_Dumbbell_Kickback: { de: 'Trizeps-Kickback', pattern: 'triceps', requires: ['dumbbell'] },
  Triceps_Pushdown: { de: 'Trizepsdrücken am Kabel', pattern: 'triceps', requires: ['cable'] },
  Lying_Triceps_Press: { de: 'French Press (SZ)', pattern: 'triceps', requires: ['ezbar', 'bench'] },
  Band_Skull_Crusher: { de: 'Trizepsstrecken mit Band', pattern: 'triceps', requires: ['bands'] },

  // ---------------- Shoulders ----------------
  Side_Lateral_Raise: { de: 'Seitheben', pattern: 'shoulders', requires: ['dumbbell'],
    steps: ['Aufrecht, Hanteln seitlich, Ellbogen leicht gebeugt.', 'Arme seitlich bis auf Schulterhöhe heben.', 'Kurz halten, langsam absenken.'], mistakes: ['Schwung', 'Schultern hochziehen'] },
  'Lateral_Raise_-_With_Bands': { de: 'Seitheben mit Band', pattern: 'shoulders', requires: ['bands'] },
  Face_Pull: { de: 'Face Pull', pattern: 'shoulders', requires: ['cable'] },
  Band_Pull_Apart: { de: 'Band Pull-Apart', pattern: 'shoulders', requires: ['bands'],
    steps: ['Band schulterbreit vor der Brust, Arme gestreckt.', 'Band auseinanderziehen, Schulterblätter zusammen.', 'Langsam zurück.'] },
  Reverse_Flyes: { de: 'Reverse Flys', pattern: 'shoulders', requires: ['dumbbell'] },
  custom_ytw: { de: 'Y-T-W am Boden', pattern: 'shoulders', load: 'bodyweight',
    steps: ['Bauchlage, Stirn auf einem Handtuch.', 'Arme als Y anheben, dann T, dann W.', 'Daumen zeigen nach oben, Schulterblätter zusammen.'] },

  // ---------------- Legs iso / calves ----------------
  Lying_Leg_Curls: { de: 'Beinbeuger liegend', pattern: 'legs_iso', requires: ['machine'] },
  Leg_Extensions: { de: 'Beinstrecker', pattern: 'legs_iso', requires: ['machine'], avoid: ['knee'] },
  custom_wall_sit: { de: 'Wandsitzen', pattern: 'legs_iso', load: 'time' },
  custom_calf_raise: { de: 'Wadenheben', pattern: 'calves', load: 'bodyweight',
    steps: ['Auf einer Stufe stehen, Fersen hängen frei.', 'So hoch wie möglich auf die Zehenspitzen.', 'Kurz halten, Fersen tief absenken.'] },
  Standing_Dumbbell_Calf_Raise: { de: 'Wadenheben mit Kurzhanteln', pattern: 'calves', requires: ['dumbbell'] },

  // ---------------- Conditioning ----------------
  custom_burpee: { de: 'Burpee', pattern: 'conditioning', load: 'bodyweight', avoid: ['impact', 'wrist'],
    steps: ['Aus dem Stand in die Hocke, Hände auf den Boden.', 'Füsse nach hinten springen in den Liegestütz.', 'Füsse zurück zu den Händen.', 'Strecksprung nach oben.'] },
  custom_jumping_jack: { de: 'Hampelmann', pattern: 'conditioning', load: 'time', avoid: ['impact'] },
  Mountain_Climbers: { de: 'Mountain Climbers', pattern: 'conditioning', load: 'time', avoid: ['wrist'] },
  Rope_Jumping: { de: 'Seilspringen', pattern: 'conditioning', requires: ['rope'], load: 'time', avoid: ['impact'] },
  Air_Bike: { de: 'Fahrrad-Crunch', pattern: 'core', load: 'bodyweight' },
  custom_high_knees: { de: 'Knieheben am Ort', pattern: 'conditioning', load: 'time', avoid: ['impact'] },
  custom_squat_hold_march: { de: 'Schnelle Schritte am Ort (gelenkschonend)', pattern: 'conditioning', load: 'time' },

  // ---------------- Mobility ----------------
  Worlds_Greatest_Stretch: { de: "World's Greatest Stretch", pattern: 'mobility', load: 'time' },
  Cat_Stretch: { de: 'Katze-Kuh', pattern: 'mobility', load: 'time' },
  Childs_Pose: { de: 'Kindhaltung', pattern: 'mobility', load: 'time' },
  Kneeling_Hip_Flexor: { de: 'Hüftbeuger-Dehnung kniend', pattern: 'mobility', load: 'time' },
  Hamstring_Stretch: { de: 'Hintere Oberschenkel dehnen', pattern: 'mobility', load: 'time' },
  Chest_And_Front_Of_Shoulder_Stretch: { de: 'Brust- und Schulterdehnung', pattern: 'mobility', load: 'time' },
  Arm_Circles: { de: 'Armkreisen', pattern: 'mobility', load: 'time' },
  Inchworm: { de: 'Inchworm', pattern: 'mobility', load: 'bodyweight' },
  Superman: { de: 'Superman', pattern: 'mobility', load: 'time' },
  Standing_Hip_Circles: { de: 'Hüftkreisen', pattern: 'mobility', load: 'time' },
}

// Skill drills (handstand, front lever …): pattern "skill", so the plan generator never picks them.
for (const x of SKILL_EXERCISES) {
  CURATED[x.id] = { de: x.de, pattern: 'skill', load: x.load, requires: x.requires ?? [], steps: x.steps, mistakes: x.mistakes }
}

/** Exercises that are not in free-exercise-db. They have no photos (yet). */
export const CUSTOM_BASE: RawExercise[] = [
  ['custom_wall_pushup', 'Wall Push-Up', 'beginner', 'chest', ['triceps', 'shoulders']],
  ['custom_knee_pushup', 'Knee Push-Up', 'beginner', 'chest', ['triceps', 'shoulders']],
  ['custom_archer_pushup', 'Archer Push-Up', 'expert', 'chest', ['triceps', 'shoulders']],
  ['custom_pike_pushup', 'Pike Push-Up', 'intermediate', 'shoulders', ['triceps']],
  ['custom_negative_pullup', 'Negative Pull-Up', 'beginner', 'lats', ['biceps', 'middle back']],
  ['custom_towel_row', 'Door Towel Row', 'beginner', 'middle back', ['biceps', 'lats']],
  ['custom_band_row', 'Band Row', 'beginner', 'middle back', ['biceps', 'lats']],
  ['custom_bulgarian_split_squat', 'Bulgarian Split Squat', 'intermediate', 'quadriceps', ['glutes', 'hamstrings']],
  ['custom_pistol_squat', 'Pistol Squat', 'expert', 'quadriceps', ['glutes']],
  ['custom_single_leg_rdl', 'Single-Leg Romanian Deadlift', 'intermediate', 'hamstrings', ['glutes', 'lower back']],
  ['custom_reverse_lunge', 'Reverse Lunge', 'beginner', 'quadriceps', ['glutes']],
  ['custom_hollow_hold', 'Hollow Hold', 'intermediate', 'abdominals', []],
  ['custom_bird_dog', 'Bird Dog', 'beginner', 'lower back', ['abdominals', 'glutes']],
  ['custom_band_curl', 'Band Curl', 'beginner', 'biceps', []],
  ['custom_ytw', 'Prone Y-T-W', 'beginner', 'shoulders', ['middle back']],
  ['custom_wall_sit', 'Wall Sit', 'beginner', 'quadriceps', ['glutes']],
  ['custom_calf_raise', 'Calf Raise', 'beginner', 'calves', []],
  ['custom_burpee', 'Burpee', 'intermediate', 'quadriceps', ['chest', 'shoulders']],
  ['custom_jumping_jack', 'Jumping Jack', 'beginner', 'calves', ['shoulders']],
  ['custom_high_knees', 'High Knees', 'beginner', 'quadriceps', ['abdominals']],
  ['custom_squat_hold_march', 'Fast Feet (low impact)', 'beginner', 'quadriceps', ['calves']],
  ...SKILL_EXERCISES.map((x) => [x.id, x.en, x.level, x.primary, x.secondary] as const),
].map(([id, name, level, primary, secondary]) => ({
  id: id as string,
  name: name as string,
  level: level as RawExercise['level'],
  mechanic: 'compound',
  force: null,
  equipment: 'body only',
  category: 'strength',
  primary: [primary as string],
  secondary: secondary as string[],
  steps: [],
  images: 0,
}))
