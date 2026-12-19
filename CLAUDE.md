# Portal Surfer – Arbeitsanweisungen für Claude Code

Handy-Spiel (iPhone, Hochformat) als Web-App/PWA mit Three.js. Endlos-Runner auf einem Jet-Board durch Multiversum-Welten mit Dimensionssprung.

## Vor jeder Aufgabe lesen

1. `ROADMAP.md` – aktueller Stand, nächster offener Schritt, offene Fragen
2. `GAME_DESIGN.md` – was gebaut wird (Regeln, Zahlen, Welten)
3. `TECH.md` – wie es gebaut wird (Architektur, Formate, Performance)

Wenn Design und Code sich widersprechen, gilt `GAME_DESIGN.md`. Änderungen am Design nur nach Rücksprache, dann das Dokument mit anpassen.

## Wie der Nutzer arbeitet

- Er arbeitet **nur am iPhone** in Claude Code. Er liest keinen Code und hat keinen lokalen Rechner zum Testen.
- Er testet über die veröffentlichte GitHub-Pages-URL (als App auf dem Homescreen).
- Antworte **auf Deutsch, kurz**. Keine Code-Erklärungen, außer er fragt.
- Beende jede Aufgabe mit: was sich geändert hat (1–3 Sätze) + **konkret, was er auf dem Handy testen soll** (z. B. „Öffne die App, tippe 5× schnell – die Welt sollte jedes Mal umklappen“).
- Bei großen Designentscheidungen: kurz fragen statt raten. Kleine Entscheidungen selbst treffen und in `ROADMAP.md` unter „Entscheidungen“ notieren.

## Ablauf pro Aufgabe

1. Nächsten offenen Schritt in `ROADMAP.md` nehmen (oder das, was der Nutzer sagt).
2. Umsetzen.
3. `npm run typecheck && npm test && npm run build` – alles muss grün sein.
4. Haken in `ROADMAP.md` setzen, Entscheidungen notieren.
5. Commit (deutsche Commit-Message, knapp) und Push auf `main` → GitHub Actions deployt automatisch.

## Befehle

- `npm run dev` – lokaler Server (nur für dich, der Nutzer sieht ihn nicht)
- `npm run build` – Produktions-Build nach `dist/`
- `npm test` – Vitest, inkl. Fairness-Prüfung aller Chunks
- `npm run typecheck` – `tsc --noEmit`

## Code-Regeln

- TypeScript `strict`. Bezeichner englisch, Kommentare deutsch und knapp.
- Erlaubte Abhängigkeiten: `three`, `tone`, `vite`, `typescript`, `vitest`, `vite-plugin-pwa`. Neue nur mit gutem Grund und Notiz in `ROADMAP.md`.
- Spielwerte (Tempo, Zeitfenster, Farben) nie im Code verstreuen: alles in `src/config/tuning.ts` bzw. Welt-Configs.
- Keine Allokationen im Game-Loop (Object-Pools, wiederverwendete Vektoren).
- Immer mit Delta-Time rechnen (iPhone hat 60 oder 120 Hz).
- Jede neue Spielmechanik bekommt einen Debug-Schalter (siehe `TECH.md` → Debug).

## Performance-Budget (iPhone 12 aufwärts, 60 fps)

- ≤ 120 Draw Calls, ≤ 150k Dreiecke sichtbar
- Pixel-Ratio max. 2, automatische Absenkung bei < 50 fps
- Keine Echtzeitschatten, Bloom in halber Auflösung
- Gesamtdownload < 6 MB

## Rechte

Keine fremden Figuren, Marken oder Designs (insbesondere nichts aus Rick & Morty). Alle Assets werden selbst im Code erzeugt, vom Nutzer erstellt oder sind CC0.
