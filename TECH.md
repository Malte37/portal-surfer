# Portal Surfer – Technik

## Stack

| Teil | Wahl | Warum |
| --- | --- | --- |
| Sprache | TypeScript (strict) | Fehler fallen beim Build auf, nicht erst auf dem Handy |
| 3D | Three.js | läuft in Safari auf dem iPhone, alles im Code baubar |
| Build | Vite | schnell, einfache Konfiguration |
| Musik/Sound | Tone.js | prozedurale, taktgenaue Musik und Effekte |
| Tests | Vitest | Logik und Fairness-Prüfung ohne Browser |
| App | vite-plugin-pwa | Homescreen-Icon, Vollbild, Offline |
| Hosting | GitHub Pages über GitHub Actions | jeder Push auf `main` ist in ~1 Min. live |

Warum keine Game-Engine (Godot/Unity): Der Nutzer arbeitet nur am iPhone über Claude Code. Eine Web-App lässt sich ohne Editor bauen, automatisch veröffentlichen und sofort auf dem Handy testen.

## Ordnerstruktur

```
src/
  main.ts                 Einstieg, startet Game
  config/
    tuning.ts             ALLE Spielwerte (Tempo, Fenster, Kollaps …)
    palette.ts            feste Farben (Gefahr, Boost, Rail)
    looks.ts              Umkleide: Anzüge, Köpfe, Boards
  core/
    Game.ts               Zustandsmaschine: boot → title → intro → run → dying → gameover/victory
    Intro.ts              Zeitplan der Startanimation (reine Rechnung)
    RiftRide.ts           Fahrplan durch den Riss (reine Rechnung)
    Loop.ts               requestAnimationFrame, Delta-Time, Zeitlupe (timeScale)
    Events.ts             kleiner Event-Bus (crash, shift, perfect, worldChange …)
    Pool.ts               Object-Pools
  input/
    Gestures.ts           Touch → tap / swipeL / swipeR / swipeUp / swipeDown
  player/
    Player.ts             Spur, Sprung, Trick, Grind, Crash, Unverwundbarkeit
    PlayerModel.ts        Figur + Board aus Primitiven
  world/
    Track.ts              Fahrbahn-Segmente, Recycling, Kurven/Roll
    Spawner.ts            Chunks auswählen, Items in Welt setzen
    Gates.ts              Takt-Tore am Abschnittsanfang (Bau je Welt: worlds/gates.ts)
    ChunkLibrary.ts       lädt und indiziert alle Chunks
    BossRig.ts            Endgegner-Figur: Arme, Attacken, Augenstrahl, Besiegt-Szene (nur Optik)
    Boss.ts               Phasen, Leben, Schaden, Wut, Note (reine Logik)
    StrikeGates.ts        Konter-Tore
    Counters.ts           Konterangriffe der Figur: Aufladen, Flug, Einschlag (nur Optik, `impacts` holt sich Game)
    Ducks.ts              Easter Egg: Enten (ein InstancedMesh)
    boostRing.ts          Form der Boost-Ringe
    Collapse.ts           Kollaps-Abstand und Kollaps-Wand
    Collision.ts          Spur/Dimension/Höhe-Prüfung
    worlds/
      WorldConfig.ts      Typ-Definition
      pumpkin.ts pixel.ts desert.ts nexus.ts
      extras.ts           lange Hindernisse und Tänzer aller Welten, Boss-Arm
  dimension/
    DimensionSystem.ts    aktive Dimension, Cooldown, Perfect, Rettung, Welle
  render/
    Renderer.ts           WebGLRenderer, Kamera, Auto-Qualität
    materials.ts          Toon-Material + Dimensions-Shader-Patch, Ghost-Material
    PostFX.ts             MSAA-Szene, Bloom (halbe Auflösung), Radial-Blur, Farbsaum, Nachschärfen
    Rift.ts               Riss zwischen den Welten
    Backdrop.ts           gemalte Parallax-Ebenen
    Particles.ts          Düsen, Funken, Glitch
  audio/
    AudioEngine.ts        Ton freischalten, Wächter, Lautstärken
    Lobby.ts              Menümusik (einmal vorgerechnet, dann Schleife)
    LeadIn.ts             Vorspiel zur Startanimation (je Song vorgerechnet)
    BeatClock.ts          Tone.Transport, aktueller Beat, Zeit bis Beat X
    Music.ts              Songs A/B pro Welt, Crossfade
    Sfx.ts                synthetische Effekte
  ui/
    ui.css  Hud.ts  Screens.ts  Closet.ts   HTML-Overlay über dem Canvas
  save/
    Save.ts               localStorage: Rekorde, Aussehen, Einstellungen
  debug/
    Debug.ts              URL-Parameter, FPS-Anzeige
  content/
    chunks/*.json         alle Chunks
public/
  backdrops/<welt>/*.png  gemalte Hintergrund-Ebenen (vom Nutzer, KI-generiert)
  icons/                  PWA-Icons
tests/
  fairness.test.ts  gestures.test.ts  collapse.test.ts  dimension.test.ts
```

