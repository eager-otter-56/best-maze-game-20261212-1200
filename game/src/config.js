// Lantern Atlas — shared constants: canvas layout, level table, palette.
// Everything is drawn on one 1280x720 canvas; the maze fills the left
// area and the parchment atlas panel sits on the right.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Layout boxes (pixels). Top bar, maze stage, atlas panel.
export const TOP_BAR_H = 56;
export const STAGE = { x: 16, y: 72, w: 928, h: 632 };
export const PANEL = { x: 960, y: 72, w: 304, h: 632 };

// Five seeded levels. Difficulty grows for stated reasons: the maze gets
// bigger, locked gates force detours to dead-end keys, and shades start
// patrolling from level 3. par is the 3-star time in seconds.
export const LEVELS = [
  { name: 'First Ink',    w: 13, h: 9,  gates: 0, shades: 0, par: 75,  seed: 1201 },
  { name: 'Brass Door',   w: 17, h: 11, gates: 1, shades: 0, par: 130, seed: 2202 },
  { name: 'Shade Hollow', w: 21, h: 13, gates: 1, shades: 1, par: 190, seed: 3303 },
  { name: 'Twin Locks',   w: 25, h: 15, gates: 2, shades: 1, par: 270, seed: 4404 },
  { name: 'The Deep Atlas', w: 29, h: 17, gates: 2, shades: 2, par: 360, seed: 5505 },
];

// Key/gate colours, matched in pairs so the pairing reads at a glance.
export const KEY_COLORS = ['#ffb020', '#e84fd8'];
export const KEY_NAMES = ['brass', 'violet'];

export const PALETTE = {
  ink: '#221a12',
  parchment: '#ecd9ab',
  parchmentLight: '#f7ecc9',
  parchmentEdge: '#b98d4f',
  floor: '#f2e3ba',
  floorAlt: '#ecd9ac',
  wall: '#173f3a',
  wallTop: '#2f7163',
  moss: '#5d9c6a',
  coral: '#ff5a3c',
  coralDark: '#c93a22',
  gold: '#ffb020',
  oilGood: '#7ec850',
  oilLow: '#e83a2a',
  shade: '#241b33',
  cloak: '#2a5d8f',
  skin: '#f2c49b',
  chalk: '#ffffff',
};

// Gameplay tuning, in cell units and seconds.
export const TUNING = {
  playerSpeed: 4.6,        // cells per second
  dashMultiplier: 1.65,
  playerRadius: 0.30,
  shadeSpeed: 3.1,
  shadeChaseRange: 4.6,    // cells; inside this a shade hunts you
  shadeTouchOil: 15,       // percent of oil lost on a touch
  invulnerableSeconds: 2.0,
  oilStart: 100,
  oilFlask: 38,            // percent restored by one flask
  chalkStart: 5,
  chalkPickup: 3,
  exploreRadius: 2.3,      // cells around the player inked into the atlas
  lanternMin: 1.7,         // lantern radius in cells at 0 oil
  lanternMax: 4.6,         // lantern radius in cells at full oil
};
