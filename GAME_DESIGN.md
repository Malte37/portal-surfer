# Portal Surfer – Game Design

Stand: 19.12.2026 (Sprung/Tricks nach erstem Handy-Test angepasst) · Alle Zahlen sind Startwerte fürs Balancing und liegen in `src/config/tuning.ts`.

## 1. Pitch

Du rast auf einem Jet-Board durch absurde Paralleluniversen. Jede Welt existiert doppelt – Dimension A und Dimension B –, und du musst ständig zwischen beiden springen, um zu überleben. Hinter dir zerfällt das Multiversum. Ein Run dauert 1–5 Minuten: perfekt für zwischendurch.

**Designsäulen** (jede Idee muss mindestens eine stärken):

1. **Speed fühlt sich brutal an** – Düsen, Kamera, Sound, Effekte.
2. **Jede Welt ist ein Konzept** – eine Idee pro Universum, sofort verständlich.
3. **Nur zwei Mechaniken** – Surfen + Dimensionssprung, perfekt verzahnt.
4. **Mit einem Daumen spielbar** – Hochformat, in der Bahn, in der Pause.

## 2. Plattform

- iPhone, **Hochformat**, Web-App (PWA) – zum Homescreen hinzufügbar, startet im Vollbild.
- Später optional als echte App im App Store (siehe ROADMAP „Später“).

## 3. Steuerung (ein Daumen)

| Geste | Aktion |
| --- | --- |
| Wischen links / rechts | Spur wechseln (3 Spuren) |
| Wischen hoch | Sprung · in der Luft: **Kickflip** (Brett dreht sich unter der Figur) |
| Wischen runter | Boost zünden (wenn Leiste voll) · in der Luft: schnelle Landung |
| **Tippen** (irgendwo) | **Dimensionssprung** |
| Wischen links/rechts in der Luft | Spurwechsel **und** Trick (Drehung) |

Grinden passiert automatisch, wenn man auf einer Rail landet oder in der Luft in ihre Spur wechselt. **Rails sind massiv:** wer am Boden dagegen fährt, crasht – man muss draufspringen.

Warum Spuren statt freiem Lenken: Auf dem Handy mit einem Daumen präziser, fairer, und Chunks lassen sich exakt designen und automatisch prüfen. Das Board gleitet trotzdem weich mit Schräglage zwischen den Spuren („carven“), damit es sich nach Surfen anfühlt.

## 4. Mechanik 1: Surfen

- **Tempo:** Start 18 m/s, steigt pro Chunk um 0,6 m/s und pro Runde um 4 m/s, Maximum 44 m/s.
- **Spurwechsel:** 0,15 s, Board neigt sich bis 25°.
- **Sprung:** 0,7 s Luftzeit, 2,4 m hoch (knackig), mit Salto-Animation; überspringt niedrige Hindernisse und kurze Lücken (≤ 1 Beat). Landung mit Federn und Funken.
- **Tricks:** jede Drehung in der Luft (Schraube = Wischen links/rechts, Kickflip = Wischen hoch) = +Style, +15 % Boost. Mehrere Tricks in einem Sprung: jeder weitere +50 % Style. Tricks müssen cool aussehen und an passenden Stellen kommen (Rampen/Kicker, lange Sprünge). Wer bei der Landung noch dreht, crasht nicht, verliert aber den Trick-Bonus („WACKLIG“).
- **Rampen (Kicker):** Lime-farbener Keil in einer Spur. Wer drüberfährt, hebt automatisch zum großen Sprung ab (1,3 s, 4,6 m) – Zeit für Trick-Ketten, überfliegt lange Lücken und sogar Wände.
- **Grinden:** Rails sind **hoch** (1,1 m) und führen oft über Lücken und Hindernisse – ein Fluchtweg. Aufspringen: Sprung und von oben auf der Rail landen (am Boden dagegen = Crash, gelbe Pfeile warnen). Board steht quer (Boardslide), Funken, Klacken an jedem Pfosten im Achteltakt, Tempo +5 %. Punkte wachsen mit der Dauer, füllen Boost. Wischen links/rechts springt seitlich ab.
- **Seitenwand (Wallride):** Ab und zu steht links oder rechts eine Wand neben der Strecke (Halloween: Friedhofsmauer, Süßwelt: Waffel, Pixel: Erdblöcke, Glitch: Neon-Gitter), mit Leuchtpfeilen auf Fahrhöhe. Aus der Randspur nach außen wischen (auch im Sprung) → Board schwingt an die Wand, Kamera neigt sich mit. An der Wand ist man über allen Hindernissen der Straße – nur die Riss-Wand reicht bis dorthin. Wand-Ringe gibt es nur dort. Zur Mitte oder hoch wischen = Absprung zurück in die Randspur; am Wandende automatisch. Punkte pro Sekunde, Bonus „WALLRIDE!“ fürs Dranbleiben bis zum Ende, füllt Boost. Manche Wände gibt es nur in einer Dimension: wer an ihr tippt, fällt runter.
- **Near Miss:** kurz vorher (≤ 0,45 s) aus der Spur einer Wand ausgewichen und knapp daneben vorbei = +10 % Boost.
- **Einblendungen nur für Wichtiges:** Runde, Boost, Perfect ab Kombo ×4, neuer Rekord. Alles andere (Tricks, Grind, Near Miss, Ringe) zeigt nur eine kleine „+Punkte“-Zahl unter dem Score.
- **Boost:** Leiste füllt sich durch Perfect Shifts (+20 %), Tricks (+15 %), Near Misses (+10 %). Ringe +10 %. Voll → Wischen runter (am Boden): 3 s, Tempo ×1,35, Hindernisse werden durchbrochen, über Lücken schwebt man, Kollaps-Abstand +15. Die Musik „droppt“ während des Boosts.
- **Bildaufteilung:** Die Figur sitzt im unteren Drittel, die Straße voraus bleibt frei sichtbar. Hindernisse zum Überspringen sind etwas größer gezeichnet als ihre Trefferfläche.
- **Speed-Gefühl:** Sichtfeld 62° → 78° mit Tempo, leichtes Kamerazittern ab 35 m/s, Speedlines am Rand, Düsenton steigt mit Tempo.