## Koordinaten & Bewegung

- Der Spieler steht fest nahe dem Ursprung (z = 0), die **Welt bewegt sich** auf ihn zu (+z). Verhindert Ungenauigkeit bei langen Runs.
- Spuren: x = −2,2 / 0 / +2,2 m. Fahrbahn y = 0.
- Sichtweite 140 m, Nebel ab 70 m verdeckt das Erscheinen.
- Track-Segmente à 20 m werden recycelt. Roll/Kurven (Kipp-Wüste) als reine Optik: `bendWorld` dreht jeden Vertex vor dem Board um die Fahrtachse (Uniform `uRoll`: Stärke, Phase, Wellenzahl; am Board Winkel 0), Kamera rollt anteilig mit (`rollAt`), Himmel kippt über `uSkyRoll`. Spurlogik bleibt gerade.

## Chunk-Format

```json
{
  "id": "pumpkin_d2_riftdouble",
  "world": "pumpkin",
  "difficulty": 2,
  "beats": 16,
  "items": [
    { "beat": 3,  "type": "riftwall", "dim": "A" },
    { "beat": 4,  "type": "wallride", "dim": "both", "lanes": [0], "length": 6 },
    { "beat": 5,  "type": "ring",     "dim": "both", "lanes": [0], "wall": true },
    { "beat": 5,  "type": "wall",     "dim": "B", "lanes": [0, 1] },
    { "beat": 7,  "type": "riftwall", "dim": "B" },
    { "beat": 8,  "type": "shard",    "dim": "A", "lanes": [2] },
    { "beat": 10, "type": "gap",      "dim": "A", "lanes": [0, 1, 2], "length": 2 },
    { "beat": 10, "type": "rail",     "dim": "B", "lanes": [1], "length": 4 }
  ]
}
```

- `world`: Welt-ID oder `"any"`. `dim`: `"A"`, `"B"` oder `"both"`. `lanes`: fehlt bei `riftwall` (immer alle). `beat` darf halbe Werte haben (z. B. 6.5).
- Position beim Spawnen: `z = −(beatOffset × secondsPerBeat × currentSpeed)`. Das Tempo ändert sich nur an Chunk-Grenzen, damit die Abstände im Takt bleiben.
- Welt-Skins entscheiden, wie ein Typ aussieht (`wall` in der Kürbis-Nacht = Grabstein-Mauer, im Pixel-Reich = Block-Turm).

## Fairness-Prüfung (`tests/fairness.test.ts`)

Für jeden Chunk, simuliert bei **maximalem Tempo** und in Halb-Beat-Schritten:

