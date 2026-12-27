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

- [x] `DimensionSystem`: Tippen wechselt, Cooldown, Kollision pro Dimension
- [x] Toon-Material mit Dimensions-Patch, Welle über die Welt (Dimensions-Patch fertig, echtes Toon-Shading in M5)
- [x] Ghost-Umrisse der anderen Dimension
- [x] `riftwall`, Risse auf der Fahrbahn als Ankündigung
- [x] Perfect Shift (Zeitfenster, Mini-Zeitlupe, Kamera-Ruck) + Rettung in letzter Sekunde
- [x] Düsenfarbe wechselt mit der Dimension
- [x] Tests für Cooldown, Perfect-Fenster, Rettung

**Fertig, wenn:** Man versteht ohne Erklärung, wann man tippen muss, und will freiwillig hin- und herspringen.

## M3 – Chunks & Kollaps

- [x] Chunk-Format, `ChunkLibrary`, `Spawner` mit Beat-Platzierung
- [x] Fairness-Test laut TECH.md (Build schlägt bei unfairen Chunks fehl)
- [x] 12 Chunks für die Kürbis-Nacht (Stufe 1–4) als Graubox
- [x] Schwierigkeitskurve
- [x] Kollaps: Abstandsleiste, Erholung, Crash-Strafe, Kollaps-Wand sichtbar
- [x] Game-Over-Screen mit „Nochmal“ (1 Tipp), Rekord speichern
- [x] Debug-Parameter `chunk`, `god`, `speed`, `slow`
- [x] Mehr Hindernis-Vielfalt: `mover`, Rampen/Kicker für große Sprünge, Rails, Ringe, Kombinationen über mehrere Beats (Wunsch nach Handy-Test) – 5 neue Chunks

**Fertig, wenn:** Ein kompletter Run läuft endlos, fühlt sich fair an, und man drückt freiwillig „Nochmal“.

## M4 – Musik, Beat & Boost

- [x] `BeatClock` als Zeitquelle für Spawner und Perfect-Fenster
- [x] Song der Kürbis-Nacht in Version A und B, Crossfade beim Sprung
- [x] Riser vor Riss-Wänden
- [x] Soundeffekte (Düse, Sprung, Whoosh, Perfect, Crash, Kollaps, Grind, Boost, Ringe, Tricks ✓)
- [x] Kombo-System (vorgezogen in M3), Boost-Leiste, Boost zünden (Wischen runter), Musik-Drop beim Boost
- [x] Tricks in der Luft, Grind auf Rails, Near Miss – Trick-Varianten Schraube + Kickflip, Ketten, Rampen-Sprünge (Grab folgt mit der richtigen Figur in M5)
- [x] Runden mit Portal: Schwierigkeit und Tempo steigen, Song-Variation pro Runde, Song-Abschnitte (Einstieg, Aufbau, Höhepunkt, Pause)
- [x] Hohe Rails als Fluchtweg, neuer Grind-Klang, Boardslide-Optik, Funken
- [x] Einblendungen auf Wichtiges reduziert (+Punkte-Zahl statt Popups)

**Fertig, wenn:** Gute Runs fühlen sich rhythmisch an – Sprünge landen von selbst auf dem Beat.

## M5 – Look der Kürbis-Nacht (Vertical Slice)

- [x] Figur + Board aus Primitiven im Comic-Stil, Outline (Kurier mit Hoodie, Leuchtbrille, Kuriertasche; Grab beim großen Sprung)
- [x] Kürbis-Nacht A und Bonbon-Welt B: Hindernis-Skins (je Dimension eigenes Design, Hitbox identisch – Nutzerwunsch), Deko, Fahrbahn
- [x] Bloom, nasse Fahrbahn, Radial-Blur beim Boost, Farbsaum beim Sprung
- [x] Parallax-Backdrops (Platzhalter im Code: Burgen, Riesenkreatur, Mond mit Riss ↔ Bonbon-Berge, Gummi-Krake, Donut-Sonne; Bilder des Nutzers später)
- [x] Tentakel-Twist mit Schatten-Ankündigung (3 neue Abschnitte)
- [x] Strecke nicht nur geradeaus: Kurven und Hügel als Optik (Curved-World-Shader, Spurlogik bleibt gerade)
- [ ] Auto-Qualität, Performance-Budget prüfen (Bloom fällt bei < 50 fps weg; im Test ~55 Draw Calls, ~95k Dreiecke – auf dem iPhone noch prüfen)

**Fertig, wenn:** Ein Screenshot sieht nach dem Referenz-Reel aus, und es läuft flüssig auf dem iPhone. → **Freunde testen lassen.**

## M6 – Weitere Welten

- [x] Weltwechsel: Portal, Tunnel-Sequenz, Atempause-Chunk (läuft am Rundenende; der eigentliche Welt-Tausch kommt mit der zweiten Welt)
- [x] Pixel-Reich (A/B, Twist, Song, 12 Chunks) – Etappe 1 ✓: Look A/B, Kachel-Twist, Weltwechsel im Tunnel; Etappe 2 ✓: 12 eigene Abschnitte + Atempause, Bröckel-Gruben; Etappe 3 ✓: eigener Chiptune-Song „Letztes Leben“
- [x] Seitenwand-Fahren (Wallride) in allen Welten, 4 Abschnitte (Kürbis d2/d3, Pixel d2/d4)
- [x] Kipp-Wüste ↔ Versunkene Wüste (A/B, Roll-Twist, Wippe, Song, 12 Chunks)
  - [x] Etappe 1: Look A/B (Stil 4) – Sandstein-Platten mit Sandrippeln ↔ Meeresboden mit Lichtnetzen; Kakteen ↔ Korallen, Felsen, Seetang, Rippen, Steingesichter, schwebende Felsen, Dünen kopfüber am Himmel, Quallen; Wahrzeichen: gekipptes Stundenglas, Brustkorb über der Straße (B: Walskelett), verdrehter Steinbogen, hängende Riesen-Düne mit Sandfall (B: Blasensäule); Horizont: Tafelberge, Riesensonne ↔ Licht von der Oberfläche, Riesenquallen. Strecke rollt wie eine Schraube (nur Optik, Debug `roll=0`)
  - [x] Etappe 2: Signatur-Hindernis Wippe (Steinplatte kippt jeden Beat, liegt beim Eintreffen mit dem tiefen Ende auf der angesagten Spur: drüberspringen; hohes Ende frei: drunter durch; Mitte immer zu; Goldmarke auf der freien Spur; Debug `seesaw=0`, Fairness) + 12 eigene Abschnitte + Atempause
  - [x] Etappe 3: eigener Song „Lied der Sandschraube“ (Hidschas-Tonleiter; A: gezupfte Laute, Handtrommeln, Rohrflöte, Bordun ↔ B: Glocken, Luftblasen, Walgesang, Walruf)