## 5. Mechanik 2: Dimensionssprung

### Grundregel

Jeder Streckenabschnitt existiert in Dimension A (warm) und B (kalt) – gleiche Fahrbahn, andere Hindernisse. **Keine Dimension ist dauerhaft sicher:** Die Gefahr wechselt ständig, wer nicht springt, crasht nach wenigen Sekunden. An jeder einzelnen Stelle ist aber mindestens eine Kombination aus Spur + Dimension frei und rechtzeitig angekündigt.

Erzwungen wird das durch **Riss-Wände**: Hindernisse über alle 3 Spuren, die nur in einer Dimension existieren. Jeder Chunk ab Schwierigkeit 2 enthält mindestens eine.

### Farbidentität

- Dimension A = warm (Orange, Violett, Magenta), Düsen orange.
- Dimension B = kalt (Cyan, Eisblau, Pastell), Düsen cyan.
- Weltübergreifend fest: **Gefahr = pink-rot #FF2E63**, **Boost/Pickups = Lime #B6FF00**, **Rails = Gelb #FFE600**.

### Signale (ohne HUD-Pfeile)

| Abstand | Signal |
| --- | --- |
| Fern (ab ~3 s) | Hindernis der aktuellen Dimension leuchtet pink-rot. Hindernisse der anderen Dimension sind als durchsichtiger Geist-Umriss in deren Farbe sichtbar. |
| Mittel (~1,5 s) | Risse laufen über die Fahrbahn auf das Hindernis zu, Riser in der Musik, Düsen flackern kurz in der anderen Farbe. |
| Nah (Perfect-Fenster) | Der Riss pulsiert hell im Beat, der Bildrand glüht pulsierend in der Zielfarbe. |

**Merkregel für Spieler:** Hindernisse mit Rissen, durch die das Licht der anderen Dimension scheint (Cyan in A, Orange in B), lassen sich per Dimensionswechsel umgehen. Hindernisse ohne Risse existieren in beiden Dimensionen – nur ausweichen. Ab ~1 s vor einem erzwungenen Wechsel glüht der Bildrand in der Zielfarbe.

### Timing

- **Cooldown** zwischen zwei Sprüngen: 0,25 s.
- **Perfect Shift:** Sprung, wenn das nächste Hindernis, das den Wechsel erzwingt, in 0,05–0,40 s erreicht wäre. Belohnung: +20 % Boost, Kombo +1, Kollaps-Abstand +4, Mini-Zeitlupe 0,05 s, Kamera-Ruck.
- **Rettung in letzter Sekunde:** Bei einer Kollision läuft 0,10 s Zeitlupe (Faktor 0,3). Tippt man in dieser Zeit und die andere Dimension ist an der Stelle frei, ist man gerettet (kein Perfect, Kombo bleibt).
- Der Sprung ändert **nie** Position, Tempo oder Spur.

### Effekt beim Sprung

1. Logik wechselt sofort (Kollision gilt ab dem Tippen).
2. Eine Welle breitet sich in 0,2 s vom Board bis zum Horizont aus; innerhalb der Welle sind Farben und Hindernisse schon in der neuen Dimension.
3. Düsenfarbe wechselt, Whoosh-Sound, Musik blendet in 80 ms auf die andere Version um (gleiche Stelle im Song).

### Kombo

Perfect Shifts in Folge erhöhen die Kombo (×1 … ×8). Kombo multipliziert Style-Punkte und hebt das Tempo um bis zu +10 %. Ein Crash oder ein normaler (nicht perfekter) Sprung bei Erzwingung setzt sie zurück; freiwillige Sprünge ohne Hindernis lassen sie unverändert.

