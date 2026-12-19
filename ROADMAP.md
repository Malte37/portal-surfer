# Portal Surfer – Roadmap

Reihenfolge: erst das Gefühl, dann die Grafik. Jeder Meilenstein endet mit einem Test auf dem iPhone. Ein Häkchen-Punkt ≈ eine Claude-Code-Aufgabe.

## M0 – Grundgerüst

- [x] Vite + TypeScript + Three.js + Vitest aufsetzen, Ordnerstruktur laut TECH.md
- [x] GitHub-Actions-Deploy auf GitHub Pages
- [x] PWA: Manifest, Icons (Platzhalter), Hochformat, Vollbild, Safe Areas
- [x] Leere Szene mit drehendem Board-Platzhalter, Debug-Anzeige (`?debug=1`)
- [x] `tuning.ts` und `palette.ts` mit allen Werten aus GAME_DESIGN.md

**Fertig, wenn:** Die URL öffnet sich auf dem iPhone, lässt sich zum Homescreen hinzufügen und startet im Vollbild mit 60 fps.

## M1 – Fahren

- [x] Endlose graue Fahrbahn mit Segment-Recycling, 3 Spuren
- [x] Gesten-Erkennung + Tests
- [x] Spurwechsel mit Schräglage, Sprung, schnelle Landung
- [x] Kamera: folgt, Sichtfeld wächst mit Tempo, Zittern ab 35 m/s
- [x] Tempo-Kurve, Speedlines, Platzhalter-Düsen-Partikel
- [x] Einfache Test-Hindernisse (`low`, `wall`, `gap`) + Kollision + Crash-Tumble

**Fertig, wenn:** Fahren und Ausweichen macht schon ohne Grafik 2 Minuten lang Spaß.

## M2 – Dimensionssprung

- [ ] `DimensionSystem`: Tippen wechselt, Cooldown, Kollision pro Dimension
- [ ] Toon-Material mit Dimensions-Patch, Welle über die Welt
- [ ] Ghost-Umrisse der anderen Dimension
- [ ] `riftwall`, Risse auf der Fahrbahn als Ankündigung
- [ ] Perfect Shift (Zeitfenster, Mini-Zeitlupe, Kamera-Ruck) + Rettung in letzter Sekunde
- [ ] Düsenfarbe wechselt mit der Dimension
- [ ] Tests für Cooldown, Perfect-Fenster, Rettung

**Fertig, wenn:** Man versteht ohne Erklärung, wann man tippen muss, und will freiwillig hin- und herspringen.

## M3 – Chunks & Kollaps

- [ ] Chunk-Format, `ChunkLibrary`, `Spawner` mit Beat-Platzierung
- [ ] Fairness-Test laut TECH.md (Build schlägt bei unfairen Chunks fehl)
- [ ] 12 Chunks für die Kürbis-Nacht (Stufe 1–4) als Graubox
- [ ] Schwierigkeitskurve
- [ ] Kollaps: Abstandsleiste, Erholung, Crash-Strafe, Kollaps-Wand sichtbar
- [ ] Game-Over-Screen mit „Nochmal“ (1 Tipp), Rekord speichern
- [ ] Debug-Parameter `chunk`, `god`, `speed`, `slow`

**Fertig, wenn:** Ein kompletter Run läuft endlos, fühlt sich fair an, und man drückt freiwillig „Nochmal“.

## M4 – Musik, Beat & Boost

- [ ] `BeatClock` als Zeitquelle für Spawner und Perfect-Fenster
- [ ] Song der Kürbis-Nacht in Version A und B, Crossfade beim Sprung
- [ ] Riser vor Riss-Wänden
- [ ] Soundeffekte (Düse, Sprung, Whoosh, Perfect, Crash, Grind, Splitter, Kollaps)
- [ ] Kombo-System, Boost-Leiste, Boost zünden (Wischen runter)
- [ ] Tricks in der Luft, Grind auf Rails, Near Miss

**Fertig, wenn:** Gute Runs fühlen sich rhythmisch an – Sprünge landen von selbst auf dem Beat.

## M5 – Look der Kürbis-Nacht (Vertical Slice)

- [ ] Figur + Board aus Primitiven im Comic-Stil, Outline
- [ ] Kürbis-Nacht A und Bonbon-Welt B: Hindernis-Skins, Deko, Fahrbahn
- [ ] Bloom, nasse Fahrbahn, Radial-Blur beim Boost, Farbsaum beim Sprung
- [ ] Parallax-Backdrops (Platzhalter, dann Bilder des Nutzers)
- [ ] Tentakel-Twist mit Schatten-Ankündigung
- [ ] Auto-Qualität, Performance-Budget prüfen