- [x] Uhrwerk-Stadt ↔ Rost-Ruine (A/B, Zahnrad-Twist, Song, 12 Chunks)
  - [x] Etappe 1: Look A/B (Kulisse, Hindernisse, Waggon, Horizont, Straße, Abgrund, Seitenwand), als 3. Welt im Run
  - [x] Etappe 1b (Feedback „zu wenig spektakulär“): ein Wahrzeichen pro Block (Riesen-Uhrring mit Pendel über der Straße, Zahnrad-Brücke, Riesen-Uhrturm, Rohrwerk mit Riesenrad), alles tickt/schwingt im Beat der Musik, Luftschiffe, Rost-Welt im Abendlicht
  - [x] Etappe 1c: Rost-Ruine mit klarem Konzept – dieselben Häuser gealtert (Rostfahnen, Fensterhöhlen, Efeu, eingestürzte Dächer), der Riesen-Wächter am Horizont (A: steht, Augen glühen ↔ B: zusammengesunken, Wald auf den Schultern, Wasserfall aus der Brust), goldene Pollen
  - [x] Etappe 2: Zahnrad-Twist (Riesen-Unruh quer über der Straße, Öffnung tickt im Beat L→M→R→M, in B festgerostet; Debug `gear=0`, Fairness) + 12 eigene Abschnitte + Atempause
  - [x] Etappe 3: eigener Song „Das Herz der Uhr“ (A: Spieluhr, Harfe, tickende Uhr, Turmglocke ↔ B: leiernde Kalimba, Abendstreicher, Windspiel)
  - [x] Etappe 3b: Fabrikviertel als zweiter Stadtteil (Gießerei mit glühenden Toren, Schlote mit Rauch, Kran mit pendelnder Kiste, Schienen ↔ überflutete Ruine mit Kanal und Seerosen, umgestürzter Kran, Bäume in den Schloten)
- [x] Spielzeugzimmer ↔ Monster unterm Bett (A/B, Flummi-Twist, Song, 12 Chunks)
  - [x] Etappe 1: Look A/B – Plastik-Rennbahn ↔ Nachtbahn mit Schleim, Bauklötze, Wachsmalstifte, Kreisel (drehen im Beat), Schaukelpferde (schaukeln im Takt), Bücher, Ringe, Spielzeugkiste; Wahrzeichen: Riesen-Bett über der Straße (B: Augen und Klauen darunter), Klotz-Bogen, Kugelbahn-Turm mit Röhrenbrücke, Riesen-Teddy (B: Monster-Teddy); Horizont: Schrank, Regal, Kommode, Fenster mit Sonne ↔ Mond
  - [x] Etappe 2: Flummi-Twist (Riesen-Flummi hüpft im Beat L→M→R→M quer über die Straße und landet beim Eintreffen in seiner Spur; roter Zielring; B: Monster-Auge; Debug `marble=0`, Fairness) + 12 eigene Abschnitte + Atempause
  - [x] Etappe 3: eigener Song „Gute Nacht, Monster“ (A: Xylofon, Spielzeugklavier, Spielorgel, Hüpf-Bass, Sprungfeder ↔ B: Knochen-Xylofon, Theremin, leiernde Spieluhr, Monster-Atem, knarrende Tür)
- [x] Dschungel-Tempel ↔ Goldschatz-Falle (A/B, Fallen-Twist, Song, 12 Chunks)
  - [x] Look A/B (Stil 5): bemooste Tempelplatten, Urwaldriesen, Farne, Ruinen, Wächterköpfe ↔ Schatzkammer mit Säulen, Münzbergen, Truhen; Wahrzeichen: Wasserfall ↔ flüssiges Gold, Tempeltor ↔ Goldtor mit Klingenpendeln, Wurzelbogen ↔ Goldschlange, Stufenpyramide ↔ Schatzberg mit Idol
  - [x] Signatur-Hindernis Stachelfalle (Stacheln fahren jeden Beat hoch, eine Spur bleibt niedrig: dort springen; Debug `trap=0`, Fairness) + rollende Kugel + 12 eigene Abschnitte + Atempause
  - [x] Song „Der Fluch des Goldes“ (150 BPM, 3 Teile)
- [x] Welten-Menü: Knopf „WELTEN“ im Titel öffnet eine Bibliothek mit Portal-Karten (A ↔ B-Name, Rekord), kommende Welten als verschlossene Portale
- [x] Uhrwerk-Song überarbeitet (Feedback „zu monoton“): Spieluhr-Ostinato von Anfang an, Hook mit Glas-Lead, Säge-Bass, treibender Beat, Aufzieh-Ratschen vor dem Höhepunkt
- [x] Startmenü: Freies Spiel (zufällige Startwelt und Reihenfolge) + Level-Auswahl pro Welt mit eigenem Rekord; Song-Variation pro Besuch
- [x] Wahrzeichen für Kürbis-Nacht (Spukvilla ↔ Lebkuchen-Schloss, Spinnennetz-Bogen ↔ Zuckerstangen-Herz) und Pixel-Reich (Pixel-Burg ↔ zerfallende Neon-Burg, Insel-Brücke mit Wasserfall ↔ Datenbrücke)
- [x] Nexus ↔ Supernova: 7. Welt als Finale mit Endgegner
  - [x] Look A/B (Stil 6): Sternenglas-Straße über der Leere ↔ Basalt mit geschmolzenen Rissen; schwebende Bruchstücke aller sechs Welten (A und B zeigen an derselben Stelle verschiedene Welten); Wahrzeichen: zerbrochener Portalring, Riesenschwerter, zerborstener Planet, Riesenketten; am Horizont „Der Verschlinger“ (Auge und Kränze im Beat, Kiefer schnappt)
  - [x] Signatur-Hindernis Krallenschlag (im Beat stoßen zwei von drei Riesenkrallen zu; eine Spur bleibt frei, in A und B dieselbe; Debug `claw=0`, Fairness) + 12 eigene Abschnitte + Atempause
  - [x] Bosskampf mit Lebensleiste (Debug `boss=0`)
  - [x] Song „Der Verschlinger“ (150 BPM, 3 Teile)
  - [x] Boss mit riesigen Armen, drei Attacken (Krallenschlag, Armschwung, Augenstrahl) und Besiegt-Szene
  - [x] Musik mit eigenem Spannungsbogen bis zum Finale
  - [x] Ein Kampf in drei Phasen (≈ 3 Minuten) mit sichtbarer Wut, Panzerbruch, Raserei; Musik steigert sich über alle Phasen
  - [x] Neue Attacken: Augenstrahl auf Spuren, Feuerlinie, Schockwelle, Meteore (Debug `laser=0`, `cut=0`, `wave=0`, `meteor=0`)
  - [x] Konter-Tore mit Lichtspeer (Debug `strike=0`), 24 neue Kampf-Abschnitte
  - [x] Konter führt die Figur selbst aus: vier Arten plus Finalstrahl (Debug `cast=`)
  - [x] Neue Attacke in Phase 3: Schlund (Debug `maw=0`)
  - [x] Figur „Split“ überarbeitet: Kapuze mit Portalgesicht, Riss, Mimik
  - [x] Easter Eggs (Debug `eggs=0`)
  - [x] Sieg-Bildschirm mit Zeit, Note und Bestzeit; keine Punkte-Rekorde mehr im Nexus-Level