## 6. Der Kollaps (Scheitern)

- Hinter dem Spieler zerfällt das Multiversum als Wand aus Glitch und Schwärze. Sichtbar im Rückspiegel-Effekt am unteren Bildrand und als **Abstandsleiste** oben.
- Abstand startet bei 60 (max. 100).
- Erholt sich um +3 pro Sekunde fehlerfreier Fahrt (ab Welt 3: +2, im Nexus: +3).
- **Crash:** −40, Tumble 0,6 s, Tempo auf 50 %, in 1,5 s zurück auf Normal, 1,2 s Unverwundbarkeit (Board blinkt).
- Perfect Shift +4, Boost +15.
- Abstand 0 → der Kollaps verschluckt dich → Run vorbei.
- Faustregel: zwei Crashs kurz hintereinander überlebt man knapp, drei nicht.

## 7. Run-Ablauf

1. **Start:** Split steht im Titelbild und schaut dich an. Nach „Freies Spiel“ reißt hinter ihm die Welt auf (~3,6 s): Er schaut sich um, wird rückwärts hineingezogen, dreht sich im Riss nach vorn und wird mit einem Salto in die gewählte Welt katapultiert – genau bei der Landung setzt die Musik ein. „Nochmal“ und „Neustart“ zeigen nur das Ende davon (~1,4 s). Danach langsames Tempo, ein ruhiger Einstiegs-Chunk.
2. **Runden:** Eine Runde = 8 Abschnitte + Portal-Atempause (~60 s). Ablauf: Einstieg (leicht) → Aufbau (Riser) → Höhepunkt (schwer, volle Musik) → Portal (Musik-Pause, Ringe, Durchfahrt durch den Riss, 6 Beats) → Atempause-Abschnitt. Nach jedem Portal: schneller (+3,5 m/s), schwerere Abschnitte (ab Runde 2 auch Stufe 5), andere Himmelsfarbe, neue Song-Variation (Runde 1 Strophe, Runde 2 gebrochener Beat mit anderen Akkorden, Runde 3 Finale; danach abwechselnd, ab Runde 4 in höherer Tonart). Die Strecke wird jedes Mal neu gemischt.
3. **Weltwechsel:** Ein riesiger, gezackter **Riss in der Welt** mit glühendem Rand und Scherben. Ablauf: Sog (man wird schneller und hineingezogen) → Eintauchen in den Riss-Raum (wie Lichtgeschwindigkeit, Lichtstreifen in allen Farben plus Weiß) → **Schweben** (gut 1 s fast Stillstand, aus Streifen werden Sterne, Musik dumpf) → der Ausgang reißt auf → **Katapult** in die neue Welt, das Tempo klingt aus. Alles gestochen scharf, keine Unschärfe-Effekte. Dann ein leichter „Atempause“-Chunk.
4. **Spielmodi und Reihenfolge:** Startmenü mit **Freies Spiel** und **Level**. Freies Spiel: Start in einer zufälligen Welt, danach zufällige Reihenfolge (jede Welt einmal pro Durchgang, nie zweimal hintereinander), endlos weiter. Level: nur die gewählte Welt, Runde für Runde schneller, eigener Rekord pro Welt (Nexus: Boss-Level mit Bestzeit und Note statt Punkten). Kommt eine Welt erneut dran, spielt ihr Song eine andere Variation (anderer Song-Teil, später andere Tonart). **Nexus** ist das Finale: im Freien Spiel immer die letzte Welt eines Durchgangs, nie Startwelt, drei Runden am Stück.
5. **Boss-Jagd** (ab Meilenstein 6): einmal pro Welt verfolgt dich zusätzlich die Kreatur der Welt für 1 Chunk.

## 8. Strecke aus Chunks

- Die Strecke besteht aus handgebauten **Chunks** à 16 Beats (bei 150 BPM = 6,4 s).
- Hindernisse werden in **Beats** platziert, nicht in Metern → Erzwingungen und Perfect Shifts landen automatisch im Takt.
- Schwierigkeit 1–5. Auswahl folgt einer Kurve pro Runde: Runde 1 von 1 bis 3 (Anfänger-freundlich), Runde 2 von 2 bis 4, Runde 3 von 2–3 bis 5, ab Runde 4 von 3 bis 5. Nie zwei sehr schwere Chunks nacheinander (Runde 1: Stufe ≥ 4, danach Stufe 5).
- **Luft nach der Riss-Wand:** Nach einem erzwungenen Dimensionswechsel kommt eine Weile keine Gefahr, die in der neuen Dimension gilt (Stufe 1: 2,5 Beats, Stufe 2–3: 2 Beats, Stufe 4–5: 1,5 Beats). Gleichzeitig mit der Riss-Wand andere Hindernisse erst ab Stufe 4. Wird automatisch geprüft.
- Jeder Chunk muss den automatischen **Fairness-Test** bestehen (siehe TECH.md).
- Zielmenge Version 1: 12 Chunks pro Welt + 10 weltneutrale.

