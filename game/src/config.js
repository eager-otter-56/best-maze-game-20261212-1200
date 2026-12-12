// TRACEROUTE — shared constants: canvas layout, board table, palette.
// Everything is drawn on one 1280x720 canvas; the circuit-board maze
// fills the left area and the silkscreen schematic panel sits right.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// Layout boxes (pixels). Top bar, maze stage, schematic panel.
export const TOP_BAR_H = 56;
export const STAGE = { x: 16, y: 72, w: 928, h: 632 };
export const PANEL = { x: 960, y: 72, w: 304, h: 632 };

// Five seeded boards. Difficulty grows for stated reasons: the board
// gets bigger, relay gates force detours to dead-end fuses, and static
// starts patrolling from board 3. par is the 3-star time in seconds.
export const LEVELS = [
  { name: 'Power Rail',     w: 13, h: 9,  gates: 0, shades: 0, par: 75,  seed: 1201 },
  { name: 'Relay Row',      w: 17, h: 11, gates: 1, shades: 0, par: 130, seed: 2202 },
  { name: 'Clock Domain',   w: 21, h: 13, gates: 1, shades: 1, par: 190, seed: 3303 },
  { name: 'Twin Relays',    w: 25, h: 15, gates: 2, shades: 1, par: 270, seed: 4404 },
  { name: 'The Deep Board', w: 29, h: 17, gates: 2, shades: 2, par: 360, seed: 5505 },
];

// Fuse/relay colours, matched in pairs so the pairing reads at a glance.
export const KEY_COLORS = ['#ffb020', '#b46cff'];
export const KEY_NAMES = ['gold', 'violet'];

// Blackout circuit board: deep green substrate, copper trace walls,
// cyan signal glow, magenta static, light silkscreen panel.
export const PALETTE = {
  ink: '#10231c',
  substrate: '#123b2e',
  substrateAlt: '#174636',
  substrateDark: '#0c2a20',
  copper: '#e8a33d',
  copperLight: '#ffc46b',
  copperDark: '#9c6414',
  cyan: '#4de8c2',
  cyanDark: '#159a7c',
  magenta: '#ff3d8a',
  ledRed: '#ff3b30',
  ledGreen: '#3dff7a',
  battery: '#9be838',
  gold: '#ffb020',
  silk: '#f2efe4',
  silkDim: '#d8d2bd',
  chargeGood: '#7ed321',
  chargeLow: '#e83a2a',
};

// Gameplay tuning, in cell units and seconds. (Internal field names
// keep their v1 spelling — oil is charge, keys are fuses, chalk is
// silkscreen marks, shades are static — the screen never shows them.)
export const TUNING = {
  playerSpeed: 4.6,        // cells per second
  dashMultiplier: 1.65,
  playerRadius: 0.30,
  shadeSpeed: 3.1,
  shadeChaseRange: 4.6,    // cells; inside this static hunts you
  shadeTouchOil: 15,       // percent of charge lost on a touch
  invulnerableSeconds: 2.0,
  oilStart: 100,
  oilFlask: 25,            // percent restored by one battery cell
  chalkStart: 5,
  chalkPickup: 3,
  exploreRadius: 2.3,      // cells around the chip mapped as you go
  lanternMin: 1.7,         // glow radius in cells at 0 charge
  lanternMax: 4.6,         // glow radius in cells at full charge
  probeCost: 12,           // percent of charge per probe pulse
  probeRadius: 4.5,        // cells the probe maps through walls
  probeSeconds: 0.5,       // ring expansion time
  probeCooldown: 1.2,      // seconds before the next probe
};