- [x] Kamera: Figur im unteren Drittel, Spring-Hindernisse in allen Welten etwas größer gezeichnet
- [x] Figur überarbeitet: „Sternenwanderer“ mit Gesicht, Schal, Umhang und kreisenden Splittern
- [x] Figur „Split“, neue Boost-Ringe, neue Fahrbahnen, viel weniger Splitter
- [x] Lange Hindernisse und tanzende Figuren in allen sieben Welten (Debug `long=0`, `dancer=0`)
- [ ] 10 weltneutrale Chunks
- [ ] Boss-Jagd pro Welt

**Fertig, wenn:** Ein guter Spieler sieht in einem Run alle drei Welten, und jede fühlt sich anders an.

## M7 – Drumherum

- [x] Startanimation: hinter Split reißt die Welt auf, er wird hineingezogen und in die Welt katapultiert
- [x] Weltwechsel als Riss mit Riss-Raum (Sog, Schweben, Katapult)
- [x] Lobby-Musik
- [ ] Startbildschirm: entdeckte Welten
- [ ] Tutorial im ersten Run (Vorstufe da: „TIPPEN!“-Hinweis bei den ersten 3 erzwungenen Wechseln)
- [x] Vorspiel im Takt, das in den Song der Welt führt
- [x] Umkleide „Surfer“: 8 Anzüge, 6 Köpfe, 6 Boards – alles frei
- [ ] Einstellungen (Lautstärke, Lichtblitze, Kamerazittern, Qualität)
- [x] Pause bei App-Wechsel (Pause-Bildschirm, Tippen → Countdown 3-2-1, Pause-Knopf oben links)
- [x] Pause: Neustart und Hauptmenü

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
- 19.12.2026: Wischen links/rechts in der Luft = Spurwechsel + Trick-Drehung (vom Nutzer bestätigt).
- 19.12.2026: Hindernisse ignorieren den Nebel, damit sie schon von Weitem pink-rot leuchten.
- 19.12.2026: Pfeiltasten/Leertaste als Desktop-Ersatz für Gesten (nur zum Entwickeln).
- 19.12.2026: Referenzbilder des Nutzers liegen in `docs/reference/` (nicht im Download).
- 19.12.2026: Sprung nach Handy-Test höher (1,5 → 2,4 m) bei gleicher Luftzeit 0,7 s, plus Salto, Landungs-Federn und Funken (Nutzerwunsch).
- 19.12.2026: Hindernisse wechseln zwischen fest und Geist per Zeitverzögerung je nach Abstand (Welle), statt im Shader – einfacher, gleiche Wirkung.
- 19.12.2026: Zeitlupe bei Kollision nur, wenn die andere Dimension dort frei ist (sonst sofort Crash) – sonst wäre die Zeitlupe eine Falle.
- 19.12.2026: Rettung in letzter Sekunde ignoriert den Cooldown.
- 19.12.2026: Bonbon-Welt B ist hell (Himmelblau/Rosa), Kürbis-Nacht A dunkel – maximaler Kontrast beim Sprung.
- 19.12.2026: Debug: `dim=B` (Start-Dimension), `rift=1` (nur Riss-Wände zum Üben; mit den Chunks in M3 wieder entfernt, stattdessen `chunk=<id>`).
- 19.12.2026: Bildsprache nach Handy-Test: Hindernisse, die man per Dimensionswechsel umgeht, haben Risse im Licht der Zieldimension (Cyan in A, Orange in B). Ohne Risse = in beiden Dimensionen, nur ausweichen. Riss-Licht pulsiert im Beat.
- 19.12.2026: „Jetzt tippen“-Signal: Bildrand glüht ab 1 s vor einem Zwang in der Zielfarbe, pulsiert im Perfect-Fenster. Keine Pfeile, passt zu „Signale ohne HUD-Pfeile“.
- 19.12.2026: Löcher als Abgrund mit leuchtenden Rändern und Licht der Zieldimension an der hinteren Innenkante.
- 19.12.2026: Kollaps, Score (Distanz + Style × Kombo), Kombo, Game Over mit „Nochmal“ und Rekord aus M3/M4 vorgezogen – Wunsch nach mehr Sog („direkt nochmal spielen“).
- 19.12.2026: Style-Punkte vorerst: Perfect 100, Rettung 50 (× Kombo). In `tuning.ts`.
- 19.12.2026: Mindestabstand zwischen Hindernissen je Stufe (Stufe 1: 4 Beats … Stufe 5: 1 Beat), im Fairness-Test geprüft – nach Handy-Test „kaum Zeit nach dem Wechsel“.
- 19.12.2026: Riss-Wände sind halbtransparent (Membran mit Leuchtrahmen), damit man dahinter vorausschauen kann.
- 19.12.2026: Löcher bekommen Stachelkanten und blinkende Winkel davor, damit Bodengefahren früh erkennbar sind.
- 19.12.2026: `mover` = Wand, die mit blinkendem Pfeil angekündigt mindestens 1,5 Beats vorher in die Nachbarspur rutscht.
- 19.12.2026: Chunk-Tempo und Kombo-Bonus werden beim Einplanen festgelegt, damit Hindernisse exakt auf dem Beat ankommen. Erster Chunk ab Beat 8, Stufe 1 als Intro.
- 19.12.2026: Beat-Uhr folgt der hörbaren Musikzeit (springt bei > 0,25 s Abweichung, sonst sanftes Nachziehen).
- 19.12.2026: Song „Mitternachts-Kurier“ (d-Moll, 150 BPM): A = dunkler Orgel-/Säge-Sound, B = helles Glockenspiel/Chip. Beide laufen gleichzeitig, Sprung blendet in 80 ms um. Musik baut sich über die ersten 16 Takte und mit der Kombo auf; Kick duckt die Musik (Sidechain).
- 19.12.2026: Soundeffekte ohne Vorlaufzeit (sofort beim Tippen); Perfect-Glocke steigt mit der Kombo. Tone.js wird nachgeladen (eigene Datei, ~80 KB gezippt) – Spiel startet auch ohne Ton.
- 19.12.2026: Hall per Faltung (`Tone.Reverb`, läuft nativ) statt `Freeverb` (JavaScript) – schont den iPhone-Prozessor. Audiofehler werden abgefangen und können das Spiel nie anhalten.
- 19.12.2026: Musik lief auf dem iPhone nicht (Effekte schon) → eigener Taktgeber statt `Tone.Transport`: plant die Noten direkt auf der Audio-Uhr wie die Effekte, setzt nach App-Wechsel an der Spielzeit wieder ein. `?debug=1` zeigt jetzt „Audio …“ mit Zustand und gespielten Musikschritten.
- 19.12.2026: Effekte nach Handy-Test neu: Dimensionswechsel als leises Schimmern (Zweiklang in d-Moll), Spurwechsel als kurzes Luft-„Fwip“ in Stereo zur Seite, Sprung als Düsenstoß mit tiefem Schub, Trick als Wirbel durchs Stereobild.
- 19.12.2026: Wischen hoch in der Luft = Kickflip (zweite Trick-Art neben der Schraube). Brett dreht sich, Figur bleibt – wirkt mit der Platzhalter-Figur am besten; Grab kommt mit der echten Figur.
- 19.12.2026: Rampen schicken automatisch in einen großen Sprung (eigene Schwerkraft, 1,3 s). Im Fairness-Test als 1,0 s Luft modelliert (konservativ); Wände blockieren dort weiterhin, obwohl man im Spiel drüberfliegt.
- 19.12.2026: Near Miss nur, wenn man kurz vorher aus der Spur der Wand gewechselt ist – sonst gäbe es ihn für jede Wand nebenan.
- 19.12.2026: Boost nur am Boden zündbar (Wischen runter in der Luft bleibt schnelle Landung). Nach dem Boost 0,5 s unverwundbar.
- 19.12.2026: Musik bei Kollaps-Nähe (< 35): dumpfer Tiefpass, ohne Melodie/Arpeggien, Herzschlag-Kick. Beim Boost: Drop mit Offbeat-Bass, Akkord-Stichen, Becken.
- 19.12.2026: Nach Handy-Test: Einblendungen nur noch für Runde, Boost, Perfect ab ×4 und neuen Rekord; sonst kleine „+Punkte“-Zahl am Score.
- 19.12.2026: Steigerung über **Runden** statt Weltwechsel (bis weitere Welten da sind): 8 Abschnitte + Portal-Chunk `any_portal`, danach +3,5 m/s, schwerere Kurve, Stufe 5 ab Runde 2, andere Himmelsfarbe (Farbton +0,06). Portal gibt +10 Kollaps-Abstand.
- 19.12.2026: Song-Teile pro Runde (Strophe, Gebrochener Beat, Finale), ab Runde 4 abwechselnd in höherer Tonart (+2/+3/+5 Halbtöne). Musik-Intensität richtet sich nach dem Abschnitt im Run statt nur nach der Zeit; Kombo ≥ 4 hebt im Aufbau eine Stufe.
- 19.12.2026: Rails sind jetzt 1,1 m hoch: nur durch Landung von oben (Fairness-Test kennt den Zustand „auf der Rail“, der Lücken und niedrige Hindernisse ignoriert). Grind-Klang neu als metallisches Singen + Klacken pro Pfosten im Achteltakt.
- 19.12.2026: Debug-Schalter `round=N` springt direkt vor Runde N+1.
- 19.12.2026: M5 in einem Block. Welt-Idee: dieselbe Stadt in zwei Dimensionen, jedes Objekt hat an derselben Stelle ein Gegenstück (Kürbis ↔ Gummibonbon, Grabstein ↔ Keks, Laterne ↔ Lolli, toter Baum ↔ Zuckerwatte, Hexenturm ↔ Zuckerstangen-Turm, Tentakel ↔ Gummiwurm). Die Welle verwandelt die Welt Stück für Stück (Shader blendet pro Pixel aus). Riss-Kristalle leuchten in der Farbe der anderen Dimension.
- 19.12.2026: Hindernis-Skins: Kürbisreihe ↔ Zuckerstangen-Hürde, Grabmal ↔ Lebkuchen-Wand, Riesen-Kürbiskopf ↔ Donut (Mover), Spitzbogen-Tor ↔ Zuckerstangen-Tor mit Regenbogen. Gefahren-Sprache bleibt in beiden: pink-rote Leuchtzacken.
- 19.12.2026: Technik Look: alle Deko-/Skin-Teile in einer Geometrie pro Block (Farbe, Leuchten, Dimension pro Vertex), Toon-Licht in 3 Stufen, Outline als Inverted Hull in derselben Geometrie (keine extra Draw Calls). Eigenes Bloom ohne Zusatzmodul (Viertel- + Achtel-Auflösung).
- 19.12.2026: Tentakel = neuer Hindernistyp `tentacle` (eine Spur, wie `low`: springen oder ausweichen). Schatten ab 75 m, Fall ab 42 m, Aufschlag bei 26 m mit Kamera-Ruck und dumpfem Schlag.
- 19.12.2026: Debug-Schalter `fx=0` (ohne Bloom/Blur) und `bend=0` (ohne Kurven).