### Hindernis-Baukasten

| Typ | Wirkung | Lösung |
| --- | --- | --- |
| `low` | niedrige Barriere, 1 Spur | springen, Spur wechseln oder Dimension wechseln |
| `wall` | hohe Wand, 1 Spur | Spur oder Dimension wechseln |
| `riftwall` | Riss-Wand über alle 3 Spuren | **nur** Dimension wechseln |
| `gap` | Loch in der Fahrbahn, 1–3 Spuren, 1–3 Beats lang | springen (≤ 1 Beat), Spur oder Dimension |
| `mover` | Hindernis, das die Spur wechselt (angekündigt) | Timing |
| `tentacle` | Welt-Twist Kürbis-Nacht: Tentakel ↔ Gummiwurm schlägt quer auf eine Spur, sein Schatten wandert vorher über die Fahrbahn | springen, Spur oder Dimension |
| `rail` | hohe Grind-Rail (massiv: am Boden = Crash) | draufspringen – sicher über Lücken und niedrige Hindernisse |
| `wallride` | Seitenwand links (Spur 0) oder rechts (Spur 2) | aus der Randspur nach außen wischen – sicher über der Straße (außer Riss-Wand) |
| `wagon` | **Zweite Ebene:** Geisterbahn-Waggon ↔ Bonbon-Zug, 1 Spur, 2–10 Beats lang, Dach auf 2 m. Front massiv (Crash). Mit Lime-Rampe vorne fährt man aufs Dach und surft oben weiter (Ringe, Power-ups, Nachbardächer per Spurwechsel). Am Ende fällt man runter. Im Boost/nach Crash wird man hochgehoben. | Rampe nehmen, vom Dach zum Nachbardach wechseln, oder ausweichen |
| `power` | Power-up-Kapsel (siehe unten), gern auf Dächern oder hoch in der Luft | einsammeln |
| `shard` | Splitter: Kristalle aus der anderen Dimension, bewusst **selten** – nur in jedem zweiten Abschnitt eine kleine Gruppe von 4 auf dem bequemsten sicheren Weg | einsammeln (je 5 Punkte × Kombo, etwas Boost) |
| `boostring` | Boost-Ring: Turbine aus zwei Lime-Bögen mit Pfeilen und Blitz in der Mitte, zerspringt beim Durchfahren. Einzeln gesetzt, nicht gestapelt | +10 % Boost |
| `long` | **Langes Hindernis:** 1–2 Spuren, 7 m lang, schräg gebaut, kein Waggon (nichts zum Rauffahren) | Spur oder Dimension wechseln, daneben bleiben |
| `dancer` | **Tänzer:** lustige Weltfigur, hüpft im Beat zwischen zwei Spuren; 3 Beats vorher bleibt sie auf ihrer Spur | andere Spur oder Dimension |
| `sweep` | Nur Nexus: Der Boss legt seinen Arm quer über alle Spuren | springen |
| `laser` | Nur Nexus: Augenstrahl brennt 1–2 Spuren entlang | andere Spur (Springen hilft nicht) |
| `cut` | Nur Nexus: brennende Linie quer über alle Spuren | springen |
| `wave` | Nur Nexus: Schockwelle über alle Spuren, schneller als die Straße | springen |
| `meteor` | Nur Nexus: geworfene Trümmer auf 1–2 Spuren | andere Spur |
| `strike` | Nur Nexus: Konter-Tor auf einer Spur, kein Hindernis | durchfahren (in jeder Höhe) |

**Aussehen-Varianten:** Gleiche Hitbox, verschiedene Optik – niedrig: Kürbisreihe ↔ Zuckerstangen-Hürde, Sarg ↔ Schokoriegel, Knochenzaun ↔ Lakritz-Zaun, Hexenkessel mit Glühschleim ↔ Wackelpudding; Wand: Grabmal ↔ Lebkuchen, Spukschrank mit Augen im Spalt ↔ Riesen-Geschenk, Kürbis-Turm ↔ Macaron-Turm. Gefahrenkante/-zacken in Pink-Rot bleiben immer gleich.

**Lange Hindernisse und Tänzer je Welt (A ↔ B):** Kürbis: Riesensarg ↔ Biskuitrolle, Gespenst ↔ Gummibär · Pixel: Blockhügel ↔ Serverwand, Schleim ↔ Käfer · Uhrwerk: Dampfkessel ↔ verrostet, Aufzieh-Maus ↔ rostig · Spielzeug: Dominosteine ↔ Raupe, Ente mit Sonnenbrille ↔ Kistenmonster · Wüste: Gerippe ↔ Schiffswrack, Kaktus mit Sombrero ↔ Krake · Dschungel: umgestürzter Baum ↔ Goldschlange, Affe mit Banane ↔ goldenes Götzenbild · Nexus: Brandspur des Augenstrahls, Augen-Flatterer.