1. Zustand = (Spur, Dimension, in der Luft?). Start: jeder Zustand erlaubt.
2. Übergänge pro Schritt: Spurwechsel (±1, kostet 0,15 s), Dimensionssprung (Cooldown 0,25 s), Sprung (0,7 s Luft). Aktionen brauchen zusammen ≥ 0,3 s Reaktionsabstand nach dem letzten Zwang.
3. Breitensuche: Es muss mindestens einen Pfad vom Anfang bis zum Ende ohne Kollision geben – **egal in welchem Zustand der vorige Chunk endete** (prüft alle 6 Startzustände am Boden).
4. Ab Schwierigkeit 2: mindestens eine `riftwall`.
5. Beat 0–1: keine Hindernisse (Chunk-Übergang).
6. Kein Zwang, der 2× innerhalb von 0,35 s einen Dimensionswechsel verlangt.
7. Rails sind massiv: am Boden in eine Rail fahren = blockiert (nur von oben aufsetzen).
9. Waggons: zweite Höhenebene im Zustand (`deck`). Rauf nur über die Rampe (am Boden, ohne Spurwechsel, genau am Waggon-Anfang), oben bleibt man, solange in der Spur ein Waggon ist (auch beim Wechsel aufs Nachbardach), danach fällt man 2 Halb-Beats. Oben zählt nur die Riss-Wand. Unter/auf Waggons dürfen keine anderen Hindernisse stehen; Waggons gibt es nur in beiden Dimensionen.
8. Abwechslung (`checkVariety`): Für jede Spur wird geprüft, ob sie **ohne Spurwechsel und Sprung** (nur Dimensionssprünge, Rampen schleudern) durchfahrbar ist – das ist verboten (Stufe 1: ganzer Chunk, ab 2: jede Hälfte). Intro und Portal ausgenommen.

Ein Chunk, der durchfällt, wird nicht ins Spiel geladen (Build schlägt fehl).

## Dimensionssystem

- `DimensionSystem.active: 'A' | 'B'` – gilt für Kollision **sofort** beim Tippen.
- Welle rein optisch: globale Shader-Uniforms `uWaveOrigin` (Spielerposition), `uWaveRadius` (0 → 150 m in 0,2 s), `uFromDim`, `uToDim`.
- `materials.ts` patcht Toon-Materialien über `onBeforeCompile`: Fragment wählt Palette A oder B je nach `distance(worldPos, uWaveOrigin) < uWaveRadius`. Kein zweites Rendern der Szene nötig.
- Dimensionsgebundene Objekte haben ein Attribut/Uniform `dim`. Im Vertex-Shader skaliert/blendet sich das Objekt aus, wenn es in der Welle zur inaktiven Dimension gehört.
- **Ghosts:** Objekte der inaktiven Dimension werden mit einem zweiten, additiven Fresnel-Material (Deckkraft 0,25, Farbe der anderen Dimension) gezeichnet – per `InstancedMesh`, ein Draw Call pro Hindernistyp.
- Perfect-Erkennung: nächstes Item, das in der aktuellen Spur+Dimension kollidieren würde und in der anderen frei ist; Zeit bis Aufprall aus Abstand/Tempo.
- Rettung: Kollision → `Loop.timeScale = 0.3` für 0,1 s Echtzeit; Tippen in dieser Zeit + freie andere Dimension = kein Crash.

## Musik & Beat

- `BeatClock` nutzt `Tone.Transport` (150 BPM) als einzige Zeitquelle für Beats. Spawner und Perfect-Fenster lesen von dort.
- Pro Welt: zwei `Tone.Part`-Spuren mit identischem Pattern, unterschiedlichen Synths; beide laufen immer, `Tone.Gain`-Crossfade 80 ms.
- Rechenzeit: Instrumente hängen in `Rack`s (Song-Stil × Dimension), nur das hörbare ist eingesteckt; Noten des stummen werden gemerkt und beim Wechsel fortgesetzt. Seltene Klänge und Effekte hängen an einem `Gate`. Neue Instrumente immer über `rack(...)`/`Gate` anschließen, nie direkt an die Busse.
- iOS: Audio startet erst nach dem ersten Tippen, und als erlaubt gilt dort erst das **Loslassen** (`pointerup`/`touchend`), nicht `pointerdown`. Deshalb hört `AudioEngine.listen()` auf alle `UNLOCK_EVENTS`; `watch()` wirft einen eingeschlafenen Kontext wieder an, außer in der Pause (`held`). Wenn vorhanden, `navigator.audioSession.type = 'playback'`, damit der Lautlos-Schalter die Musik nicht stumm macht.

