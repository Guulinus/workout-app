# Plan: Workout-App als PWA (iPhone, gratis)

## Kontext
Du willst eine eigene Workout-App fürs iPhone. Sie läuft als Website und wird über „Zum Home-Bildschirm" zur App (PWA, kein App Store). Sie soll alles abdecken, was eine gute Fitness-App hat: Push-ups per Kamera zählen und Form prüfen, Essen scannen mit Makros, Gesundheits-Check per Barcode, Essensplanung, einen dynamischen Trainingsplan mit Progression, Tutorials, viele Einstellungen und ein modernes Design im iOS-Stil. **Betrieb für immer gratis.** Der Ordner `C:\Users\samue\WorkoutApp` ist leer (Neubau). Node 24 und Git sind vorhanden.

### Getroffene Entscheidungen
| Thema | Entscheidung |
|---|---|
| Essen per Foto | **On-Device-Erkennung** (Transformers.js + offenes Food-101-Modell, kein Account/Key nötig). Gericht erkennen → Portion per Regler → Makros aus Nährwerttabelle. Gemini/anderer KI-Key später optional nachrüstbar. Barcode und Suche ohne Key. |
| Daten | **Nur lokal auf dem Handy** (IndexedDB) + Backup-Export/Import als Datei |
| Hosting | **GitHub Pages** (du hast GitHub), automatisches Deployment via GitHub Actions, HTTPS gratis |
| Tutorials | **Gratis-Mix:** free-exercise-db (800+ Übungen, Public Domain, Fotos Start/Ende als animierte Überblendung) + ~25 Kern-Übungen als echte 3D-Animation (Mixamo, grauer Figur-Stil wie gym-animations) + YouTube-Link |

### Grenzen von iPhone-Web-Apps (eingeplant)
- Kein Apple Health, keine Vibration, kein Schrittzähler. Erinnerungen per Kalender-Export (.ics) statt Push.
- Geht: Kamera (inkl. Home-Screen-Modus), Offline, Sprachausgabe, Bildschirm-bleibt-an (Wake Lock), Vollbild.
- Installierte Home-Screen-Apps sind von Safaris 7-Tage-Datenlöschung ausgenommen. Backup-Export bleibt als Sicherheitsnetz.

---

## Tech-Stack (alles gratis, Open Source)
- **Vite + React + TypeScript**, `vite-plugin-pwa` (Manifest, Service Worker, Offline, iOS-Icons/Splash)
- **Tailwind CSS** + eigene iOS-artige Komponenten (Tab-Bar, Large Titles, Bottom Sheets, Blur, Segmented Controls), **Motion** (Framer Motion) für Animationen, **Lucide**-Icons, System-Schrift (SF Pro)
- **Zustand** (State) + **Dexie** (IndexedDB), `navigator.storage.persist()`
- **Recharts** (Diagramme)
- **MediaPipe Tasks Vision** (PoseLandmarker + FaceLandmarker, läuft on-device per WASM/GPU, Modelle lokal gehostet → offline)
- **barcode-detector** Polyfill (zxing-wasm), weil iOS die native BarcodeDetector-API nicht hat
- **Open Food Facts API** (gratis, ohne Key): Nährwerte, Nutri-Score, NOVA, Zusatzstoffe, Allergene
- **Gemini API** (Flash-Modell, konfigurierbar) mit strukturierter JSON-Antwort für Foto→Makros. Hinweis in der App: Fotos im Gratis-Tier gehen an Google.
- **three.js / @react-three/fiber** für die 3D-Animationen (GLB)
- **Vitest** für Logik-Tests

## App-Struktur (Tab-Bar)
1. **Heute**: heutiges Workout, Kalorien-Ring, Wasser, Streak, Bereitschafts-Check (Schlaf/Energie/Muskelkater)
2. **Training**: Plan, Workout starten, Übungsbibliothek, eigene Workouts, Timer (HIIT/Tabata/EMOM)
3. **Ernährung**: Tagebuch, Scannen (Barcode/Foto), Suche, Essensplan, Rezepte, Einkaufsliste
4. **Fortschritt**: Gewichtsverlauf, Masse, Fortschrittsfotos, Rekorde, Muskel-Heatmap, Abzeichen
5. **Profil**: Daten, Ziele, Equipment, Einstellungen, Backup, Gemini-Key

## Kern-Features im Detail

### Onboarding und Profil
Alter, Geschlecht, Grösse, Gewicht, Ziel (Muskelaufbau / Fett verlieren / Kraft / Fitness / Ausdauer), Erfahrung, Tage pro Woche, Minuten pro Einheit, **Equipment-Auswahl** (Körpergewicht, Kurzhanteln + verfügbare Gewichte, Langhantel, Klimmzugstange, Bank, Bänder, Kettlebell, Gym), **Einschränkungen** (Knie/Rücken/Schulter → passende Übungen ausschliessen).