**Power-ups (aus dem Multiversum):**
- **Zweites Ich** (Cyan, 30 s): Eine Geisterkopie von dir aus einer Parallelwelt fliegt mit. Beim nächsten Crash tauscht ihr – der Crash zählt nicht.
- **Mondsprung** (Hellblau, 10 s): Sprünge 1,6× höher und schwebender – damit kommt man auch ohne Rampe auf Waggondächer.
- **Phasenriss** (Violett/Orange, 7 s): Du bist zwischen den Dimensionen – Hindernisse, die es nur in einer Dimension gibt, sind durchlässig. Nur Hindernisse in beiden Dimensionen zählen.

**Abwechslung (Pflicht, automatisch geprüft):** Keine Spur darf sich nur mit Dimensionssprüngen durchfahren lassen – in jeder Chunk-Hälfte (Stufe 1: im ganzen Chunk) muss man auch ausweichen oder springen.

**Strecke:** Optisch kurvig – Abschnitte mit Links-/Rechtskurven und Bergauf-Passagen, Kamera neigt sich mit. Die Spurlogik bleibt gerade.

**Gefahren-Optik:** Löcher sind echte Abgründe mit Tiefe (A: Fels und Sternenleere, B: Torte und Karamell) und leuchtendem Warnrand. Riss-Wände sind eine wirbelnde Membran in der Farbe der Zieldimension, pulsierend im Beat.

Kombinationen, die Spaß machen: Riss-Wand A → Riss-Wand B direkt dahinter (Doppelwechsel) · Lücke in A über alle Spuren, Rail in B (Luftwechsel) · Boost-Ringe abwechselnd in A und B im Beat · Splitter nur in der gefährlicheren Kombination.

## 9. Welten (Version 1)

| Welt | Dimension A | Dimension B | Twist |
| --- | --- | --- | --- |
| **Kürbis-Nacht** | Halloween-Stadt bei Nacht: Riesenkürbisse, schiefe Burgen, Tentakel. Violett #2A0F4A / Orange #FF7B00 | dieselbe Stadt als Bonbon-Welt: Zuckerstangen-Türme, Zuckerguss. Rosa #FFD6F0 / Cyan #7EE8FA | Tentakel schlagen auf eine Spur – vorher wandert ihr Schatten über die Fahrbahn |
| **Pixel-Reich** | bunte Voxel-Welt, Strecke baut sich Block für Block vor dir auf. Grün #3BCE5B / Blau #2D6BFF | zerfallende Glitch-Version, RGB-Versatz, Schwarz/Magenta | Spuren entstehen erst 1 s vor dir bzw. zerfallen hinter dir |
| **Kipp-Wüste** | surreale Wüste, Dünen an Wänden und Decke, riesige Sonne. Orange #FF8A3D / Magenta #E83F9B | dieselbe Wüste geflutet: Lichtstrahlen, Riesenquallen, Blasen. Tiefblau #0B3D91 / Türkis #2EE6D6 | Strecke rollt wie eine Schraube (Kamera rollt mit, Spuren bleiben gleich). Signatur-Hindernis: eine Stein-Wippe kippt jeden Beat; wenn du ankommst, liegt das tiefe Ende auf einer Randspur (drüberspringen), unter dem hohen Ende ist frei (Goldmarke), die Mitte ist immer zu. In B mit Korallen bewachsen |
| **Uhrwerk-Stadt** | glänzende Messing-Stadt, Zahnräder ticken im Takt, Dampf, Pendel. Messing #D9A441 / Nachtblau #1B2A4A | dieselbe Stadt 1000 Jahre später: verrostet, überwuchert, still. Rost #8A3B12 / Moosgrün #4F7A3A | Riesige Zahnräder drehen sich quer durch die Spuren – durch die Lücken im Takt fahren |
| **Spielzeugzimmer** | du bist winzig: Bauklötze, Spielzeugautos, Murmelbahn, Teppich-Landschaft. Primärfarben Rot #E8413C / Gelb #FFC93C / Blau #2F7DE1 | dasselbe Zimmer nachts: Monster unterm Bett, leuchtende Augen im Schatten, Mondlicht. Dunkelblau #141432 / Giftgrün #7CFF4F | Ein Riesen-Flummi hüpft im Beat von Spur zu Spur quer über die Straße und landet genau, wenn du ankommst, in seiner Spur (roter Zielring) – nicht überspringbar, ausweichen. In B ein Monster-Auge |
| **Dschungel-Tempel** | grüner Dschungel, Ruinen, Wasserfälle, Lianen. Smaragd #1F9E5A / Sandstein #D8B26E | derselbe Tempel innen: Gold, Schätze, Fackeln – voller Fallen. Gold #FFC628 / Tiefrot #7A1020 | Fallen: rollende Steinkugeln und Pfeilwände. Signatur-Hindernis: Stachelfalle über alle drei Spuren, Stacheln fahren jeden Beat hoch; wenn du ankommst, sind zwei Spuren mannshoch zu, eine bleibt niedrig (goldener Doppelpfeil nach oben) – dort drüberspringen |
| **Nexus** (Finale) | Leere aus Sternennebel, Sternenglas-Straße, schwebende Bruchstücke aller Welten. Violett #3A1F8A / Cyan #5FF0FF | Supernova: alles verkohlt, geschmolzenes Licht in den Rissen. Gold #FFB63A / Dunkelrot #4A0A10 | Jeder Sprung zeigt Bruchstücke anderer Welten (nur Optik). Signatur-Hindernis Krallenschlag: im Beat stoßen zwei von drei Riesenkrallen zu; eine Spur ist frei (Goldpfeil), in beiden Dimensionen dieselbe; sie steht rechtzeitig vor dem Schlag fest. Endgegner: siehe „Bosskampf“ |