- 19.12.2026: Abwechslungs-Regel (`checkVariety`): Keine Spur darf nur mit Dimensionssprüngen durchfahrbar sein – d1 pro Chunk, ab d2 pro Chunk-Hälfte muss man ausweichen/springen. Alle Chunks neu gebaut (+5 neue: d1_lowjump, d1_tentacle, d2_railgap, d3_railhop, d4_railweave).
- 19.12.2026: Rails sind massiv: am Boden dagegen = Crash (gelbe Pfeile davor), man muss draufspringen. Auch in der Fairness-Suche.
- 19.12.2026: Kurven/Hügel in klaren Abschnitten (links, rechts, bergauf, kombiniert, gerade) statt Dauer-Wabern; deutlich stärker, bergab nur wenig (Sicht). Kamera neigt sich mit und schaut in die Kurve.
- 19.12.2026: Grafik-Feinschliff ohne Zusatzkosten: Randlicht in Dimensionsfarbe + Boden-Abdunklung auf Skins, Pflaster mit nassen Steinen, schwebende Glut (A) / Glitzer (B) als ein Draw Call, Farbkorrektur + feines Korn im Endbild.
- 19.12.2026: Gegen Anfangs-Ruckeln: alle Shader beim Start vorkompilieren; Auto-Qualität hat 3 s Schonfrist (Start-Ruckler senken die Auflösung nicht mehr dauerhaft).
- 19.12.2026: Tag-Dimension (B) bekommt weniger Belichtung/Bloom, weiche Schulter gegen ausbrennendes Weiß; Bonbon-Straße und Nebel etwas dunkler.
- 19.12.2026: Zweite Ebene = Waggons (Geisterbahn ↔ Bonbon-Zug) mit Rampe vorne; Front massiv. Boost hebt aufs Dach. Wagen als InstancedMesh (1 Draw Call pro Waggon), Länge wird mit 13-m-Wagen aufgefüllt. Neue Chunks: d1_wagon, d2_rooftop, d3_trainhop, d4_convoy, d5_roofrun.
- 19.12.2026: Hindernis-Varianten: 4× niedrig, 3× Wand, gleiche Hitbox, nebeneinander nie dieselbe.
- 19.12.2026: Power-ups Zweites Ich / Mondsprung / Phasenriss (statt Standard-Magnet o. Ä.), Kapseln als Chunk-Typ `power`, Art wird beim Spawnen zufällig gewählt (nicht die aktive). Kein Ducken (Nutzer-Entscheidung).
- 19.12.2026: Grafik: Lichtkegel der Randlaternen auf der Straße, Bodennebel-Schicht, Lichtstrahlen vom Mond/der Sonne, Comic-Glanzpunkte, rundere Hindernisse. Detailgrad so gewählt, dass auch drei Waggons im Bild unter 150k Dreiecken bleiben.
- 19.12.2026: Kurven: lange Teile (Rails, Fahrbahn, Ränder, Waggons) sind unterteilt, damit sie sich mitbiegen; Biegung endet bei 115 m, damit die Skyline nicht wegfliegt.
- 19.12.2026: Löcher: Shader mit Scheintiefe (A: Felsschichten + Leere mit Sternen, B: Tortenschichten + brodelnder Karamell), ein Loch pro zusammenhängender Spurgruppe. Riss-Wand: wirbelnde Membran in der Farbe der Zieldimension mit Beat-Ringen und Blitzen.
- 19.12.2026: Sichtbarkeit: Abschnitt 3 jeder Runde ist immer ein Waggon-Abschnitt; mehr Power-up-Kapseln in d1–d4. Versionsanzeige auf dem Titelbildschirm (Datum · Commit), damit klar ist, ob das Update geladen wurde.
- 19.12.2026: Dreiecksbudget: Kulisse Detail 0,85, Waggons 0,7, Hindernisse 1,0 (Spitzen ≈ 140k).
- 19.12.2026: Mehr los auf der Strecke: Mindestabstand zwischen Hindernissen gesenkt (d1 2 Beats, d2/d3 1,5, d4/d5 1) und alle Chunks mit zusätzlichen Hindernissen gefüllt (automatisch auf Fairness und Abwechslung geprüft). Chunk-JSONs sind jetzt die Quelle, nicht mehr das Generator-Skript.
- 19.12.2026: Torbögen über der Strecke (jeder zweite Deko-Block): Grabstein-Tor mit Runenlicht ↔ Zuckerstangen-Tor, schlanker Bogen mit Bannern ↔ Lakritzbogen mit Gummi-Girlande. Kulisse-Detail 0,75.
- 19.12.2026: Kamera steigt auf dem Waggondach (und der Rail) voll mit, etwas höher und weiter zurück, damit der Überblick bleibt wie unten.
- 19.12.2026: Figur neu animiert: Beine federn (Hocke je Tempo/Boost/Rail/Landung), Oberkörper mit Hüfte als Drehpunkt, Kopf schaut voraus (auch quer auf der Rail), Arme mit Ellbogen. Lockere Fahrhaltung statt seitlich gestreckter Arme, Mitwippen im Takt, Hineinlehnen beim Spurwechsel, Tuck beim Boost, Balancieren auf der Rail, Arme hoch in der Luft.
- 19.12.2026: Tunnel-Sequenz: Portal-Tor kommt bei Beat 12 des Portal-Abschnitts, dahinter 4 Beats (~1,6 s) Licht-Tunnel (Spirale, Energieringe, Sterne, Licht am Ende), Kamera weiter und pendelnd, Radial-Unschärfe; Rundenwechsel beim Austritt. Danach immer der Atempause-Chunk `pumpkin_breather` (Ringe + 3 leichte Hindernisse, von der Abwechslungsregel ausgenommen).
- 19.12.2026: Auto-Pause statt sofortigem Weiterlaufen nach App-Wechsel; Musik bleibt bis zum Ende des Countdowns stumm.
- 19.12.2026: Surfen: Brett pendelt dezent von Kante zu Kante (Carven, Tempo-abhängig), Hüfte und Arme gehen mit, Kopf hält dagegen; im Tunnel lässige Show-Haltung (Arm raus wie an einer Welle).

