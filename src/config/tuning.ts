// Alle Spielwerte an einem Ort. Startwerte laut GAME_DESIGN.md – hier wird balanciert.

export const TUNING = {
  speed: {
    start: 20, // m/s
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
    maxGapBeats: 1, // springbare Lückenlänge
  },
  trick: {
    boostGain: 0.15,
  },
  grind: {
    speedBonus: 0.05,
  },
  nearMiss: {
    boostGain: 0.1,
  },
  boost: {
    duration: 3, // s
    speedFactor: 1.35,
    collapseGain: 15,
    fromPerfect: 0.2,
    fromRing: 0.1,
  },
  camera: {
    fovMin: 62,
    fovMax: 78,
    shakeFromSpeed: 35, // m/s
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
  },
  combo: {
    max: 8,
    maxSpeedBonus: 0.1,
  },
  collapse: {
    start: 60,
    max: 100,
    regenPerSec: 3,
    regenPerSecWorld3: 2,
    regenPerSecNexus: 1.5,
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
    chunksPerWorld: 9,
  },
  chunk: {
    beats: 16,
    bpm: 150,
    reactionGap: 0.3, // s Mindestabstand nach Zwang
    minForcedShiftGap: 0.35, // s
  },
  world: {
    viewDistance: 140, // m
    fogStart: 90, // m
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
    minPixelRatio: 1,
    lowFps: 50,
    lowFpsDuration: 2, // s
    pixelRatioStep: 0.25,
  },
  shards: {
    boardPrices: [0, 300, 800, 1500, 3000, 6000] as const,
  },
} as const;

/** Sekunden pro Beat bei der festen BPM. */
export const SECONDS_PER_BEAT = 60 / TUNING.chunk.bpm;
