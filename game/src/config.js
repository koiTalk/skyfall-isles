// Skyfall Isles — shared tuning, palette and block catalogue.
// No dependencies, no network, plain ES module.

export const GAME = {
  title: 'Skyfall Isles',
  tagline: 'mine the middle, build the edge, come back before it falls',
  seed: 0x5f1a11,
};

// ---------------------------------------------------------------- geometry
export const VIEW = { width: 960, height: 576 };
export const TILE = 24;
export const WORLD = {
  cols: 105,
  rows: 53,
  centerCol: 52,
  centerRow: 27,
};

// ---------------------------------------------------------------- palette
// Three families only: pastel sky blue, cream, ember orange — plus their tints.
export const PALETTE = {
  skyZenith: '#9ed7ef',
  skyMid: '#bde6f5',
  skyLow: '#e8f6fc',
  voidTop: '#5d7fa0',
  voidDeep: '#26374e',

  cream: '#f6efdd',
  creamLight: '#fdf9ef',
  creamShade: '#e2d4b7',
  creamDeep: '#c3b393',

  blue: '#8fcfe8',
  blueLight: '#bde6f5',
  blueShade: '#6aaecb',
  blueDeep: '#4a86a6',

  ember: '#e8792e',
  emberLight: '#f7ab5f',
  emberShade: '#b9521c',
  emberDeep: '#7d3311',

  ink: '#2b3a45',
  panel: 'rgba(20, 32, 46, 0.62)',
  panelEdge: 'rgba(246, 239, 221, 0.28)',
};

// ---------------------------------------------------------------- blocks
export const B = {
  AIR: 0,
  SKYGRASS: 1,
  CLOUDSTONE: 2,
  EMBERWOOD: 3,
  GLOWCRYSTAL: 4,
  FALLINGSAND: 5,
  EMBERCOAL: 6,
  FLYLEAF: 7,
};

// art: procedural recipe consumed by render.js.
// weight  — mass added to the island edge while the block sits out there
// score   — points for a unit carried home
// hotbar  — 1..6 selectable with that key, 0 for blocks you cannot place
export const BLOCKS = [
  { id: B.AIR, key: 'air', name: 'Air', solid: false, weight: 0, mineMs: 0, score: 0, hotbar: 0, art: { kind: 'none' } },
  {
    id: B.SKYGRASS, key: 'skygrass', name: 'Skygrass', solid: true, weight: 1,
    mineMs: 300, score: 4, hotbar: 1,
    art: { kind: 'grass', base: PALETTE.creamShade, light: PALETTE.creamLight, shade: PALETTE.creamDeep, cap: PALETTE.blue, fleck: PALETTE.blueLight },
  },
  {
    id: B.CLOUDSTONE, key: 'cloudstone', name: 'Cloudstone', solid: true, weight: 1,
    mineMs: 380, score: 3, hotbar: 2,
    art: { kind: 'stone', base: PALETTE.creamShade, light: PALETTE.creamLight, shade: PALETTE.creamDeep, fleck: PALETTE.blueLight },
  },
  {
    id: B.EMBERWOOD, key: 'emberwood', name: 'Emberwood', solid: true, weight: 2,
    mineMs: 460, score: 7, hotbar: 3,
    art: { kind: 'wood', base: PALETTE.emberShade, light: PALETTE.ember, shade: PALETTE.emberDeep, ring: PALETTE.emberLight },
  },
  {
    id: B.GLOWCRYSTAL, key: 'glowcrystal', name: 'Glowcrystal', solid: true, weight: 2,
    mineMs: 640, score: 140, hotbar: 0, valuable: true,
    art: { kind: 'crystal', base: PALETTE.creamLight, light: '#fffdf2', shade: PALETTE.emberLight, glow: PALETTE.ember },
  },
  {
    id: B.FALLINGSAND, key: 'fallingsand', name: 'Fallingsand', solid: true, weight: 3,
    mineMs: 200, score: 6, hotbar: 4, fragile: true,
    art: { kind: 'sand', base: PALETTE.cream, light: PALETTE.creamLight, shade: PALETTE.creamDeep, fleck: PALETTE.emberLight },
  },
  {
    id: B.EMBERCOAL, key: 'embercoal', name: 'Embercoal', solid: true, weight: 3,
    mineMs: 400, score: 9, hotbar: 5,
    art: { kind: 'coal', base: PALETTE.emberDeep, light: PALETTE.ember, shade: '#54220c', fleck: PALETTE.emberLight },
  },
  {
    id: B.FLYLEAF, key: 'flyleaf', name: 'Flyleaf', solid: false, weight: 0,
    mineMs: 140, score: 2, hotbar: 6,
    art: { kind: 'leaf', base: PALETTE.blue, light: PALETTE.blueLight, shade: PALETTE.blueDeep, fleck: PALETTE.cream },
  },
];

