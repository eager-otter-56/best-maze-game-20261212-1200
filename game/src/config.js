// Lantern Atlas — shared constants: canvas layout, level table, palette.
// Everything is drawn on one 1280x720 canvas; the maze fills the left
// area and the parchment atlas panel sits on the right.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Layout boxes (pixels). Top bar, maze stage, atlas panel.
export const TOP_BAR_H = 56;
export const STAGE = { x: 16, y: 72, w: 928, h: 592 };
// Feature-count strip under the stage, computed from LEVELS below.
export const FOOTER = { x: 16, y: 672, w: 928, h: 36 };
export const PANEL = { x: 960, y: 72, w: 304, h: 632 };

// Twelve seeded campaign levels. Difficulty grows for stated reasons:
// the maze gets bigger, locked gates force detours to dead-end keys,
// shades start patrolling from level 3 and multiply, and a ghost
// rival races the solution path at par pace from level 3. Biome
// materials cycle every five levels. par is the 3-star time (and the
// ghost's best) in seconds.
export const LEVELS = [
  { name: 'First Ink',       w: 13, h: 9,  gates: 0, shades: 0, par: 75,  seed: 1201 },
  { name: 'Brass Door',      w: 17, h: 11, gates: 1, shades: 0, par: 130, seed: 2202 },
  { name: 'Shade Hollow',    w: 21, h: 13, gates: 1, shades: 1, par: 190, seed: 3303 },
  { name: 'Twin Locks',      w: 25, h: 15, gates: 2, shades: 2, par: 270, seed: 4404 },
  { name: 'The Deep Atlas',  w: 29, h: 17, gates: 2, shades: 2, par: 360, seed: 5505 },
  { name: 'Flooded Stair',   w: 31, h: 17, gates: 2, shades: 2, par: 400, seed: 6606 },
  { name: 'Ember Archive',   w: 31, h: 19, gates: 2, shades: 3, par: 445, seed: 7707 },
  { name: 'Glasshouse Rows', w: 33, h: 19, gates: 2, shades: 3, par: 485, seed: 8808 },
  { name: 'The Inkwell',     w: 33, h: 21, gates: 2, shades: 3, par: 530, seed: 9909 },
  { name: 'Brass Observatory', w: 35, h: 21, gates: 2, shades: 4, par: 580, seed: 10110 },
  { name: 'Drowned Gallery', w: 37, h: 21, gates: 2, shades: 4, par: 630, seed: 11111 },
  { name: 'Heart of the Atlas', w: 39, h: 23, gates: 2, shades: 5, par: 710, seed: 12112 },
];

// Key/gate colours, matched in pairs so the pairing reads at a glance.
export const KEY_COLORS = ['#ffc247', '#e84fd8'];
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
  // Exit beacon mint: the ONLY mint-green on stage (wall rims are
  // cyan, flooded zones deep blue) so the exit owns its hue.
  mint: '#52e0a0',
  mintDark: '#0d6b48',
  gold: '#ffc247',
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
  flareStart: 2,           // route tools: flare inks the atlas nearby
  flareRadius: 3,          // cells inked by one flare
  flareSeconds: 5,         // lantern burns brighter this long
  threadStart: 2,          // thread shows the route back to the start
  threadSeconds: 10,
  compassStart: 2,         // compass points at the exit for a while
  compassSeconds: 8,
  freezeStart: 2,          // freeze stops every shade where it stands
  freezeSeconds: 6,
  wrongTurnOil: 2,         // percent of oil a dead end costs
  exploreRadius: 2.3,      // cells around the player inked into the atlas
  lanternMin: 1.7,         // lantern radius in cells at 0 oil
  lanternMax: 4.6,         // lantern radius in cells at full oil
};