## Riss zwischen den Welten

- `core/RiftRide.ts`: Fahrplan in Beats (Sog, Schweben, Katapult). Das Tempo der Welt weicht stark ab, `offset(beat)` ist am Ende aber genau 0: Hindernisse der nächsten Runde bleiben im Takt. Während der Fahrt gesetzte Items werden um `rideOffset` verschoben.
- `render/Rift.ts`: Eingang, Innenraum und Ausgang nutzen denselben Shader (Blickstrahl → Riss-Raum), deshalb keine Naht. Lichtstreifen sind Linien mit Mindestdicke in Bildpunkten (kein Flimmern). Kein Radial-Blur.
- Reihenfolge: feste Welt (≤ 10) → Riss (15, 16) → Figur (20). Innen zeichnet die Kamera nur `RIFT_LAYER` (Figur, Düsen, Licht, Riss), die Welt kostet dann nichts; dort wird sie auch getauscht.

## Startanimation

- Zustand `intro`: `Intro.ts` liefert Weg, Tempo, Höhe und Kamera-Anteil als exakte Funktionen der Zeit; die Optik kommt aus demselben `RiftRide`.
- Im Riss wird die Welt getauscht und die Strecke schon aufgebaut, um den Restweg nach hinten verschoben. Bei der Landung liegt alles genau wie beim Beat 0 eines direkten Starts.
- Schweres Vorbauen (Geometrie, Fairness-Prüfung der Abschnitte) läuft in Häppchen über `prepQueue`; während der Riss aufgeht, kommt die gewählte Welt zuerst dran.

- Vorspiel (`audio/LeadIn.ts`): je Song vorab mit `OfflineAudioContext` gerechnet, unabhängig von Tone.js, darum auch beim allerersten Tippen hörbar. Seine Audio-Uhr treibt die Animation (`Intro.follow`); 0,6 s vor der Landung wird der Song mit `Music.start(…, at)` genau auf die Landung gestellt. Zeiten in `TUNING.intro` immer auf ganzen Schlägen (0,4 s) halten, ein Test prüft das.

- Lautstärke: Welten, Dimensionen, Pause, Riss und Vorspiel sind auf gleiche Lautheit **ab 350 Hz** eingepegelt (`TUNING.music.trim`/`breakLift`, `TUNING.leadIn.level`) – darunter gibt ein Handy-Lautsprecher kaum etwas wieder. Neue Songs genauso einpegeln: Ziel ≈ −21 dB im Höhepunkt, höchstens 3 dB weniger in der Pause.
- Filterfahrten in `Music.ts` immer mit `exponentialRampTo(…, start)` ab der aktuellen Stelle, nie `cancelScheduledValues` + fester Startwert: Das reißt eine laufende Fahrt ab und springt hörbar.

## Figur umziehen

- `PlayerModel.dress(look)` tauscht nur Geometrien; die Zahl und Reihenfolge der Objekte bleibt gleich, weil das Zweite Ich die Figur Teil für Teil kopiert.

## Eingabe

- `touch-action: none` auf dem Canvas, kein Zoom/Scrollen.
- Tipp: Berührung < 180 ms und < 12 px Bewegung.
- Wisch: > 30 px in < 300 ms; Richtung = dominante Achse. Wisch wird schon **während** der Bewegung ausgelöst (sobald 30 px erreicht), nicht erst beim Loslassen.
- Mehrere Finger: jeder Touch wird einzeln ausgewertet (z. B. Daumen wischt, zweiter Finger tippt).
- Tests in `gestures.test.ts` mit synthetischen Touch-Folgen.