### Bosskampf „Der Verschlinger“

**Ein Kampf am Stück, etwa 3 Minuten, drei Phasen** (je eine Runde, ohne Portal dazwischen). Am Ende jeder Phase kurze Ruhe mit Ringen, dann Gebrüll, Druckwelle und Banner:

| Phase | Tempo | Attacken |
|---|---|---|
| 1 „Erwachen“ | 23–25 m/s | Krallenschlag, Meteore, einfacher Augenstrahl, Armschwung – gut zu lernen |
| 2 „Der Zorn“ | 28–31 m/s | dazu Schockwelle und Feuerlinie |
| 3 „Letzter Kampf“ | 33–36 m/s | dazu der Schlund; alles dicht hintereinander, schwenkender Augenstrahl – fordernd, mit Übung schaffbar |

Steht er danach noch, folgt **„Raserei“** (schneller, seine Treffer zählen mehr, keine Punkte mehr), bis einer fällt.

- **Attacken sind die Hindernisse** – jede wird groß angekündigt und ist fair geprüft:
  - **Krallenschlag:** Krallen aus zwei Spuren, die freie Spur hat den Goldpfeil.
  - **Armschwung:** Arm quer über alle Spuren → springen.
  - **Augenstrahl:** rote Zielspur, dann frisst sich der Strahl die Spur(en) entlang bis zu dir → andere Spur, Springen hilft nicht.
  - **Feuerlinie:** Der Strahl zieht eine brennende Linie quer über die Straße → springen.
  - **Schockwelle:** beide Fäuste gleichzeitig, eine Welle rollt schneller als die Straße an → springen.
  - **Meteore:** Er wirft glühende Weltentrümmer, ein Zielring zeigt die Spur → ausweichen.
  - **Schlund (nur Phase 3):** Er klatscht die Hände zusammen, ein riesiger Geisterkopf mit offenem Maul rast über alle Spuren heran. Er existiert nur in einer Dimension → **tippen**. Der Wirbel im Rachen hat die Farbe der rettenden Dimension. Kommt auch als Doppelbiss (A, dann B).
- **Konter-Tore:** Nach den Attacken steht auf einer Spur ein leuchtender Bogen (links Orange, rechts Türkis, Speer-Zeichen, Lichtsäule), oft auf der riskanteren Spur. Durchfahren = **Split greift selbst an**: Energie sammelt sich in der Hand, die Figur holt sichtbar aus und lässt los. Vier Angriffe im Wechsel: **Speerwurf**, **Klingenwirbel** (Drehung, Sichel im Bogen), **Splitterschwarm** (sieben Kometen), **Riesenfaust** (Haken; ein Riss läuft über die Straße, die Faust trifft ihn von unten). Je länger die Serie, desto größer. Verpassen kostet nichts, der Kampf dauert nur länger. Konter in Serie treffen härter. Alle Tore eines Abschnitts sind auf einem Weg erreichbar (geprüft).
- Nur Konter schaden ihm richtig; Perfects, Ringe und Boost-Durchbrüche ein wenig. Crashs heilen ihn etwas.
- **Panzer:** Lebensleiste mit drei Teilen, einer pro Phase. Ist ein Teil leer, bricht Panzer ab (Zeitlupe, Platten fliegen, glühende Wunden bleiben), der Kollaps weicht.
- **Letzter Schlag:** Er fällt nur im Finale der dritten Phase (oder in der Raserei) durch einen Konter; vorher wankt er. Dann „JETZT!“ und die Tore leuchten golden; der letzte Konter ist ein großer Strahl aus beiden Händen.
- **Wut sichtbar:** Mit Phase und Schaden färben sich Figur und Himmel rot, Flammen lodern um den Kopf, Blitze zucken, er zittert, schlägt schneller zu und kommt näher.
- **Besiegt:** Maske zerreißt, Arme fallen, alle Hindernisse zerbrechen. **Level:** Sieg-Bildschirm mit Kampfzeit, Kontern, Crashs, Note (S/A/B/C) und Bestzeit. **Freies Spiel:** Siegesrunde mit Ringen, dann durchs Portal weiter.
- **Punkte:** Das Nexus-Level hat keinen Punkte-Rekord, sondern Bestzeit und Note. Der Sieg gibt feste 2.500 Punkte (ohne Kombo) – farmen lohnt sich nicht.

