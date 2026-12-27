// Alle Spielwerte an einem Ort. Startwerte laut GAME_DESIGN.md – hier wird balanciert.

export const TUNING = {
  speed: {
    start: 18, // m/s – etwas ruhiger für den Einstieg
    perChunk: 0.6,
    max: 44,
    perWorld: 2, // Basistempo +2 m/s pro Welt
  },
  lanes: {
    x: [-2.2, 0, 2.2] as const, // m
    changeTime: 0.15, // s
    maxTilt: 25, // Grad
  },
  jump: {
    airTime: 0.7, // s
    height: 2.4, // m Scheitelhöhe (knackig: gleiche Luftzeit, mehr Höhe)
    fastLandSpeed: 30, // m/s nach unten bei Wischen runter in der Luft
    maxGapBeats: 1, // springbare Lückenlänge
  },
  trick: {
    boostGain: 0.15,
    spinTime: 0.38, // s für eine 360°-Drehung beim Wischen in der Luft
    flipTime: 0.42, // s für einen Kickflip (Wischen hoch in der Luft)
    /** Fortschritt, ab dem eine Drehung bei der Landung als sauber gilt. */
    cleanLanding: 0.8,
    style: 60, // pro Trick, × Kombo
    chainBonus: 0.5, // jeder weitere Trick im selben Sprung +50 %
  },
  ramp: {
    length: 3.2, // m Rampe
    height: 0.9, // m Kante
    airTime: 1.3, // s großer Sprung
    jumpHeight: 4.6, // m Scheitel über der Kante
  },
  grind: {
    speedBonus: 0.05,
    railHeight: 1.1, // m – hohe Rail: nur durch Aufspringen erreichbar
    stylePerSec: 50,
    growth: 0.5, // Punkte pro Sekunde wachsen mit der Grind-Dauer
    boostPerSec: 0.05,
  },
  wallride: {
    wallX: 4.25, // m – Innenseite der Seitenwand (verdeckt die Randpfosten)
    rideX: 3.95, // m – Board an der Wand
    rideY: 1.5, // m – Höhe an der Wand
    height: 3.4, // m Wandhöhe
    roll: 72, // Grad – Board fast senkrecht an der Wand
    attachTime: 0.2, // s – Rüberschwingen an die Wand
    camRoll: 14, // Grad – Kamera neigt sich mit
    hopVel: 5.5, // m/s – Absprung zurück auf die Straße
    stylePerSec: 120,
    endBonus: 250, // bis zum Wandende drangeblieben
    boostPerSec: 0.08,
    ringY: 1.9, // m Ringmitte an der Wand
    ringX: 3.2, // m
  },
  ring: {
    height: 1.1, // m Ringmitte (Boden-Ring), hoher Ring +2,2 m
    radius: 1.0,
    style: 20,
  },
  nearMiss: {
    boostGain: 0.1,
    /** Spurwechsel aus der Hindernis-Spur höchstens so lange vor dem Vorbeifahren (s). */
    window: 0.45,
    style: 30,
  },
  boost: {
    duration: 3, // s
    speedFactor: 1.35,
    collapseGain: 15,
    fromPerfect: 0.2,
    fromRing: 0.15,
    smashStyle: 25, // durchbrochenes Hindernis
    hintRuns: 3, // so oft erscheint „WISCH RUNTER“ bei voller Leiste
  },
  camera: {
    fovMin: 62,
    fovMax: 78,
    shakeFromSpeed: 35, // m/s
    shakeMax: 0.07, // m bei Höchsttempo
    crashShake: 0.25, // m
    height: 3.95, // m – hoch genug, um über die Figur hinweg auf die Strecke zu schauen
    distance: 5.1, // m hinter dem Board
    lookAhead: 20, // m
    lookHeight: 1.0, // m – Blick eher geradeaus: Figur sitzt im unteren Bilddrittel
    followX: 0.55, // Anteil der Spieler-X, dem die Kamera folgt
    followRate: 8, // 1/s
    floorRate: 5, // 1/s: Kamera folgt der Bodenhöhe (Waggondach)
    floorExtra: 0.25, // Anteil zusätzlicher Höhe pro Meter Boden (Überblick auf dem Dach)
    floorBack: 0.3, // m weiter zurück pro Meter Boden
    /** Hochformat: Sichtfeld so weit öffnen, dass diese Breite (m) am Board sichtbar bleibt. */
    minVisibleWidth: 6.6,
  },
  player: {
    halfLength: 0.7, // m Trefferzone vorne/hinten
    gapLenience: 0.35, // m an jedem Lückenrand verziehen
  },
  obstacles: {
    shadowOpacity: 0.6, // weicher Bodenschatten unter Hindernissen
    width: 1.9, // m pro Spur
    /** Spring-Hindernisse etwas größer zeichnen als ihre Trefferzone (besser zu sehen, nicht schwerer): Breite, Höhe, Tiefe. */
    hurdleLook: [1.05, 1.3, 1.2],
    /** Vorbei an der Figur versinken hohe Hindernisse vor der Kamera: ab/bis (m hinter dem Board), Tiefe (m), Breite um die Kamera (m). */
    sinkFrom: 0.5,
    sinkTo: 3.2,
    sinkDepth: 5,
    sinkWidth: 2.0,
    /** Riesenrad hebt sich stattdessen so weit (m). */
    gearLift: 8,
    lowHeight: 0.6,
    lowDepth: 0.5,
    wallHeight: 3.0,
    wallDepth: 0.6,
    riftHeight: 4.2,
    riftDepth: 0.8,
    /** Tentakel liegt quer über der Spur – wie ein niedriges Hindernis (springen). */
    tentacleDepth: 0.8,
    /** Abstand (m), ab dem der Schatten erscheint, der Tentakel fällt, und wo er aufschlägt. */
    tentacleShadowAt: 75,
    tentacleFallAt: 42,
    tentacleLandAt: 26,
    /** Boss-Attacken (Abstand in m vor dem Board). laser: Zielspur ab, Feuer ab, so schnell frisst es sich durch. */
    laserAimAt: 92,
    laserFireAt: 56,
    laserFlame: 0.7,
    /** cut: Strahl zieht zwischen diesen Abständen eine Feuerlinie quer über die Straße. */
    cutDepth: 0.6,
    cutHeight: 0.85,
    cutAimAt: 84,
    cutFrom: 64,
    cutTo: 48,
    /** wave: läuft so viel schneller als die Straße auf dich zu; ab hier (sichtbarer Abstand) rollt sie los. */
    waveDepth: 0.7,
    waveHeight: 1.0,
    waveFactor: 1.7,
    waveFrom: 78,
    /** Schlund (Riss-Wand der Phase 3): rast wie die Schockwelle heran, ab hier (sichtbarer Abstand) löst er sich vom Endgegner. */
    mawFrom: 128,
    /** meteor: Zielring ab, fliegt ab, schlägt ein bei; Trümmer bleiben als Wand liegen. */
    meteorDepth: 1.4,
    meteorMarkAt: 96,
    meteorFrom: 80,
    meteorLandAt: 36,
    meteorHeight: 2.3,
    /** Zahnrad (Uhrwerk): Tiefe der Hitbox (m), Radius, Achshöhe, Abstand Öffnung–Achse (m). */
    gearDepth: 0.7,
    gearRadius: 9.6,
    gearAxle: 8.2,
    gearSlot: 6.8,
    /** Öffnung tickt im Beat L→M→R→M; Wechsel zwischen diesen Beat-Bruchteilen (steht am Schlag still). */
    gearTickFrom: 0.3,
    gearTickTo: 0.7,
    /** Leuchtmarke in der offenen Spur: so viele m vor dem Rad. */
    gearMarkAhead: 5,
    gearMarkColor: 0xffd36a,
    /** Fahr-Hinweise (Zahnrad, Wippe: gold; Flummi: rot): Höhe des schwebenden Pfeils, Lichtsäule. */
    guide: { signY: 3.6, signScale: 1.4, beamWidth: 1.3, beamHeight: 9, beamStrength: 0.55, fadeFrom: 12, fadeTo: 3 },
    /** Flummi (Spielzeugzimmer): Tiefe der Hitbox (m), Radius, Sprunghöhe pro Beat (m). Landet beim Eintreffen in seiner Spur. */
    marbleDepth: 1.0,
    marbleRadius: 1.05,
    marbleHop: 3.2,
    /** Zielring in der Landespur: so viele m vor dem Flummi (Richtung Spieler). */
    marbleMarkAhead: 2.5,
    /** Wippe (Kipp-Wüste): Tiefe der Hitbox (m), Drehpunkt-Höhe (m), Neigung (rad). Kippt jeden Beat; beim Eintreffen liegt das tiefe Ende auf der angesagten Spur. */
    seesawDepth: 1.3,
    seesawPivot: 1.55,
    seesawTilt: 0.49,
    /** Goldmarke in der freien Spur: so viele m vor der Wippe. */
    seesawMarkAhead: 5,
    /** Stachelfalle (Dschungel-Tempel): Tiefe der Hitbox (m), Höhe der Stacheln (m), sichtbarer Rest in der Sprung-Spur (m). Im Beat wandert die niedrige Spur L→M→R→M. */
    trapDepth: 0.9,
    trapHeight: 2.7,
    trapLow: 0.5,
    /** Beim Einrasten schießen die Stacheln kurz so viel höher (m). */
    trapKick: 0.35,
    /** Sprung-Marke: so viele m vor der Falle. */
    trapMarkAhead: 4.5,
    /** So viele Fallen lang steht „SPRINGEN!“ da. */
    trapHints: 4,
    /** Rollende Steinkugel (Dschungel): Radius (m), Drehung pro Meter (rad). */
    boulderRadius: 1.12,
    boulderSpin: 0.3,
    /** Krallenschlag (Nexus): Tiefe der Hitbox (m), Höhe der erhobenen Kralle (m), Marke so viele m davor. Freie Spur wandert im Beat und steht clawLock Beats vor dem Eintreffen fest. */
    clawDepth: 0.9,
    clawUp: 7,
    clawLock: 3,
    clawMarkAhead: 5,
    clawMarkFrom: 62,
    /** Beim Weiterwandern zucken die unteren Krallen so weit hoch (m) und stampfen auf den Schlag. */
    clawStomp: 0.7,
    /** So schnell gleitet eine Kralle hoch (1/s). */
    clawSwap: 26,
    /** Krallen brechen in dieser Entfernung (m) aus der Straße (genau beim Einschlag der Riesenhand). */
    clawRiseFrom: 80,
    clawRiseTo: 71,
    /** Langes Hindernis (jede Welt): Länge (m), in den Abschnitten zählt es als so viele Beats (langsamstes Tempo). */
    longLength: 7,
    longBeats: 1,
    longSinkFrom: -1.2,
    /** Im Nexus brennt der Augenstrahl das lange Hindernis in die Straße: ab/bis (m vor dem Board) wächst es hoch. */
    longRiseFrom: 90,
    longRiseTo: 64,
    /** Tänzer (jede Welt): Tiefe (m), Hüpfhöhe (m). Hüpft im Beat von Spur zu Spur und bleibt so viele Beats vorher in seiner Spur. */
    dancerDepth: 0.9,
    dancerHop: 1.1,
    dancerLock: 3,
    /** Armschwung (Nexus): Tiefe der Hitbox (m), der Arm steht ab … hoch, fällt ab … und liegt bei … (m vor dem Board). */
    sweepDepth: 1.0,
    sweepPivot: 5.6,
    sweepShowAt: 76,
    sweepFallAt: 58,
    sweepLandAt: 34,
  },
  /** Waggons: zweite Ebene. Front massiv, Rampe vorne führt aufs Dach. */
  wagon: {
    height: 2.0, // m Dachhöhe
    rampLength: 7, // m
    carLength: 13, // m pro Wagen (wird passend gestreckt)
  },
  /** Power-ups: Dauer (s) je Art [Zweites Ich, Mondsprung, Phasenriss]. */
  power: {
    duration: [30, 10, 7] as const,
    /** Mondsprung: Sprunghöhe und Luftzeit-Faktor. */
    moonHeight: 1.6,
    moonAir: 1.4,
    /** Zweites Ich: Unverwundbarkeit nach dem Tausch (s). */
    echoSave: 1.6,
    /** Farben: Zweites Ich, Mondsprung, Phasenriss (+ Zweitfarbe Phasenriss). */
    colors: [0x5ff0ff, 0x7fb8ff, 0xc9a2ff, 0xff9a2e] as const,
  },
  /** Kurven und Hügel (nur Optik, Curved-World-Shader). Versatz = Faktor × Abstand². */
  /** Kipp-Wüste: Strecke rollt wie eine Schraube (nur Optik). */
  roll: {
    amount: 0.42, // rad: maximale Verdrehung (≈ 24°) – vorn bis doppelt so viel
    wavelength: 150, // m pro voller Schraubendrehung hin und zurück
    axisY: 0.6, // m: Drehachse knapp über der Fahrbahn
    ease: 0.6, // 1/s: Ein-/Ausblenden beim Weltwechsel
    camRoll: 0.35, // Anteil, den die Kamera „mitrollt“ (Himmel kippt mit)
    camAt: 30, // m: nach diesem Streckenpunkt richtet sich die Kamera
  },
  bend: {
    side: 0.0042, // ~40 m seitlich auf 100 m bei voller Kurve
    hill: 0.0032, // bergauf: ~30 m auf 100 m
    dip: 0.0005, // bergab nur wenig (Hindernisse bleiben sichtbar)
    horizonDrop: 0.00012, // leichte Erdkrümmung
    maxDist: 115, // m: weiter weg wird nicht stärker gebogen
    perRound: 0.12,
    maxScale: 1.4,
    ease: 0.9, // wie weich die Biegung zum Ziel gleitet (1/s)
    episodeLength: 140, // m pro Kurven-/Hügel-Abschnitt
    straightLength: 80, // m gerade Abschnitte
    camRoll: 7, // Grad Kamera-Neigung bei voller Kurve
    camLook: 0.5, // Anteil der Kurve, in den die Kamera hineinschaut
    camLookDist: 40, // m: auf diesen Punkt der Kurve bezogen
  },
  /** Deko neben der Strecke. */
  scenery: {
    blockLength: 40, // m
    variants: 4,
  },
  spawner: {
    spawnDistance: 130, // m vor dem Spieler (max.)
    maxLookaheadBeats: 16,
    firstChunkBeat: 8, // 2 Takte Anlauf vor dem ersten Chunk
    /**
     * Schwierigkeit [min, max] je Platz in der Runde (8 Abschnitte, dann Portal).
     * Platz 0 Einstieg · 1–3 Aufbau · 4–7 Höhepunkt. Letzte Zeile gilt für alle weiteren Runden.
     */
    rounds: [
      // Runde 1: sanfter Einstieg für Anfänger, erst am Ende Stufe 3
      [[1, 1], [1, 1], [1, 2], [1, 2], [2, 2], [2, 2], [2, 3], [2, 3]],
      [[2, 2], [2, 2], [2, 3], [2, 3], [3, 3], [3, 3], [3, 4], [3, 4]],
      [[2, 3], [3, 3], [3, 3], [3, 4], [3, 4], [4, 4], [4, 5], [4, 5]],
      [[3, 3], [3, 4], [3, 4], [4, 4], [4, 5], [4, 5], [4, 5], [4, 5]],
    ] as const,
    moverSlideTime: 0.25, // s
  },
  fx: {
    speedLineCount: 60,
    speedLinesFrom: 24, // m/s ab hier sichtbar
    /** Leuchtspur der Düsen: Punkte, Abstand (s), Breite, Deckkraft, Wegdriften (m/s fest + Anteil vom Tempo). */
    trail: { points: 18, step: 0.028, width: 0.13, opacity: 0.5, drift: 5, driftPerSpeed: 0.16 },
    jetParticles: 90,
    jetRate: 140, // Partikel pro Sekunde
    jetLife: 0.16, // s
    /** Schwebende Glut/Glitzer neben der Strecke (ein Draw Call). */
    ambient: { count: 260, width: 9, height: 7, depth: 120, size: 2.2 },
  },
  dimension: {
    cooldown: 0.25, // s
    perfectWindow: [0.05, 0.4] as const, // s bis zum Aufprall
    perfectSlowmo: 0.05, // s
    rescueWindow: 0.1, // s Echtzeit
    rescueTimeScale: 0.3,
    waveDuration: 0.2, // s
    waveRadius: 150, // m
    musicCrossfade: 0.08, // s
    crackWarn: 1.5, // s vor Aufprall erscheinen Risse auf der Fahrbahn
    jetFlicker: 0.3, // s Düsen flackern in der anderen Farbe
    perfectTimeScale: 0.25,
    flashTime: 0.22, // s Bildschirm-Farbsaum beim Sprung
    cueFrom: 1.0, // s vor Aufprall beginnt der Bildrand in der Zielfarbe zu glühen
    hintShifts: 3, // so viele erzwungene Wechsel lang steht „TIPPEN!“ da (erste Runs)
  },
  combo: {
    max: 8,
    maxSpeedBonus: 0.1,
  },
  score: {
    perfect: 100, // Style-Punkte, werden mit Kombo multipliziert
    rescue: 50,
  },
  collapse: {
    swallowTime: 0.7, // s Verschluck-Animation vor dem Game-Over-Screen
    start: 60,
    max: 100,
    regenPerSec: 3,
    regenPerSecWorld3: 2,
    regenPerSecNexus: 3,
    crashPenalty: 40,
    perfectGain: 4,
  },
  crash: {
    tumble: 0.6, // s
    speedFactor: 0.5,
    recoverTime: 1.5, // s
    invulnerable: 1.2, // s
  },
  run: {
    worldDuration: 60, // s
    chunksPerWorld: 9, // 8 Abschnitte + Portal-Atempause = eine Runde
    speedPerRound: 4, // m/s Basistempo mehr pro Runde
    hueShift: 0.06, // Himmelsfarbe dreht sich pro Runde etwas weiter
    portalCollapseGain: 10,
  },
  /** Dimensionssprung-Effekt: Riss-Kugel, Bodenwelle, Splitter, Bild-Schockwelle. */
  shiftFx: {
    duration: 0.45, // s 3D-Effekte
    shockTime: 0.4, // s Bild-Schockwelle
    sphereRadius: 14, // m
    rippleRadius: 18, // m
    shards: 36,
    shardSpeed: 9, // m/s
    fovPunch: 6, // Grad
  },
  /** Tunnel hinter dem Portal (Weltwechsel-Sequenz). */
  /** Riss zwischen den Welten: Ablauf in Beats, Tempo-Anteile bezogen auf das normale Tempo, Aussehen in Metern. */
  rift: {
    pullBeats: 1.8, // so lange vorher zieht der Sog
    pullPeak: 1.4, // zusätzliches Tempo beim Eintauchen (1 = doppelt so schnell)
    brake: 0.9, // danach abbremsen bis zum Schweben
    launch: 1.5, // Anlauf des Katapults
    push: 1, // so lange vor dem Ausgang zieht die Welt wieder an
    kick: 1.6, // zusätzliches Tempo beim Austritt
    settle: 1.8, // bis das normale Tempo wieder erreicht ist
    exitSeen: 1.5, // so lange vorher reißt der Ausgang auf
    exitFar: 60, // m
    height: 7, // m halbe Höhe des Spalts
    width: 2, // m halbe Breite
    centerY: 3.6, // m
    openFar: 2, // Öffnung in der Ferne
    openNear: 2.5, // und kurz davor
    openFrom: 45, // m: ab hier geht er langsam ganz auf
    gulp: 5.5, // reißt beim Durchtritt so weit auf
    gulpFrom: 15, // m davor
    flowIn: 170, // m/s der Lichtstreifen beim Eintauchen
    flowSlow: 11, // beim Schweben
    flowOut: 330, // am Katapult
    stretch: 0.13, // s: Länge der Streifen = Tempo × das
    streaks: 900,
    streakWidth: 0.03, // m
    starScale: 2.6, // beim Schweben so viel dicker
    near: 1.7, // m freier Kanal um die Kamera
    far: 17,
    depth: 170,
    shards: 34,
    float: 0.7, // m: so hoch schwebt die Figur
    fov: [10, -9, 24] as const, // Grad Sichtfeld: Sog, Schweben, Katapult
    roll: 0.16, // rad: sanftes Pendeln beim Schweben
  },
  pause: {
    countdown: 3, // s nach dem Tippen
  },
  /** Lobby-Musik: halbes Spieltempo, Lautstärke, Ein-/Ausblenden (s), Rechenqualität. */
  lobby: {
    bpm: 75,
    gain: 0.8,
    fadeIn: 1.6,
    fadeOut: 0.9,
    sampleRate: 24000, // reicht: über 9,5 kHz ist die Musik absichtlich stumm
    partBars: 2, // Takte je Rechenstück
    tail: 4, // s Ausklang, der auf den Anfang der Schleife gelegt wird
  },
  /** Spielmusik: überall etwa gleich laut, auch auf kleinen Handy-Lautsprechern. */
  music: {
    ahead: 0.2, // s: so weit im Voraus werden Noten geplant
    aheadBreak: 0.5, // in der Pause vor dem Riss mehr: dort wird die nächste Welt geladen
    breakFreq: 3000, // Hz: Filter in der Pause vor dem Riss (tiefer = dumpfer und leiser)
    riftFreq: 1600, // Hz: Filter beim Eintauchen in den Riss
    crashFreq: 1200, // Hz: Filter nach einem Crash
    dipTime: 0.06, // s: so schnell zieht er zu (kein Knacken)
    dangerFreq: 2600, // Hz: Filter, wenn der Kollaps ganz nah ist
    /** Lautstärke-Ausgleich je Klangstil [A, B], gemessen ab 350 Hz. */
    trim: {
      rock: [1, 1.6],
      chip: [0.9, 1.2],
      box: [1, 0.85],
      toy: [0.75, 0.58],
      desert: [1.05, 1.25],
      jungle: [0.58, 1.2],
      nexus: [0.85, 0.85],
    } as Record<string, readonly [number, number]>,
    /** Zusätzliche Anhebung in der Pause vor dem Riss (Schlagzeug und Bass fehlen dort). */
    breakLift: { rock: 1.4, chip: 1.45, box: 1.7, toy: 1.4, desert: 1.3, jungle: 1.2, nexus: 1.4 } as Record<string, number>,
  },
  /** Vorspiel zur Startanimation: führt im Takt in den Song der Welt. Seine Uhr treibt die Animation. */
  leadIn: {
    gain: 1,
    drive: 2.2, // Sättigung: mehr = dichter
    level: 0.085, // Ziel-Lautstärke (Effektivwert ab 350 Hz): so laut wie das Lied, das danach einsetzt
    early: 3, // so viel lauter beginnt es, bis zum Katapult gleitet das auf 1 (sonst leise → laut)
    sampleRate: 32000,
    tail: 1.6, // s Ausklang nach der Landung
    grace: 0.5, // s: kommt der Ton höchstens so spät, beginnt das Vorspiel trotzdem von vorn und die Animation wartet kurz
    follow: 4, // 1/s: so schnell holt die Animation den Ton ein
    minRate: 0.5, // langsamste und schnellste Animation beim Angleichen
    maxRate: 1.5,
    cue: 0.6, // s vor der Landung: Song auf den ersten Schlag stellen
    lobbySuck: 0.55, // s: so schnell verschluckt der Riss die Lobby-Musik
  },
  /** Ton-Wächter: so oft nachsehen, ab wann eine stehende Audio-Uhr als Hänger gilt, Abstand der Versuche (s). */
  audioWatch: { every: 0.5, stuckAfter: 1, retry: 3 },
  /** Startanimation: Split öffnet ein Portal, rast hindurch und landet in der Welt. */
  intro: {
    crackAt: 0.08, // s: hinter der Figur reißt die Welt auf
    crackTime: 0.4,
    // Alles auf den Schlägen des Vorspiels (0,4 s je Schlag): Sog auf 2, Riss auf 3, Katapult auf 7, Landung auf 9
    pullAt: 0.8, // s: Sog packt sie
    enterAt: 1.2, // s: im Riss
    exitAt: 2.8, // s: Katapult hinaus
    drop: 0.8, // s: Sprung bis zur Landung
    retry: 0.8, // s: „Nochmal“ beginnt so kurz vor dem Ausgang
    gateAt: 10, // m hinter der Figur
    open: 0.8, // so weit reißt er auf
    brake: 0.3, // s
    slow: 6, // m/s der (unsichtbaren) Welt beim Schweben
    push: 0.4, // s
    speed: 70, // m/s beim Austritt
    swapAfter: 0.1, // s nach dem Eintauchen: Welt tauschen
    turnTime: 0.95, // s: Figur dreht sich nach vorn, Kamera holt auf
    lead: 5, // m: so weit wird sie der Kamera entrissen
    camLate: 0.35, // s
    height: 2.5, // m Sprunghöhe
    punch: 9, // Grad Sichtfeld-Stoß beim Austritt
  },
  /** Titelbild und Umkleide: Kamera [Ort x y z, Blickpunkt x y z], Sichtfeld, wie weich sie gleitet (1/s). */
  title: {
    fov: 62,
    ease: 5,
    sway: 0.35, // rad: Wiegen, das Gesicht immer zur Kamera
    views: {
      title: [0, 2.1, 5.6, 0, 1.55, 0],
      suit: [0, 2.0, 4.5, 0, 0.6, 0],
      hood: [0, 2.5, 2.9, 0, 1.75, 0],
      board: [0, 3.7, 3.7, 0, 0.05, 0],
    } as const,
  },
  chunk: {
    beats: 16,
    bpm: 150,
    reactionGap: 0.3, // s Mindestabstand nach Zwang
    minForcedShiftGap: 0.35, // s
  },
  /** Boss im Nexus: Schaden (Anteil der Lebensleiste) je Aktion, Belohnung für den Sieg. */
  /** Konter-Tor: Höhe, Pfeile davor (m), wächst zwischen diesen Abständen auf, Flugzeit des Speers (s), Hinweis in den ersten … Toren. */
  strike: {
    height: 3.3,
    runway: 16,
    showFrom: 74,
    showTo: 56,
    /** Angriffe der Figur: s bis zum Loslassen, Dauer der Bewegung, Flugzeit bis zum Einschlag. */
    cast: {
      spear: { release: 0.24, total: 0.6, flight: 0.4 },
      blade: { release: 0.3, total: 0.62, flight: 0.55 },
      swarm: { release: 0.26, total: 0.62, flight: 0.72 },
      fist: { release: 0.25, total: 0.66, flight: 0.5 },
      beam: { release: 0.34, total: 1.5, flight: 0.75 },
    },
    /** Serie: je Konter so viel größer, höchstens so oft. */
    growth: 0.1,
    growthMax: 5,
  },
  boss: {
    /** Ein Kampf am Stück: drei Phasen zu je einer Runde (≈ 57 s). Tempo gehört dem Kampf, nicht der Rundenzahl. */
    phases: [
      { name: 'ERWACHEN', speed: 23, perSlot: 0.35, slots: [[1, 1], [1, 1], [1, 1], [1, 2], [1, 2], [2, 2], [2, 2], [2, 2]] },
      { name: 'DER ZORN', speed: 28, perSlot: 0.4, slots: [[3, 3], [3, 3], [3, 3], [3, 4], [3, 4], [3, 4], [4, 4], [4, 4]] },
      { name: 'LETZTER KAMPF', speed: 33, perSlot: 0.45, slots: [[4, 4], [4, 4], [4, 5], [4, 5], [4, 5], [5, 5], [5, 5], [5, 5]] },
    ],
    frenzyName: 'RASEREI',
    frenzySpeed: 2, // m/s dazu je Runde Raserei
    frenzyDamage: 1.5,
    /** Konter-Tor: Schaden des Lichtspeers (ganzes Leben = 1). */
    spear: 0.036,
    streakBonus: 0.1, // Schaden je Konter in Serie ab dem dritten
    streakMax: 4,
    spill: 0.25, // Anteil, der nach dem Panzerbruch noch durchgeht
    spillMax: 0.05, // so viel der nächsten Phase darf höchstens schon fehlen
    /** Tempo-Linie: Anteil des Drittels, der zu Beginn / je Phasen-Fortschritt voll durchgeht; darüber hinaus nur dieser Anteil. */
    paceFrom: 0.15,
    paceRate: 1.15,
    paceSoft: 0.3,
    brink: 0.03, // Rest, der nur im Finale der dritten Phase fällt
    /** Kleinkram neben den Kontern. */
    perfect: 0.006,
    smash: 0.008, // Hindernis im Boost durchbrochen
    ring: 0.002,
    healOnCrash: 0.03,
    spearCollapse: 2, // Kollaps weicht bei jedem Konter ein wenig
    breakCollapse: 30, // Panzer gebrochen: Luft holen
    spearStyle: 40, // Punkte je Konter (fest – im Nexus zählt die Zeit, nicht die Punkte)
    winStyle: 2500, // fest, ohne Kombo
    winCollapse: 40,
    winBoost: 1,
    /** Wird er in einem Run ein zweites Mal geweckt, ist er zäher (Schaden geteilt durch 1 + Siege × Faktor). */
    tougher: 0.15,
    /** Note: Trefferquote der Konter-Tore mindestens, Crashes höchstens. */
    grades: [['S', 0.85, 1], ['A', 0.7, 3], ['B', 0.5, 6]] as const,
    /** Wut 0..1: je Phase, je verlorenem Leben, in der Raserei; rate = wie schnell sie steigt. */
    fury: { phase: 0.34, hurt: 0.3, frenzy: 0.2, rate: 0.8 },
    /** Sieg-Bildschirm (Level) so viele Sekunden nach der Explosion. */
    victoryAfter: 3.4,
    /** Nach dem Todestreffer: kurze Zeitlupe (s in echt, Tempo). */
    slowmo: 0.5,
    slowmoScale: 0.45,
    popupAfter: 0.9, // s nach der Explosion
    /** Bewegliche Figur (nur Optik). Orte relativ zum Fuß des Endgegners (z: + = zum Spieler). */
    rig: {
      rest: [37, 33, 66] as const, // Hände schweben links/rechts der Straße
      shoulder: [30, 14, -4] as const,
      elbow: 30, // m: so weit knickt der Ellbogen nach außen
      handScale: 1.15,
      armLight: 1.5,
      raise: [18, 62] as const, // Ausholen: seitlich, Höhe
      slamY: 7,
      windup: 0.55, // s
      slam: 0.13,
      hold: 0.42,
      back: 0.6,
      charge: 0.55, // s: Zielstrahl, bevor der Augenstrahl brennt
      intro: 2.2, // s: steigt auf und brüllt
      sink: 75, // m: so tief beginnt er
      roar: 2.4, // s: Gebrüll beim Phasenwechsel
      stagger: 1.7, // s: taumelt nach dem Panzerbruch
      grow: 0.1, // voller Wut etwas größer (näher)
      explodeAt: 1.7, // s nach dem Todestreffer
      fall: 3.8, // s: Trümmer versinken
      gravity: 26,
      bits: 40,
    },
  },
  /** Pixel-Reich: Kacheln steigen vor dir aus der Tiefe auf. */
  pixel: {
    buildFar: 60, // m: ab hier beginnen die Kacheln aufzusteigen
    buildLength: 30, // m: Strecke, auf der sie hochkommen (pro Kachel versetzt)
    buildDrop: 7, // m: so tief starten sie
    crumbleTime: 1.5, // s: so lange vorher brechen die Kacheln über einer Grube weg
    crumbleMin: 30, // m: aber nie später als hier
  },
  world: {
    viewDistance: 140, // m
    fogStart: 70, // m
    /** So weit reicht die Kamera hinter die Sichtweite (m): Horizont, Mond und Sonne dürfen nicht abgeschnitten werden. */
    skyMargin: 60,
    segmentLength: 20, // m
  },
  input: {
    tapMaxTime: 180, // ms
    tapMaxMove: 12, // px
    swipeMinDist: 30, // px
    swipeMaxTime: 300, // ms
  },
  render: {
    maxPixelRatio: 2,
    /** So viel Höhe (px) darf iOS im Vollbild unterschlagen, damit wir sie selbst ergänzen. */
    maxMissingHeight: 110,
    /** Kantenglättung im Szenen-Puffer (MSAA-Samples, auf iPhone-GPUs fast kostenlos) und Nachschärfen im Endbild. */
    msaa: 4,
    sharpen: 0.45,
    /** Dynamische Auflösung: Stufen (Anteil), Messfenster (s), „zu langsam“ unter diesem Anteil der Bildrate, Wartezeit bis zum Hochschalten (s). */
    auto: { scales: [1, 0.9, 0.8, 0.7, 0.6] as const, window: 0.75, slowBelow: 0.88, raiseAfter: 8, raiseMax: 120 },
    bloomThreshold: 0.6,
    bloomStrength: 0.85,
    /** Radial-Blur beim Boost (0..1). */
    boostBlur: 0.4,
    /** Stromsparmodus (30 Bilder/s): leichte Randunschärfe überbrückt die größeren Sprünge am Bildrand. */
    lowRateBlur: 0.9,
    /** Menüs: nach so vielen Sekunden ohne Berührung nur noch 30 Bilder/s. */
    idleAfter: 6,
    /** Lichtschein des Boards auf der Straße. */
    underglow: 0.55,
    /** Licht läuft im Beat den Straßenrand entlang: Stärke, Abstand der Pulse (m). */
    edgeRun: 0.9,
    edgeRunGap: 36,
    /** Radial-Blur nur am Bildrand: ab hier bis hier (Abstand zur Mitte) – Strecke und Figur bleiben scharf. */
    blurFrom: 0.3,
    blurTo: 0.62,
    /** Farbsaum beim Dimensionssprung: Stärke und Dauer (s). */
    chroma: 0.012,
    chromaTime: 0.3,
    /** Randlicht auf Hindernissen/Figur (0..1). */
    rim: 0.55,
    /** Schatten-Tinte: so stark schimmert die Farbe der anderen Dimension in den Schatten (0 = aus). */
    ink: 0.12,
    /** Luftperspektive: ab (m), Länge (m) und Höchstwert für Kulisse, Horizont, Hindernisse. */
    hazeFrom: 22,
    hazeLength: 55,
    hazeScenery: 0.68,
    hazeSkyline: 0.55,
    hazeObstacles: 0.15,
    /** Ab hier (m) werden Kulisse und Hindernisse ohne dunkle Kontur gezeichnet. */
    outlineFar: 80,
    /** Helligkeit ganz unten am Boden (Abdunklung zum Boden hin). */
    groundAo: 0.55,
    scenerySat: 0.6, // Kulisse entsättigt (1 = unverändert)
    sceneryDim: 0.72, // Kulisse abgedunkelt
    /** Comic-Glanzpunkt: A (Nacht) dezent, B (Bonbon) glänzend. */
    specA: 0.22,
    specB: 0.4,
    /** Lichtkegel der Randpfosten auf der Straße. */
    roadLight: 0.55,
    /** Dunkle Konturen tragen die Farbe der anderen Dimension: Stärke (0 = schwarz). */
    outlineInk: 0.12,
    /** Große Körper: Verlauf von unten (abgetönt) nach oben (hell) – so viel, bis zu dieser Höhe (m). */
    rise: 0.22,
    riseHeight: 9,
    /** Bodennebel (Abgrund und Straßenränder). */
    fogLayer: 0.8,
    /** Himmel: Schein um Mond/Sonne und Comic-Punktraster darin. */
    skyGlow: 0.55,
    skyRaster: 0.45,
    /** Lichtstrahlen vom Mond/der Sonne. */
    rays: 0.22,
    /** Farbkorrektur im Endbild: Sättigung, Kontrast, Schatten-Tönung (linear RGB). */
    saturation: 1.15,
    contrast: 1.08,
    shadowTint: [0.018, 0.004, 0.04] as const,
    grain: 0.012,
    /** Tag-Dimension (B): Belichtung und Bloom-Anteil, damit Pastell nicht ausbrennt. */
    exposureDay: 0.78,
    bloomDay: 0.45,
  },
  /** Easter Eggs: nur Spaß, ohne Wirkung auf Punkte oder Fairness. */
  eggs: {
    duck: {
      first: 22, // s im Lauf bis zur ersten Ente
      every: [28, 50] as const, // s dazwischen
      ahead: 95, // m
      x: 4.55, // m neben der Mitte (über dem Straßenrand)
      max: 3, // Küken im Gefolge
      size: 0.6,
      behind: 0.9, // m hinter dem Board
      gap: 0.9, // m
      follow: 7, // 1/s
    },
    /** So viele Tipps in so vielen Sekunden machen schwindlig. */
    dizzyTaps: 8,
    dizzyWindow: 2.4,
    dizzyTime: 2.6, // s
    /** So viele verpasste Konter-Tore hintereinander, und der Endgegner gähnt. */
    yawnMisses: 3,
    yawnTime: 1.9, // s
    /** Titelbild: Tipps auf die Figur bis zum Dickkopf, Tipps aufs Logo bis zum Buchstabendreher. */
    bigHeadPokes: 10,
    bigHead: 1.75,
    logoTaps: 5,
  },
} as const;

/** Sekunden pro Beat bei der festen BPM. */
export const SECONDS_PER_BEAT = 60 / TUNING.chunk.bpm;