## Rendering & Performance

- `WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })`, `pixelRatio = min(devicePixelRatio, 2)`.
- Auto-Qualität (`AutoQuality`): dynamische Auflösung in Stufen (100/90/80/70/60 %, danach ohne Bloom), geht von selbst wieder hoch. Leinwand und Puffer behalten ihre Größe, nur der benutzte Ausschnitt ändert sich (`PostFX.scale`) – kein Stocken beim Umschalten. MSAA und Nachschärfen bleiben immer an. Feste 30 Bilder (iPhone-Stromsparmodus) werden erkannt und senken die Schärfe nicht.
- Bildzeit: `FramePacer` glättet die auf 1 ms gerundeten Safari-Zeitstempel, echte Aussetzer bleiben.
- Feine Boden- und Grubenmuster blenden über die Pixelgröße (`fwidth`) aus, bevor sie flimmern. Neue Muster immer so bauen.
- Hohe Hindernisse versinken hinter dem Board vor der Kamera (`ObstacleField.sinkPassed`), das Riesenrad hebt sich.
- Fahrhinweise (Zahnrad/Wippe gold, Stachelfalle gold mit Pfeil nach oben, Flummi rot) sind je ein zusammengeführtes Mesh mit RGBA-Vertex-Farben (`paintedMerge` in ObstacleField) – 1 Draw Call pro Hinweis.
- Outline per „Inverted Hull“ (zweites Mesh, Rückseiten, schwarz) nur für Figur, Board und große Hindernisse.
- Wiederholte Deko (Kürbisse, Blöcke, Dünen) als `InstancedMesh`.
- Keine Schatten; dunkler Blob-Decal unter dem Board.
- Alle Modelle aus Three.js-Primitiven im Code (Kürbis = gerippte Kugel, Burg = Kegel + Zylinder …). Später austauschbar gegen `.glb`.
- Backdrops: 2–3 Ebenen pro Dimension als PNG (max. 1024 px breit, WebP bevorzugt), auf Billboards in 300–600 m Entfernung mit leichtem Parallax. Bis echte Bilder da sind: prozedurale Farbverläufe + Silhouetten.

## Speicher (localStorage, Schlüssel `portalSurfer.v1`)

```ts
{ bestScore, bestDistance, furthestWorld,   look: { suit, hood, board }, tutorialDone, settings: { music, sfx, reduceFlashes, noShake, quality } }
```

Versioniert; bei unbekannter Version Standardwerte.

## iPhone-/PWA-Besonderheiten

- `manifest`: `display: standalone`, `orientation: portrait`, dunkle `theme_color`.
- Safe Areas: `env(safe-area-inset-*)` im HUD.
- **Kein Vibrieren** im Web auf dem iPhone (Safari unterstützt die Vibration API nicht). Haptik erst mit nativer App (siehe ROADMAP „Später“).
- `visibilitychange` → Pause + Musik stoppen.
- Bei 120-Hz-Geräten nicht auf 60 begrenzen, aber Logik strikt über Delta-Time.

## Deploy

- `.github/workflows/deploy.yml`: bei Push auf `main` → `npm ci`, `npm test`, `npm run build`, Upload nach GitHub Pages.
- `vite.config.ts`: `base: './'`.
- Einmalig im Repo: Settings → Pages → Source „GitHub Actions“.

## Debug

URL-Parameter (z. B. `…/portal-surfer/?debug=1&world=pixel`):