Später: Riesenküche (Lava-Zwilling), Neon-Beat-City (stumme Schwarz-Weiß-Version).

## 10. Grafikstil

Vorbild: neonbuntes Comic-Reel (KI-generiert). Umsetzung in Echtzeit:

- Low-Poly-Modelle mit Toon-Shading (2–3 Lichtstufen) und dunkler Outline.
- Leuchtende (emissive) Materialien + Bloom für Düsen, Portale, Hindernisse, Markierungen.
- Nasse, glänzende Fahrbahn (gefakte Spiegelung: gespiegelte, unscharfe Lichtstreifen).
- **Fern-Kulissen als gemalte 2D-Ebenen** (Riesenmonster, Burgen, Himmel) mit Parallax – hier kommen KI-Bilder des Nutzers zum Einsatz.
- Partikel: Düsenstrahl, Funken beim Grinden, Glitch-Splitter beim Kollaps.
- Speedlines, Radial-Blur beim Boost, Farbsaum beim Dimensionssprung.
- **Figur „Split“:** kompakte, bauschige Figur aus zwei Dimensionen – eine Körperhälfte hell, die andere indigo, dazwischen ein leuchtender Zickzack-Riss. Runde Kapuze mit zwei langen, geringelten Zipfeln und Kristallspitzen; statt eines Gesichts ein Portal voller Sterne mit einem türkisen und einem orangen Leuchtauge. Die Augen zeigen Stimmung (ruhig, grimmig, fröhlich, erschrocken, schwindlig). Steppjacke, Handschuhe, Knieflicken, wehender Schal, auf dem Rücken schwebt ein Riss-Kern. Beim Dimensionssprung tauschen die Hälften die Farben.

**Stilregeln („Zwei Lichter, ein Comic“)** – gelten für jede Welt:

1. Schatten tragen einen Hauch vom Licht der anderen Dimension.
2. Nah = kräftig mit Outline, fern = weich im Dunst, ohne dunkle Outline. Der Horizont leuchtet, auch nachts.
3. Himmel mit Comic-Punktraster rund um Mond/Sonne (im Pixel-Reich eckig).
4. Am kräftigsten sind Figur, Hindernisse und Hinweise, die Kulisse bleibt ruhiger.
5. Die Figur hat immer Gegenlicht und hebt sich von der Straße ab.
6. **Ruhige Fahrbahn:** Jede Welt hat einen echten Belag, der zu ihr passt (Kopfsteinpflaster, Kacheln, Metallplatten, Holzbahn, Sandstein, Tempelplatten, Sternenglas). Keine Risse, kein Raster, keine aufgemalten Zeichen.
7. Die Strecke ist nie leer: **Takt-Tore** (eigener Bogen je Welt und Dimension) am Anfang jedes Abschnitts und Kulisse am Rand. Alles harmlos und außerhalb der Fahrspuren.
8. Es zählt das Bild in Bewegung: Strecke, Figur und Hindernisse bleiben immer scharf (Unschärfe beim Boost nur am Rand), nichts flimmert, nichts verdeckt die Kamera.

## 11. Musik & Sound

- Schnelle elektronische Musik, **150 BPM**, prozedural mit Tone.js erzeugt (keine Lizenzprobleme, perfekt synchron).
- Jede Welt hat einen Song in **zwei Versionen** (A/B): gleiche Akkorde und Rhythmus, andere Instrumente. Beispiel Kürbis-Nacht: A = verzerrte Orgel + harter Kick, B = Glockenspiel + Chiptune-Bass.
- Beim Sprung blendet die Musik in 80 ms um, ohne aus dem Takt zu kommen.
- Nexus: spannend, aber mystisch und episch, kein Lärm. Beide Versionen spielen dasselbe Thema: A = Chor, Harfe, Streicher, Horn · B = Kirchenorgel, Chor, Horn, Glocke. **Eigener Spannungsbogen über den ganzen Kampf:** Phase 1 baut auf, Phase 2 steigt mitten im Marsch ein, Phase 3 beginnt im vollen Kampf. Bausteine: Erwachen (nur Herzschlag, Chor, Harfe) → Puls → Marsch → Anlauf mit Wirbel und einem Moment Stille → Kampf (Thema) → **Finale** (einen Ton höher, Galopp-Bass, Trommelfeuer, Thema in Oktaven) → Nachhall. Der Sieg über den Boss knallt mit in die Musik.
- **Lobby** (Startmenü, Umkleide): ruhiger Lo-Fi-Groove im halben Tempo (75 BPM, 51 s, nahtlos): E-Piano, warme Fläche, Kalimba, später Flöte, leise Trommeln. Deutlich leiser als die Spielmusik, blendet beim Start aus.
- Riser vor Riss-Wänden, Drop bei Chaos-Abschnitten.
- Der Song ist ab der ersten Sekunde erkennbar da (kein leiser Vorlauf; Ausnahme Nexus: beginnt bewusst still).
- Song folgt dem Run: pro Runde eigener Song-Teil (andere Akkorde, Melodie, Groove), in jeder Runde Einstieg → Aufbau mit Snare-Wirbel und Riser → Höhepunkt mit Melodie → Pause am Portal.
- Soundeffekte (ebenfalls synthetisch): Düse (Tonhöhe = Tempo), Sprung, Dimensionssprung-Whoosh, Perfect-„Ping“, Crash, Grind-Kratzen, Splitter, Portal, Kollaps-Grollen (lauter, je näher).