**Fertig, wenn:** Ein Screenshot sieht nach dem Referenz-Reel aus, und es läuft flüssig auf dem iPhone. → **Freunde testen lassen.**

## M6 – Weitere Welten

- [ ] Weltwechsel: Portal, Tunnel-Sequenz, Atempause-Chunk
- [ ] Pixel-Reich (A/B, Twist, Song, 12 Chunks)
- [ ] Kipp-Wüste (A/B, Roll-Twist, Song, 12 Chunks)
- [ ] Nexus-Modus nach der letzten Welt
- [ ] 10 weltneutrale Chunks
- [ ] Boss-Jagd pro Welt

**Fertig, wenn:** Ein guter Spieler sieht in einem Run alle drei Welten, und jede fühlt sich anders an.

## M7 – Drumherum

- [ ] Startbildschirm mit Figur vor dem Portal, entdeckte Welten
- [ ] Tutorial im ersten Run
- [ ] Splitter, Garage mit 6 Boards
- [ ] Einstellungen (Lautstärke, Lichtblitze, Kamerazittern, Qualität)
- [ ] Pause bei App-Wechsel

## M8 – Feinschliff

- [ ] Balancing mit echten Test-Runs (Werte in `tuning.ts`)
- [ ] Ladezeit < 3 s, Download < 6 MB
- [ ] Richtiges App-Icon und Startbild
- [ ] Bugs aus Freundes-Tests

## Später (nicht Version 1)

- Echte App im App Store per Capacitor (braucht einen Mac oder Cloud-Build-Dienst und den Apple-Developer-Account für 99 $/Jahr) – bringt Haptik/Vibration und App-Store-Präsenz.
- Weitere Welten: Riesenküche, Neon-Beat-City.
- Täglicher Run mit fester Strecke für alle, Online-Bestenliste.

## Entscheidungen

- 19.12.2026: Handy (iPhone), Hochformat, Web-App mit Three.js statt Godot – weil komplett am Handy mit Claude Code gebaut und getestet wird.
- 19.12.2026: 3 Spuren mit Wischen statt freiem Lenken – präziser mit einem Daumen, Chunks automatisch prüfbar.
- 19.12.2026: Dimensionssprung = Tippen; keine Dimension dauerhaft sicher (Riss-Wände erzwingen Wechsel).
- 19.12.2026: Endlos-Run mit Weltwechsel alle ~60 s; Scheitern über den Kollaps statt Sofort-Tod.
- 19.12.2026: Musik prozedural mit Tone.js, 150 BPM, je Welt Version A/B.
- 19.12.2026: `@types/three` als Dev-Abhängigkeit ergänzt – nur Typen für TypeScript, kein Code im Download.
- 19.12.2026: Platzhalter-Icons werden per `scripts/make-icons.mjs` im Code erzeugt (Portal-Ring orange→cyan).
- 19.12.2026: Pause bei App-Wechsel (Loop stoppt) schon in M0 eingebaut, weil trivial.
- 19.12.2026: Hochformat-Kamera: Sichtfeld öffnet sich automatisch so weit, dass alle 3 Spuren am Board sichtbar sind (`camera.minVisibleWidth`); 62°→78° gilt als Mindestwert + Tempo-Zuschlag.
- 19.12.2026: M1 nutzt einen vorläufigen Zufalls-Spawner (`TestSpawner`), Tempo steigt bis M3 stufenlos (0,6 m/s pro 6,4 s). Wird in M3 durch Chunks ersetzt.
- 19.12.2026: Wischen links/rechts in der Luft wechselt vorerst die Spur (Tricks kommen in M4).
- 19.12.2026: Hindernisse ignorieren den Nebel, damit sie schon von Weitem pink-rot leuchten.
- 19.12.2026: Pfeiltasten/Leertaste als Desktop-Ersatz für Gesten (nur zum Entwickeln).
- 19.12.2026: Referenzbilder des Nutzers liegen in `docs/reference/` (nicht im Download).

## Offene Fragen

- [ ] Name und Aussehen der Figur (Arbeitsidee: multiversaler Kurier mit Brille und Hoodie)
- [ ] Endgültiger Spielname (Arbeitstitel „Portal Surfer“)
- [ ] Tricks (M4): Wechselt Wischen in der Luft weiterhin die Spur und dreht zusätzlich, oder nur Drehung ohne Spurwechsel?
- [ ] Backdrop-Bilder: erstellt der Nutzer mit ChatGPT/Gemini (2–3 Ebenen pro Dimension, freigestellt, Hochformat)