| Parameter | Wirkung |
| --- | --- |
| `debug=1` | FPS, Draw Calls, aktueller Chunk, Beat, Kollaps-Wert |
| `god=1` | keine Crashs |
| `world=<id>` | Start in dieser Welt |
| `intro=0` | ohne Startanimation sofort losfahren |
| `chunk=<id>` | spielt nur diesen Chunk in Schleife (z. B. `chunk=pumpkin_d4_movers`) |
| `speed=<m/s>` | festes Tempo |
| `slow=0.5` | ganze Spielzeit verlangsamt |
| `skipTutorial=1` | Tutorial überspringen |
| `dim=B` | Start in Dimension B |
| `boost=1` | Boost-Leiste startet voll |
| `round=N` | Einstieg zwei Takte vor Runde N+1 (inkl. Portal-Übergang, Song-Teil, Tonart) |
| `fx=0` | ohne Nachbearbeitung (Bloom, Radial-Blur, Farbsaum) |
| `bend=0` | ohne Kurven/Hügel |
| `power=echo\|moon\|phase` | Start mit diesem Power-up, alle Kapseln sind dieses |
| `rift=0` | Riss zwischen den Welten aus (Welt wechselt einfach, keine Startanimation) |
| `autopause=0` | Keine Pause bei App-Wechsel |
| `shiftfx=0` | Spektakulärer Dimensionssprung-Effekt (Riss-Kugel, Splitter, Schockwelle) aus |
| `wallride=0` | Seitenwände (und Wand-Ringe) werden nicht gesetzt |
| `gear=0` | Uhrwerk-Zahnräder werden als normale Wände auf den geschlossenen Spuren gesetzt |
| `marble=0` | Spielzeug-Flummi wird als normale Wand in seiner Landespur gesetzt |
| `roll=0` | Kipp-Wüste: Strecke rollt nicht |
| `seesaw=0` | Wüsten-Wippe wird als Wand in der Mitte + Hürde auf der tiefen Seite gesetzt |
| `trap=0` | Dschungel-Stachelfalle wird als Wände auf den hohen Spuren + Hürde auf der Sprung-Spur gesetzt |
| `claw=0` | Nexus-Krallenschlag wird als Wände gesetzt |
| `leadin=0` | Vorspiel zur Startanimation aus |
| `gates=0` | Keine Takt-Tore |
| `boss=0` | Nexus ohne Endgegner-Leiste und Bosskampf |
| `laser=0`, `meteor=0` | Augenstrahl bzw. Meteore werden als Wände gesetzt |
| `cut=0`, `wave=0` | Feuerlinie bzw. Schockwelle werden als Hürden über alle Spuren gesetzt |
| `strike=0` | Keine Konter-Tore |
| `cast=spear\|blade\|swarm\|fist\|beam` | Konter immer in dieser Art |
| `maw=0` | Schlund wird als normale Riss-Wand gesetzt |
| `eggs=0` | Keine Easter Eggs |
| `sweep=0` | Armschwung wird als niedrige Hürde über alle Spuren gesetzt |
| `long=0` | Lange Hindernisse werden als normale Wand gesetzt |
| `dancer=0` | Tänzer werden als normale Wand gesetzt |

## Run-Ablauf (`src/world/RunPlan.ts`)

Eine Runde = 9 Chunks (8 + Portal-Chunk `any_portal`). Spawner (Schwierigkeit), Spiel (Tempo, Himmelsfarbe) und Musik (`arrangementAt` in `src/audio/levels.ts`: Song-Teil, Tonart, Stufe, Riser, Becken, Pause) rechnen alle aus derselben Einteilung (Nexus: `nexusAt` in `levels.ts` ersetzt Stufen, Schlagzeug und Tonart; `isFinale` gibt den letzten Schlag frei): 2 Takte Vorlauf, dann 4 Takte pro Chunk. Schwierigkeitstabelle pro Runde in `TUNING.spawner.rounds`.

## Look (M5)