## 12. Punkte & Fortschritt

- **Score** = Distanz (m) + Style (Tricks, Grinds, Near Misses, Perfect Shifts) × Kombo.
- **Rekorde:** bester Score, weiteste Distanz, weiteste Welt – lokal gespeichert.
- **Splitter:** werden gesammelt, geben Punkte und etwas Boost und werden gezählt. Zurzeit kauft man damit nichts.
- **Umkleide:** 8 Anzüge (Farben beider Körperhälften, Augen, Schal), 6 Köpfe (Zipfel, Katze, Hörner, Kopfhörer, Hase, Krone), 6 Boards (Form) – **alles von Anfang an frei**. Düsen und Brettkante behalten immer die Farbe der Dimension (Spielsignal), die Trefferfläche ist bei allen Boards gleich.
- Neue Welten erscheinen im Startbildschirm, sobald man sie einmal erreicht hat (Anzeige „entdeckt“).

## 13. Screens

| Screen | Inhalt |
| --- | --- |
| Start | Figur auf schwebendem Board in der Startwelt, „Freies Spiel“, Rekord, Splitter, Knöpfe Welten / Surfer (später Einstellungen) |
| Tutorial (nur erster Run) | 3 Mini-Abschnitte mit Zeitlupe: wischen (Spur), tippen (Dimension), wischen hoch (Sprung). Läuft im echten Spiel, kein separates Menü |
| HUD | oben: Kollaps-Leiste + Distanz · rechts: Kombo · unten: Boost-Leiste. Safe Areas beachten |
| Pause | Pause-Knopf oder bei App-Wechsel automatisch; Weiter (auch: irgendwo tippen) / Neustart / Hauptmenü. Punkte und Splitter zählen auch beim Aufhören |
| Game Over | erscheint < 1 s nach dem Kollaps: Score, Distanz, Welt, Splitter, neuer Rekord? · **großer „Nochmal“-Button** (1 Tipp → sofort neuer Run) |
| Surfer (Umkleide) | Anzug, Kopf, Board: oben die echte Figur (mit dem Finger drehbar), unten Karten. Antippen = anziehen |
| Einstellungen | Musik / Effekte Lautstärke, Lichtblitze reduzieren, Kamerazittern aus, Grafikqualität (Auto / Hoch / Spar) |

## 14. Barrierearm & angenehm

- „Lichtblitze reduzieren“ dämpft Welle, Farbsaum und Perfect-Blitz.
- „Kamerazittern aus“ für Leute, denen schnell übel wird.
- Gefahr ist nicht nur Farbe, sondern auch Form (Zacken, Pulsieren) – farbenblindfreundlich.

## 15. Easter Eggs

Kleine Überraschungen ohne Einfluss auf Punkte, Fairness oder Fortschritt. Das Spiel erklärt sie nicht.

- **Titelbild:** Figur antippen → sie reagiert (Angriffsposen, Salto, schwindlig), nach 10 Tipps Dickkopf-Modus (bleibt bis zum nächsten Mal). Logo 5× antippen → „SURFAL PORTER“.
- **Enten:** Ab und zu surft eine Quietsche-Ente mit Sonnenbrille am Straßenrand. Auf der Randspur daneben vorbei → sie schließt sich an (bis zu drei, „ENTENGANG!“). Bei einem Crash stieben sie davon.
- **Schwindlig:** sehr schnell hintereinander tippen → Spiralaugen.
- **High Five:** im letzten Moment an einem Tänzer vorbei.
- **Gähnen:** Wer drei Konter-Tore hintereinander verpasst, langweilt den Endgegner.

## 16. Nicht in Version 1

Multiplayer, Online-Bestenliste, Accounts, Werbung, In-App-Käufe, Story-Zwischensequenzen, freies Lenken, Controller-Support.