export const AIR = BLOCKS[B.AIR];
export const HOTBAR = BLOCKS.filter((b) => b.hotbar > 0).sort((a, b) => a.hotbar - b.hotbar);

export function blockById(id) {
  return BLOCKS[id] || AIR;
}

export function blockByKey(key) {
  for (const b of BLOCKS) if (b.key === key) return b;
  return AIR;
}

// ---------------------------------------------------------------- tuning
export const TUNING = {
  // player, in px and px/s
  gravity: 1880,
  moveSpeed: 205,
  airControl: 0.68,
  jumpSpeed: 585,
  maxFallSpeed: 1250,
  coyoteMs: 90,
  bodyWidth: 0.62,   // tiles
  bodyHeight: 1.72,  // tiles
  reach: 3.8,        // tiles from the player centre

  // mining and placing
  swingMs: 170,
  placeCooldownMs: 110,

  // run
  lives: 3,
  goalCrystals: 6,
  scorePerCrystal: 140,
  scorePerTileDistance: 12,
  scorePerBlockPlaced: 6,
  scorePerIntegrity: 8,

  // the crumbling edge
  safeRadius: 13.5,      // tiles from the centre column
  maxStress: 100,
  stressPerWeight: 5,       // a plain stone block on the line is a fifth of a crack
  stressPerWeightFar: 0.25, // extra per tile of overshoot
  stressDecay: 2.2,         // per second while nothing new lands out there
  crackStress: 40,          // ~8-10 blocks on the line: the starter kit can reach one
  crackMs: 2400,
  collapseMs: 1500,
  collapseRadius: 1.9,
  collapseCooldownMs: 900,

  sandTickMs: 140,

  // clock
  clockStartMinutes: 6 * 60 + 40,
  minutesPerSecond: 1.15,

  // feel
  cameraLerp: 7.5,
  shakeDecay: 7.0,
  respawnMs: 900,
  hurtInvulnMs: 1400,
};

export const STATES = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSE: 'pause',
  DYING: 'dying',
  WIN: 'win',
  LOSE: 'lose',
};

export const CONTROLS = [
  ['WASD / Arrows', 'move and jump'],
  ['Left click', 'mine'],
  ['Right click', 'place'],
  ['1 - 6', 'pick block'],
  ['R', 'restart'],
  ['Esc', 'pause'],
];

export const SOUND = {
  master: 0.22,
  mine: { type: 'triangle', from: 320, to: 190, dur: 0.11 },
  place: { type: 'sine', from: 240, to: 420, dur: 0.09 },
  crack: { type: 'sawtooth', from: 150, to: 70, dur: 0.5 },
  collapse: { type: 'square', from: 110, to: 34, dur: 1.1 },
  pickup: { type: 'sine', from: 660, to: 1180, dur: 0.16 },
  hurt: { type: 'sawtooth', from: 300, to: 90, dur: 0.34 },
  win: { type: 'triangle', from: 520, to: 1040, dur: 0.7 },
  lose: { type: 'sine', from: 300, to: 60, dur: 1.0 },
};