- `src/render/skin.ts`: `SkinBuilder` fügt Primitive mit Farbe, Leuchten und Dimension (`aPack` = Leuchten × 100, Dimension 0 = A, 1 = B, 2 = beide) und Wackeln (`aCenter.w`, hier „`aSway`“ genannt) zu einer Geometrie zusammen; Outline als umgedrehte, aufgeblasene Kopie. `skinMaterial('wave'|'A'|'B')` = Toon-Material; Teile der falschen Dimension fallen im Vertex-Shader zu einem Punkt zusammen (entschieden an der Teil-Mitte `aCenter`, bei `wave` je nach Wellenfront) – kein `discard`, damit die iPhone-GPU Verdecktes früh verwerfen kann. Outline optional farbig/leuchtend (Neon-Kanten im Glitch-Reich).
- `src/world/worlds/pumpkinArt.ts`, `pixelArt.ts`: alle Formen einer Welt (Deko-Blöcke, Hindernis-Skins, Waggons, Horizont).
- Welten (`src/world/worlds/index.ts`): `WorldConfig` = Farben je Dimension + `art` (Bauplan) + `style` (Shader-Stil: Fahrbahn, Himmel, Gruben, Teilchen, Glitch-Zucken; 0 = Kürbis, 1 = Pixel, 2 = Uhrwerk, 3 = Spielzeug, 4 = Wüste, 5 = Dschungel, 6 = Nexus; Tick/Pendel im Skin-Shader gilt ab Stil 2). Uhrwerk: Skin-Teile mit `aSway` ±2/±3/±4 ticken ruckweise um ihre Mitte (Achse z/x/y, Vorzeichen = Richtung) – ein Zahnrad muss deshalb aus Teilen mit derselben Mitte bestehen. Ticken läuft im Beat (`skinUniforms.uBeat`, setzt Game jeden Frame). `aSway` 5.x/6.x = Pendel um z/x, Drehpunkt x·16 m über der Teil-Mitte. Nur Nexus: 7.x schwebt, 8.x schnappt im Beat, 9.x pulsiert im Beat; 8.x/9.x hängen an `uBoss` (1 lebt, 0 besiegt). Krallenschlag (`claw`): `lanes` = [frei in A, frei in B], Kollision über `gearLane`/`gearLaneB`, Bewegung in `ObstacleField.updateClaw`. Bosslogik in `src/world/Boss.ts`, Leiste in `Hud.setBoss`. `WorldConfig.boss` = Name und Finale-Regel, `sun` = Mitte des Himmelskörpers. Songs: `style` `organ` (Kürbis), `chip` (Pixel), `box` (Uhrwerk, `Music.stepBox`), `toy` (Spielzeugzimmer, `Music.stepToy`), `desert` (Kipp-Wüste, `Music.stepDesert`). Wippe (`seesaw`, nur Kipp-Wüste): Sockel + Platte, `ObstacleField.updateSeesaw` kippt die Platte jeden Beat über `rotation.z` (Abstands-Phase), beim Eintreffen liegt das tiefe Ende auf `lanes[0]`; Kollisions-Maske = Mitte + tiefe Spur. Zahnrad (`gear`, nur Uhrwerk): ein Mesh, `ObstacleField.updateGear` dreht es über `rotation.z` – Schritt in der Folge L→M→R→M = offene Spur beim Eintreffen minus verbleibende Beats (aus Abstand und Tempo); in B fest. Flummi (`marble`, nur Spielzeugzimmer): gleiche Abstands-Phase, `ObstacleField.updateMarble` setzt x (Spur-Folge) und y (Parabel pro Beat), landet beim Eintreffen in `lanes[0]`. Teile, die gemeinsam drehen/schaukeln, zwingt `pin()` in toyArt per unbenutzter Ecken auf dieselbe Mitte. `Game.setWorld` tauscht beim Tunnel-Eintritt Geometrien und Farben aller Teile; jede Runde spielt in `worldForRound(r)`, der Spawner nimmt die Abschnitte dieser Welt (`borrow` = geliehene Abschnitte, solange eigene fehlen).
- `src/world/BossRig.ts`: Gelenkfigur aus wenigen Teilen (`buildBossParts` in `nexusArt.ts`), Fuß bei z −148. Liest nur die aktiven Hindernisse (`claw`, `sweep`, `long`, `laser`, `cut`, `wave`, `meteor`) und legt seine Bewegung so, dass der Einschlag genau dann kommt, wenn das Hindernis auftaucht (`struck`). Trefferlogik bleibt in `Collision.ts`. Wut kommt als `fury` 0..1 aus `Boss`. Meldet `events` (slams, waves, throws, aims, beams, exploded) an `Game.updateBossRig`. Werte in `TUNING.boss.rig`.
- Konter: `Game.strike` → `PlayerModel.cast(kind)` (Pose, liefert Sekunden bis zum Loslassen) und `Counters.start`; der Angriff startet in `handWorld`, Schaden zählt beim Einschlag. Zeiten in `TUNING.strike.cast`.
- Schlund: `riftwall` mit `maw: true` (nur `phase` 3). Kollision, Fairness und Rettung sind die der Riss-Wand; nur Optik (`mawGeo`) und Anflug (`updateMaw`, `waveFactor`) sind anders.
- Bosskampf: `WorldPlan.bossRound(r)` = wievielte Boss-Runde (0–2 = Phase, danach Raserei), im Freien Spiel verlängert `prolong` um eine Runde, solange er lebt. Der Spawner nimmt über `Spawner.bossRound` nur Abschnitte mit `phase` = 1–3 (Stufen in `TUNING.boss.phases`), nach dem Sieg `nexus_victory`. Lebt er, wenn das `portal`-Item gesetzt würde, fällt das Portal weg und `Game.nextPhase` läuft. `checkStrikes` prüft, dass alle Konter-Tore eines Abschnitts auf einem Weg erreichbar sind. Licht der Attacken: `src/render/bossfx.ts`.
- `src/world/Track.ts`: Stil 1 = jede Kachel ein eigener Block mit `aTile` (Mitte, Zufall); der Vertex-Shader lässt sie ab `TUNING.pixel.buildFar` aufsteigen.
- `src/world/Scenery.ts`: 4 Deko-Varianten à 40 m, recycelt und gespiegelt.
- `src/render/bend.ts`: Curved-World (Versatz = Faktor × Abstand²), `bendMaterial` patcht eingebaute Materialien.
- Vertex-Format kompakt (32 statt 60 Byte): Normalen Int8, Farben Uint8 (als Wurzel gespeichert, im Shader quadriert), `aCenter` Half-Float.
- `skinView`/`skinViews`: gleiche Vertices, eigene Index-Listen je Dimension. Außerhalb der Wellenfront wird nur die sichtbare Dimension gezeichnet, weit weg (`outlineFar`) ohne dunkle Outline. `updateViews()` von Scenery, ObstacleField, PickupField und Backdrop wählt jeden Frame.
- Artstil-Shader (Werte in `tuning.ts`): Luftperspektive (`haze*`), Schatten-Tinte (`ink`, Farbe = `glow` der anderen Dimension), Himmels-Glut mit Punktraster (`skyGlow`, `skyRaster`), Randlicht nur auf gewölbten Flächen, Gegenlicht der Figur (`hero`).
- Himmel wird zuletzt gezeichnet (Tiefe exakt 1.0), damit Verdecktes nichts kostet. Fahrbahn: je Welt-Stil ein eigenes Material, der Stil ist eine Shader-Konstante.
- Vorwärmen: Shader-Varianten hängen vom Ausgabe-Farbraum ab, deshalb immer gegen `Renderer.warmTarget` kompilieren. Die nächste Welt wird während der Fahrt in kleinen Schritten gebaut (`Game.prepNext`).
- `src/render/PostFX.ts`: ohne Bloom läuft das Bild weiter über den Puffer (`bloomOn`), sonst müssten alle Shader neu kompiliert werden. Effekte: Bloom, Radial-Blur (Boost), Farbsaum (Dimensionssprung), Vignette.
- `src/render/Backdrop.ts`: Himmel als Vollbild-Verlauf (Sterne ↔ Wolken) + Horizont-Silhouetten.