### Dynamischer Trainingsplan (`src/features/plan/generator.ts`)
- Split nach Tagen: 2–3 Tage Ganzkörper, 4 Tage Upper/Lower, 5–6 Tage Push/Pull/Legs
- Slots nach Bewegungsmuster (horizontales/vertikales Drücken/Ziehen, Kniebeuge, Hüftbeuge, Ausfallschritt, Core). Übungen werden gefiltert nach Equipment, Level und Einschränkungen.
- **Konstant, aber fordernd:** Die Kernübungen bleiben über einen 4–6-Wochen-Block gleich (Konsistenz), Zubehörübungen rotieren pro Block.
- **Progression:** Doppelte Progression (Wiederholungsbereich, z.B. 8–12; alle Sätze oben + RPE ≤ 8 → Gewicht hoch). Bei Körpergewichtsübungen: Progressionsleitern (Knie-Push-up → Push-up → Decline → Archer → einarmig).
- Feedback nach jeder Einheit („zu leicht / passt / zu schwer") und Bereitschafts-Check passen Volumen und Intensität an. Deload automatisch alle 5–6 Wochen oder bei Leistungsabfall.
- Alter und Erfahrung beeinflussen Startvolumen, Pausen und Deload-Frequenz.
- Komplett editierbar: Übung tauschen (Vorschläge mit gleichem Muster), Reihenfolge, Sätze, eigene Workouts.

### Workout-Player
Aktuelle Übung mit Tutorial-Vorschau, Sätze/Wdh./Gewicht-Eingabe, „Letztes Mal: 3×10 @ 20 kg", Pausen-Timer mit Autostart und Sprachansage, Aufwärm-Generator, Supersätze, Notizen, Wake Lock, Zusammenfassung (Volumen, neue Rekorde). Hilfsrechner: 1RM, Scheibenrechner.

### Kamera-Zähler (`src/features/camera/`)
Zwei Modi für Push-ups, dazu Kniebeugen (gleiche Pose-Pipeline, fast gratis mitzunehmen):
- **„Unter der Brust"** (Handy flach am Boden, Frontkamera): Signal ist die Gesichtsgrösse bzw. der Augenabstand (FaceLandmarker). Fallback: Helligkeits- und Bildflächen-Änderung, wenn kein Gesicht erkannt wird. Kalibrierung in der oberen Position. Prüft: Tiefe erreicht, volle Streckung, Tempo, Kopf neutral (Kopfneigung aus der Gesichtsmatrix).
- **„Seitenansicht"** (Handy seitlich aufgestellt, 2–3 m entfernt): PoseLandmarker. Zählt über den Ellbogenwinkel (< 90° unten, > 160° oben). Prüft die Körperlinie (Schulter-Hüfte-Knöchel → „Hüfte hängt" / „Hüfte zu hoch"), Tiefe, Lockout und Tempo.
- Zähl-Logik als eigene, testbare Zustandsmaschine (`repCounter.ts`) mit Glättung (Hysterese und Filter gegen Zittern). Skelett-Overlay, Sprach-Feedback auf Deutsch, Form-Score pro Wiederholung, Ergebnis wird direkt ins Workout übernommen.

### Ernährung
- **Barcode-Scan** → Open Food Facts → Makros + **Gesundheits-Karte**: Nutri-Score, NOVA-Stufe (Verarbeitungsgrad), kritische Zusatzstoffe, Allergene, Zucker/Salz-Ampel, eigener verständlicher Score 0–100 mit Begründung
- **Foto-Scan** (Gemini): erkennt Gerichte, schätzt Portionen und Makros. Vor dem Speichern kannst du alles korrigieren.
- Suche, Favoriten, Zuletzt gegessen, Quick-Add, eigene Lebensmittel
- Tagesziel: Mifflin-St-Jeor → Grundumsatz × Aktivität (TDEE), angepasst ans Ziel. Protein 1.6–2.2 g/kg. Alles manuell überschreibbar.
- Wasser-Tracker

### Essensplanung
Wochenplaner (Drag & Drop), ca. 30 mitgelieferte Rezepte mit Makros, eigener Rezept-Builder (Makros werden aus den Zutaten berechnet), optional ein **KI-Wochenplan** (Gemini) passend zu Makros und Vorlieben, **Einkaufsliste** automatisch aus dem Plan.

### Fortschritt und Motivation
Gewichts-Trend (geglätteter Durchschnitt), Körpermasse, Fortschrittsfotos (lokal, Vorher/Nachher-Vergleich), persönliche Rekorde, Volumen pro Muskelgruppe als Körper-Heatmap, Kalender, Streak, Abzeichen, Wochenrückblick.

### Extras
Mobility- und Dehn-Routinen für Ruhetage, HIIT/Tabata/EMOM-Timer, Trainingstage als Kalender-Export (.ics, als Ersatz für Push-Erinnerungen), Einheiten kg/lb.

### Customization
Hell/Dunkel/Auto, Akzentfarbe, Standard-Pausenzeiten, Wiederholungsbereiche, Sprachausgabe an/aus, Kamera-Empfindlichkeit, Makroziele, eigene Übungen und Workouts, Reihenfolge der Heute-Karten.

---

## Ordnerstruktur (Auszug)
```
WorkoutApp/
  docs/superpowers/specs/2026-11-28-workout-app-design.md   # Design-Doc (aus diesem Plan)
  public/ icons/, models/ (MediaPipe .task), anim/ (GLB), exercises/ (WebP)
  scripts/import-exercises.ts      # free-exercise-db → komprimierte WebP + JSON, deutsche Texte
  src/
    app/ (Router, TabBar, Theme)
    ui/ (iOS-Komponenten: Sheet, List, LargeTitle, Segmented, Ring …)
    db/ (Dexie-Schema, Backup)
    features/ onboarding/ plan/ workout/ camera/ exercises/ nutrition/ mealplan/ progress/ settings/
    lib/ (tdee.ts, progression.ts, gemini.ts, openfoodfacts.ts, speech.ts, wakelock.ts)
  .github/workflows/deploy.yml     # Build → GitHub Pages
```

## Übungsdaten
`scripts/import-exercises.ts` lädt free-exercise-db (Unlicense). Bilder werden auf ca. 600 px als WebP verkleinert. Die ca. 200 wichtigsten Übungen bekommen deutsche Namen, Anleitungen, Bewegungsmuster-Tags und Progressionsleitern (von mir kuratiert). Die restlichen bleiben auf Englisch und sind trotzdem auswählbar. Bilder werden nicht vorab, sondern erst beim Anschauen in den Cache geladen (die App bleibt klein).

## Umsetzung in Phasen
Jede Phase endet mit einem Deployment, damit du auf dem iPhone testen kannst.
0. **Setup:** Design-Doc ins Repo, Vite/PWA-Gerüst, GitHub-Repo, Actions-Deployment. Danach gibt es die erste Live-URL zum „Zum Home-Bildschirm hinzufügen"-Test.
1. **Fundament und Design:** Design-System (Skill `frontend-design`), Tab-Navigation, Onboarding, Profil, Datenbank, Backup
2. **Übungsbibliothek:** Import-Skript, Liste mit Filtern (Muskel/Equipment), Detailseite mit Foto-Animation, Anleitung, Muskelkarte, YouTube-Link
3. **Plan-Generator + Workout-Player + Verlauf** (inkl. Progression, Tests)
4. **Kamera-Zähler:** Push-ups (beide Modi) + Kniebeugen
5. **Ernährung:** Barcode, Gesundheits-Karte, Suche, Tagebuch, Ziele, Gemini-Foto
6. **Essensplanung:** Rezepte, Wochenplan, Einkaufsliste, KI-Plan
7. **Fortschritt und Motivation:** Charts, Fotos, Rekorde, Heatmap, Abzeichen, Timer, .ics
8. **3D-Animationen + Feinschliff:** Du lädst ca. 25 Mixamo-Animationen herunter (gratis Adobe-Account, ich gebe dir die genaue Liste und Einstellungen). Ich konvertiere sie zu GLB (Blender) und baue einen 3D-Viewer im grauen Muskel-Stil. Danach Performance- und Accessibility-Check.

**Was du beisteuern musst:** GitHub-Repo anlegen/Push erlauben (Phase 0), Gemini-Key erstellen (Phase 5, ich erkläre die Schritte), Mixamo-Downloads (Phase 8), Tests auf dem iPhone.

## Verifikation
- **Vitest-Unit-Tests** für: Zähl-Zustandsmaschine (mit synthetischen Landmark-Sequenzen inkl. Zittern und halben Wiederholungen), Plan-Generator (Equipment-Filter, Einschränkungen, Split), Progression/Deload, TDEE/Makros, Gesundheits-Score, Backup Export→Import
- **Browser-Pane** mit iPhone-Viewport (375×812) für jedes Feature: Navigation, Formulare, Offline-Modus (Service Worker), Lighthouse-PWA-Check
- **Kamera:** im Browser mit Webcam testen. Danach du auf dem iPhone (beide Push-up-Modi, Kniebeugen), Feedback fliesst in die Schwellenwerte
- **Barcode:** echte Produkte (z.B. Migros/Coop-Artikel) scannen und Werte mit Open Food Facts vergleichen
- Nach jedem Deploy: Live-URL auf dem iPhone öffnen und Home-Screen-Installation, Offline-Start und Datenpersistenz prüfen
