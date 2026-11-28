# Forge – Training & Ernährung

Persönliche Workout-App als PWA: läuft im Browser und wird über „Zum Home-Bildschirm“ zur App. Kostenlos, ohne Account, alle Daten bleiben auf dem Gerät.

## Entwickeln

```bash
npm install
npm run dev      # http://localhost:5173 (auch im WLAN erreichbar)
npm test         # Logik-Tests (Plan-Generator, Progression, Backup)
npm run build    # Produktions-Build nach dist/
```

Übungsdaten neu importieren (nur nötig, wenn die Datenbank aktualisiert werden soll):

```bash
git clone --depth 1 https://github.com/yuhonas/free-exercise-db .free-exercise-db
npm run import-exercises
```

## Veröffentlichen (GitHub Pages, gratis)

1. Repository auf GitHub anlegen und den Code auf `main` pushen.
2. Im Repository: **Settings → Pages → Source: GitHub Actions**.
3. Jeder Push auf `main` baut und veröffentlicht die App automatisch unter `https://<user>.github.io/<repo>/`.

## Auf dem iPhone installieren

Die URL in **Safari** öffnen → Teilen-Symbol → **Zum Home-Bildschirm**. Danach startet die App im Vollbild und funktioniert offline.

## Aufbau

- `src/features/plan/` – Plan-Generator (Split, Equipment, Einschränkungen) und Progression (doppelte Progression, Übungsleitern, Deload)
- `src/features/workout/` – Workout-Player mit Pausen-Timer, Sprachansagen, Wake Lock
- `src/data/curated.ts` – kuratierte Übungen mit deutschen Namen, Anleitungen und Progressionsleitern
- `src/db/` – IndexedDB (Dexie) und Backup
- `docs/superpowers/specs/` – Design-Dokument mit Roadmap

Übungsfotos und -daten: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (The Unlicense / Public Domain).