- 19.12.2026: Dimensionssprung spektakulär: Riss-Kugel (Waben-Gitter, Blitze), Boden-Welle, Splitter der alten Welt, Bildschirm-Schockwelle mit Farbumkehr, FOV-Stoß. Randblitz dafür dezenter.
- 19.12.2026: Kulisse entsättigt/abgedunkelt (scenerySat 0.6, sceneryDim 0.72), Hindernisse bekommen weiche Bodenschatten – bessere Lesbarkeit.
- 19.12.2026: Top-HUD ruhiger: Score/Kollaps bleiben prominent, Meter, Combo, Power-Anzeige und „RUNDE N“ kleiner.
- 20.12.2026: Welt-System: jede Welt liefert ihre Skins (Kulisse, Hindernisse, Waggons, Horizont) und einen Shader-Stil; der Tausch passiert beim Eintritt in den Tunnel (unsichtbar). Reihenfolge vorerst Kürbis-Nacht ↔ Pixel-Reich im Wechsel, bis die Kipp-Wüste kommt. Geometrie der anderen Welt wird auf dem Startbildschirm vorgebaut.
- 20.12.2026: Pixel-Reich-Twist: Fahrbahn-Kacheln steigen ab 60 m vor dir einzeln aus der Tiefe auf (spätestens bei ~30 m komplett, ≈ 1,5 s) und zerfallen hinter dir. Glitch-Dimension: schwarzes Kachelraster mit Neon-Fugen, Teile der Kulisse zucken.
- 20.12.2026: Pixel-Reich leiht sich vorerst die Kürbis-Abschnitte (eigene Atempause); eigene Abschnitte und Song folgen in den nächsten Etappen.
- 20.12.2026: Pixel-Reich hat jetzt 12 eigene Abschnitte (je 3 × Stufe 2–5, da es erst ab Runde 2 drankommt): Treppe, Bröckel-Gruben, Lore, Tetris, Glitch (B-lastig), Zug-Hüpfen, Schlangen, Datenstrom (Rail über Grube), Schachbrett, Überlauf, Systemabsturz (Riss-Wände im Takt), Highscore (Dach-Route). Keine geliehenen Abschnitte mehr.
- 20.12.2026: Bröckel-Gruben (nur Optik, Pixel-Reich): Über einer Grube liegen bis ~1,5 s vorher noch Kacheln mit pulsierenden roten Rissen, dann brechen sie Kachel für Kachel weg. Kanten-Zacken und Warnpfeile sind wie überall von Anfang an sichtbar – fair bleibt es.
- 20.12.2026: Optimierung bei gleicher Optik: Skin-Teile der verdeckten Dimension fallen im Vertex-Shader zusammen statt per discard (iPhone-GPU kann Verdecktes wieder früh verwerfen); alle Bodenschatten in einem Draw Call; 16-Bit-Indizes; Pflaster-Muster läuft jetzt mit der Strecke mit (stand vorher still).
- 20.12.2026: Musik-Start auf dem iPhone: Pegel der Musik-Busse werden hart neu gesetzt, sobald die Audio-Uhr wirklich läuft (vorher kam Musik erst nach dem ersten Dimensionswechsel).
- 20.12.2026: Grind-Rails in Weltfarben (DimColors.rail): Kürbis A orange/lila Spirale, B Zuckerstange, Pixel A Gold-Blöcke, B Cyan/Magenta. Pfeile auf der Fahrbahn bleiben gelb als Spiel-Signal.
- 20.12.2026: Jede Welt hat ihren Song (gleiches Tempo 150 BPM, damit der Takt der Abschnitte bleibt). Die Song-Variation richtet sich nach dem wievielten Besuch der Welt. Songs können eine leise Strophe (Einstieg, Aufbau, Portal-Pause, mit Melodie) und einen Refrain (Höhepunkt) haben.
- 20.12.2026: Pixel-Song „Letztes Leben“ (C-Dur mit Moll-Schatten): Teil 1 sehnsüchtig (Royal-Road-Refrain), Teil 2 dramatisch (andalusische Kadenz), Teil 3 Hymne. A = 8-Bit (Dreieck-Bass, Puls-Lead mit Echo), B = Glitch (verzerrte Säge, verstimmtes Lead mit Stottern).
- 20.12.2026: Seitenwand: Fairness-Prüfung kennt das Wandfahren (an der Wand nur die Riss-Wand gefährlich; Abspringen landet sofort in der Randspur – konservativ). Wand-Ringe ohne Innenscheibe (Draw Calls). Hinweis „AN DIE WAND“ in den ersten Runs. Debug: `wallride=0`.
- 20.12.2026: Nutzer wünscht drei weitere Welten zusätzlich zur Kipp-Wüste: Uhrwerk ↔ Rost, Spielzeugzimmer ↔ Monster, Dschungel-Tempel ↔ Goldschatz-Falle (in GAME_DESIGN.md eingetragen).
- 20.12.2026: Balancing: Runde 1 nur Stufe 1–3 (vorher bis 4), Start-Tempo 18 statt 20 m/s, +4 m/s pro Runde. Neue Fairness-Regel „Luft nach der Riss-Wand“; 24 Abschnitte dafür automatisch umgestellt (Riss-Wand früher oder Hindernis dahinter später/in die alte Dimension), alle weiter lösbar und abwechslungsreich.
- 20.12.2026: Uhrwerk-Stadt ist vorerst Welt 3 (direkt nach dem Pixel-Reich, die Kipp-Wüste kommt später dazwischen). Bis eigene Abschnitte und Song da sind, leiht sie Abschnitte und Song der Kürbis-Nacht. Zahnräder ticken im Shader ruckweise (2,5 Ticks/s) statt per CPU – kostet nichts im Game-Loop. Kulisse hat ein festes Dreiecks-Budget (10k pro Block, Häuser fallen sonst weg).
- 20.12.2026: Welten sollen stärker herausstechen: jede Welt bekommt große Wahrzeichen (ein Set-Piece pro Kulissen-Block) statt nur Kleinkram am Rand. Uhrwerk: Zahnräder und Pendel laufen im Beat der Musik (Shader-Uniform uBeat). Rost-Ruine spielt im Abendlicht (Orange ↔ Moosgrün) statt in grauem Dunst. Über der Strecke hängt nichts tiefer als 8 m (höchster Sprung ≈ 5,5 m).
- 20.12.2026: Nutzer wünscht Level-Menü + freien Modus ohne feste Reihenfolge. Umgesetzt: Freies Spiel mischt die Welten wie einen Kartenstapel (jede einmal pro Durchgang, keine direkte Wiederholung); Level-Modus spielt eine Welt endlos mit eigenem Rekord. Song-Variation richtet sich nach dem wievielten Besuch der Welt.
- 21.12.2026: Zahnrad-Twist: Chunk-Typ `gear` mit genau einer offenen Spur; alle anderen Spuren sind zu – auf jeder Höhe (kein Drüberspringen, nicht auf Waggons/an Seitenwänden). Die Öffnung wird über den Abstand zum Spieler berechnet, steht also beim Eintreffen immer in der offenen Spur, auch wenn sich das Tempo ändert. In der Rost-Dimension steht das Rad still und zeigt die Lösung (Hilfe per Dimensionswechsel). Goldene Pfeile auf der offenen Spur. Rad ohne Umriss-Hülle (≈4k Dreiecke). Uhrwerk leiht keine Kürbis-Abschnitte mehr.
- 21.12.2026: Uhrwerk-Song „Das Herz der Uhr“ (d-Moll, mystische Farben: lydische #11, neapolitanisches Es-Dur, Moll-Subdominante): Teil 1 „Aufziehen“ Halbzeit-Groove, Teil 2 „Unruh“ gebrochener Beat, Teil 3 „Glockenturm“ Hymne. Neuer Instrument-Stil `box`. In B steht die Uhr still: kein Ticken, Melodie eine Oktave tiefer auf Kalimba mit Bandschwankung.
- 21.12.2026: Uhrwerk-Kulisse: 2 von 4 Blöcken sind Fabrikviertel (zu Zahnrad-Brücke und Rohrwerk passend), 2 Altstadt (Uhrring, Riesen-Uhrturm). Kran-Ausleger zeigt von der Straße weg, nichts hängt tiefer als 8 m über der Strecke.
- 21.12.2026: Nutzer-Wunsch: jede neue Welt bekommt ein eigenes Signatur-Hindernis mit Takt-Mechanik (wie das Zahnrad).
- 21.12.2026: Level-Auswahl heißt „WELTEN“ und liegt hinter einem eigenen Knopf (Bibliothek als 2-spaltiges Raster, scrollbar für viele Welten). WorldConfig hat dafür `nameB`; kommende Welten stehen in `UPCOMING_WORLDS`.
- 21.12.2026: Spielzeugzimmer als 4. Welt vor der Kipp-Wüste gebaut (Nutzer: „mach weiter mit der nächsten Welt“). Signatur-Hindernis ist ein hüpfender Flummi statt einer rollenden Murmel: er springt jeden Beat eine Spur weiter und landet genau beim Eintreffen in seiner Spur – lesbarer und im Takt. Blockiert nur diese Spur, auf jeder Höhe (springt höher als jeder Sprung), nicht neben Waggons/Seitenwänden. Roter Zielring 2,5 m vor der Landestelle. Shader-Stil 3 (Fahrbahn, Gruben, Seitenwand); Kreisel und Schaukelpferde nutzen Tick/Pendel des Skin-Shaders (Teile über `pin` auf eine gemeinsame Achse gezwungen).
- 21.12.2026: Spielzeug-Song „Gute Nacht, Monster“: neuer Instrument-Stil `toy` (`Music.stepToy`). G-Dur mit geliehenen Moll-Akkorden (Es, F, As) als „Schatten unterm Bett“; Teil 1 „Spielstunde“, Teil 2 „Unterm Bett“ (e-Moll, schleichender Beat), Teil 3 „Kissenschlacht“ (Finale).
- 21.12.2026: Kipp-Wüste als 5. Welt (Nutzer: „mach weiter mit der Kipp-Wüste“). B heißt „Versunkene Wüste“. Schrauben-Rollen im Vertex-Shader (`bendWorld`, Uniform `uRoll`): alles vor dem Board dreht sich um die Fahrtachse, Winkel = Stärke × (sin(Phase + Abstand·k) − sin(Phase)), am Board also 0 – Spuren und Kollision bleiben gerade. Phase läuft mit der Strecke, Kamera rollt 35 % mit, Himmel kippt passend. Werte in `tuning.roll` (±0,42 rad, 150 m pro Welle), blendet beim Weltwechsel weich ein/aus.
- 21.12.2026: Signatur-Hindernis der Wüste ist eine Wippe statt Sandfall/Rollstein: sie kippt jeden Beat (Takt sichtbar), beim Eintreffen liegt das tiefe Ende auf der angesagten Spur (0 oder 2) – dort springen, auf der anderen Seite unten durchfahren, Mitte (Sockel) immer zu. Nicht neben Waggons, Rails, Seitenwänden. Debug `seesaw=0` setzt Wand in der Mitte + Hürde auf der tiefen Seite.
- 21.12.2026: Wüsten-Song: neuer Instrument-Stil `desert` (`Music.stepDesert`), Hidschas-Tonleiter (phrygisch-dominant). Teil 1 „Karawane“ (D), Teil 2 „Versunkener Tempel“ (G, ruhiger), Teil 3 „Sandsturm“ (A, Finale). Handtrommeln im Maqsum-Rhythmus; in B werden daraus Luftblasen.
- 21.12.2026: Fahrhinweise deutlich größer: Zahnrad/Wippe zeigen auf der freien Spur eine goldene Lichtsäule, einen großen schwebenden Pfeil nach unten (dunkle Kontur) und 3 große Bodenpfeile; Flummi-Landestelle bekommt roten Ring + schwebendes X + rote Säule. Jeder Hinweis ist ein einziges Mesh (Vertex-Farben mit Alpha), damit das Draw-Call-Budget hält (Spitze 107). Größe in `TUNING.obstacles.guide`.
- 21.12.2026: Bildschärfe: Szene mit 4× MSAA (glatte Kanten) + leichtes Nachschärfen im Abschluss-Pass (`TUNING.render.msaa`, `sharpen`). Beides schaltet die Auto-Qualität bei < 50 fps als Erstes ab, noch vor der Pixel-Ratio.
- 21.12.2026: Uhrwerk-Song v2: Songs können ein `riff` (Ostinato, 16 Schritte) haben – läuft ab Stufe 1 und macht den Song von Anfang an erkennbar. Harmonik jetzt klarer (i–VI–VII–V mit A-Dur, phrygisches Es, Hymne in F).
- 21.12.2026: Einheitlicher Artstil „Zwei Lichter, ein Comic“ (Regeln in `GAME_DESIGN.md` §10): Luftperspektive, Schatten im Licht der anderen Dimension, Punktraster im Himmel, Gegenlicht auf der Figur; Nacht-Horizonte heller, Nebel ab 55 m (seit 22.12. ab 70 m).
- 21.12.2026: Performance: nur noch die sichtbare Dimension wird gezeichnet, Vertexdaten ca. ein Viertel, Himmel zuletzt, Straße mit einfacherem Licht, HUD ohne Layout-Arbeit. Gemessen im Software-Renderer (kein iPhone): Bildzeit rund ein Drittel bis knapp die Hälfte kürzer, je nach Welt.
- 21.12.2026: Ruckler bei Weltwechsel und abgeschaltetem Bloom kamen von spät kompilierten Shadern – Vorwärmen läuft jetzt im richtigen Format, die nächste Welt entsteht während der Fahrt.
- 21.12.2026: Kamera sieht 60 m über die Sichtweite hinaus (`skyMargin`) – Mond und Sonne lagen genau an der Grenze und wurden teils abgeschnitten.
- 22.12.2026: Bild in Bewegung (Nutzerwunsch): Auto-Qualität konnte bisher nur senken (bis auf ein Viertel der Pixel) und tat das auch im Stromsparmodus – jetzt feine Stufen, die zurückkommen. Weniger Dunst, Boost-Unschärfe nur am Rand, Bodenmuster flimmern nicht mehr, gleichmäßigere Bildzeit.
- 22.12.2026: Kamera fuhr beim Ausweichen durch Flummi, Wände und Riesenrad (Bild kurz schwarz) – die versinken bzw. heben sich jetzt direkt hinter der Figur.
- 22.12.2026: Fertige Arbeit geht immer ohne Rückfrage auf `main` (Nutzer).
- 22.12.2026: Unsichtbares Zahnrad (Schaden „aus der Luft“): nachträglich angelegte Pool-Teile hatten das Aussehen der Startwelt. Aussehen wird jetzt bei jedem Einsatz gesetzt; Test `tests/obstacles.test.ts`.
- 22.12.2026: Song ist ab der ersten Sekunde voll da (Auftakt Stufe 3 statt nur Pad). Pegel werden nach dem Start mehrmals auf demselben Weg gesetzt wie beim Dimensionswechsel (iOS).
- 22.12.2026: Strom: Es spielt nur noch die hörbare Instrumentengruppe (Welt + Dimension), seltene Klänge sind nur beim Klingen eingesteckt. Tonlast in Chrome gemessen: 98 % → rund 36 % eines Kerns, im Menü fast null. Bildrate höchstens 60 (auch auf 120-Hz-iPhones), ruhendes Menü 30, Pause zeichnet gar nicht. HUD-Zahlen 10× pro Sekunde.
- 22.12.2026: Stromsparmodus: iOS begrenzt Web-Apps auf 30 Bilder/s, das lässt sich nicht umgehen. Leichte Randunschärfe überbrückt die Sprünge.
- 22.12.2026: Optik: Leuchtspuren der Düsen, Lichtschein des Boards auf der Straße, Licht läuft im Beat den Straßenrand entlang. Bildkosten im Software-Renderer unverändert.
- 22.12.2026: Nach der Pause sprang die Spielzeit um den Countdown vor – Song und Strecke laufen jetzt genau an der Pausenstelle weiter.
- 25.12.2026: Dschungel-Tempel als 6. Welt. Signatur-Hindernis Stachelfalle über alle drei Spuren: zwei Spuren mannshoch, die angesagte bleibt niedrig – hinfahren UND springen. Eigener Hinweis mit Doppelpfeil nach oben (nicht der Pfeil nach unten von Zahnrad/Wippe, der „einfach durchfahren“ heißt), dazu „SPRINGEN!“ bei den ersten 4 Fallen. Nicht neben Waggons, Rails, Seitenwänden.
- 25.12.2026: In der Schatzkammer ist das Gold der Kulisse gedämpft, die rollende Kugel dunkelviolett mit Goldreif – sonst gehen Hindernisse im Gold unter.
- 25.12.2026: Dschungel-Song: Instrument-Stil `jungle` (`Music.stepJungle`): Marimba, Baumtrommeln, Panflöte ↔ Harfe, Pauken, Münzklimpern, Horn, Chor.
- 25.12.2026: Nexus als 7. Welt und Finale: im Freien Spiel immer zuletzt im Durchgang und nie Startwelt, im Menü direkt wählbar.
- 25.12.2026: Bosskampf: Krallenschläge überstehen, Perfects, Ringe und Durchbrechen im Boost schaden dem Boss, ein Crash heilt ihn etwas. Sauber gefahren fällt er nach 6–7 Abschnitten; Sieg = 2500 × Kombo, Kollaps +40, Boost voll. Überlebt er, geht der Kampf im Level-Modus in der nächsten Runde weiter; besiegt erwacht er zäher. Werte in `TUNING.boss`.
- 25.12.2026: Krallen sind oben schmal und kurz, Marken erscheinen erst ab 62 m – sonst verdecken sie den Endgegner und die Strecke.
- 25.12.2026: Nexus-Song: Instrument-Stil `nexus` (`Music.stepNexus`): verzerrte Gitarren im Galopp, Streicher, Blech ↔ Orgel-Toccata, Chor, Glocke; Kriegstrommeln in beiden.
- 26.12.2026: Krallen ohne Tauschpfeile: genau eine freie Spur, 3 Beats vor dem Schlag fest (Nutzer fand die Pfeile unverständlich).
- 26.12.2026: Nexus leichter: weniger Ereignisse je Abschnitt, drei neue leichte Abschnitte, Kollaps erholt sich wie in Welt 1. Fehler behoben: Fehlte einer Welt die gewünschte Schwierigkeit, kam irgendein Abschnitt (auch der schwerste direkt am Start) – jetzt der nächstleichtere.
- 26.12.2026: Gegen leere Strecken: Splitter-Spur, Takt-Tore, Weltenrisse, Punktraster und gemalte Zeichen – nichts davon ist ein Hindernis. Werte in `TUNING.shards` und `TUNING.render`.
- 26.12.2026: Nexus-Musik neu: statt verzerrter Gitarren ein mystisches Orchester mit derselben Melodie wie in B; ein Thema trägt alle drei Teile (ersetzt die Zitate der Welten-Hooks).
- 26.12.2026: iPhone-Vollbild: Meldet iOS die Höhe ohne Statusleiste, nehmen wir die echte Bildschirmhöhe (sonst schwarzer Streifen unten).
- 26.12.2026: Figur heißt „Split“ (Arbeitsname): zwei Körperhälften aus zwei Dimensionen, die beim Sprung die Farben tauschen – das Spielprinzip als Figur.
- 26.12.2026: Boden (Nutzer: „passt nicht“): Weltenrisse, Punktraster und gemalte Zeichen auf der Straße wieder raus, dafür je Welt ein echter Belag. Splitter nur noch in jedem zweiten Abschnitt (je 4 Stück, dafür 5 wert), 38 gestapelte Ringe entfernt.
- 26.12.2026: Neue Hindernis-Typen `long` und `dancer` in allen Welten, `sweep` nur im Nexus. Mehr als die Hälfte der alten Wände (249 → 109) wurde dadurch ersetzt, Fairness-Prüfung kennt alle drei.
- 26.12.2026: Boss-Attacken sind die Hindernisse selbst, kein zweites System: Die Figur richtet sich nach der Strecke, nicht umgekehrt – so bleibt alles fair prüfbar. Ist er besiegt, werden seine Attacken zu normalen Hindernissen.
- 26.12.2026: Boss-Panzer: Schaden ×0,45 bis zum Finale, dann ×2,4. Vorher fiel er bei guter Fahrt schon vor dem Höhepunkt der Musik.
- 26.12.2026: Nexus-Kulisse: Riesenhand am Straßenrand durch Riesenschwerter ersetzt (sah aus wie die echten Boss-Hände), Ketten hängen nicht mehr vor dem Boss.
- 26.12.2026: Bosskampf neu (Wunsch des Nutzers): ein Kampf am Stück in drei Phasen statt Runden mit Portal; ersetzt die alte Panzer-Regel (×0,45/×2,4). Gegenangriff über Konter-Tore, Schwierigkeit „fordernd, aber schaffbar“.
- 26.12.2026: Schaden folgt einer Tempo-Linie (`TUNING.boss.pace…`): Auch perfekte Fahrer brechen den Panzer erst im hinteren Teil der Phase, damit der Sieg mit dem Höhepunkt der Musik zusammenfällt.
- 26.12.2026: Nexus-Punkte: fester Siegbonus, in der Raserei steht der Punktestand still, alter Punkte-Rekord des Nexus-Levels wird gelöscht (war durch Farmen entstanden). Der Rekord im Freien Spiel bleibt.
- 26.12.2026: Alte Nexus-Abschnitte (außer der Atempause) und Waggons im Nexus entfernt: Im Kampf soll jede Gefahr vom Boss kommen.
- 26.12.2026: Figur zurück zum früheren Entwurf (Wunsch des Nutzers): runde Kapuze mit Portalgesicht statt menschlichem Gesicht, dafür Mimik über die Augen.
- 26.12.2026: Hinweise „DURCHS TOR!“ und „AN DIE WAND“ entfernt (Nutzer: selbsterklärend), KONTER-Text nur noch bei jeder fünften Serie.
- 26.12.2026: Der Schlund ist technisch eine Riss-Wand: gleiche faire Regeln, neu sind Ansage, Tempo und Aussehen. Ersetzt die Riss-Wände in Phase 3, dazu zwei neue Abschnitte.
- 26.12.2026: Easter Eggs geben bewusst nichts, damit niemand sie farmen muss.
- 27.12.2026: Musik fehlte manchmal beim Start: Das iPhone erlaubt Ton erst beim Loslassen des Fingers, wir hatten nur beim Aufsetzen freigeschaltet. Jetzt zählen beide, dazu ein Wächter für eingeschlafenen Ton.
- 27.12.2026: Statt der Garage mit 6 Boards gibt es eine Umkleide (Anzug, Kopf, Board) mit niedrigeren Preisen (150–800), damit man schnell etwas davon hat. Alles nur Optik; Düsen und Brettkante bleiben die Farbe der Dimension.
- 27.12.2026: Lobby-Musik wird auf dem Gerät einmal vorgerechnet (kein Download) und läuft dann als fertige Schleife – kostet im Menü kaum Akku. Sie kann erst nach der ersten Berührung starten (Browser-Regel).
- 27.12.2026: Startanimation voll aus dem Menü, Kurzfassung bei „Nochmal“/„Neustart“, damit Wiederholen schnell bleibt.
- 27.12.2026: Aufhören aus der Pause zählt wie ein beendeter Lauf (Rekord, Splitter); im Boss-Level zählt nur der Sieg.
- 27.12.2026: Umkleide komplett gratis (Wunsch des Nutzers), Preise und Kauf wieder entfernt. Ersetzt die Entscheidung mit den Preisen.
- 27.12.2026: Licht-Tunnel ersetzt (Nutzer: „unscharf, billig“): Riss in der Welt, innen bunte Lichtgeschwindigkeit, Tempo schnell → fast Stillstand → Katapult. Portal kommt dafür schon bei Beat 10 statt 12, zwei Boost-Ringe weniger.
- 27.12.2026: Titelbild: die Figur dreht sich nicht mehr im Kreis, sie schaut den Spieler an.
- 27.12.2026: Texte entfernt (Nutzer): BOOST!, großer Power-up-Name (kleiner oben rechts bleibt), WALLRIDE!, KONTER ×N, ER WANKT!, HIGH FIVE!, QUAK!. PERFECT ab ×4 bleibt.
- 27.12.2026: Splitter komplett entfernt (Wunsch des Nutzers): Sammelobjekte, Zähler, Anzeige, Spielstand. Ersetzt alle früheren Splitter-Entscheidungen.
- 27.12.2026: Start war stumm bis zur Landung: jetzt Vorspiel von 9 Schlägen je Welt, Animation liegt auf den Schlägen (Länge gleich geblieben).
- 27.12.2026: Musik schwankte in der Lautstärke (Fehler im Spiel, nicht am Handy; gemessen): Pause vor jedem Weltwechsel bis 13 dB leiser mit Filter-Sprung im Riss, Welten/Dimensionen bis 7 dB verschieden, Vorspiel leise → zu laut, bei Kollaps-Nähe fielen Instrumente weg. Jetzt alles auf gleiche Lautheit eingepegelt, Gefahr nur noch über Filter, Herzschlag und Grollen (ersetzt „ohne Melodie/Arpeggien“).

## Offene Fragen

- [ ] Endgültiger Name der Figur (Arbeitsname „Split“)
- [ ] Endgültiger Spielname (Arbeitstitel „Portal Surfer“)
- [ ] Backdrop-Bilder: erstellt der Nutzer mit ChatGPT/Gemini (2–3 Ebenen pro Dimension, freigestellt, Hochformat)
