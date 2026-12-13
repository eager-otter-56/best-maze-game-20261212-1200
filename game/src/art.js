// Stage art: a TILE-BLOCK maze under a low-key night. The stage is
// a (2W+1) x (2H+1) tile grid for a W x H cell maze — every other
// tile is wall, and the corridor lanes are the floor tiles between.
// v11 paints CONTINUOUS SHAPES, not hundreds of squares: no seams
// between neighbouring walls or neighbouring floors, edges only
// where wall meets floor (a darker front lip + bright edge + soft
// shadow on the south face, emissive rims after the darkness), and
// floor decals cut to a rare accent. A navy darkness overlay flips
// the value structure: roughly 80% dark field, the lantern pool
// earns the only full-bright warm reveal, charted lanes sit at cool
// slate, uncharted lanes sink near-navy yet stay traceable. Two
// material zones (flooded cyan sheen, inked violet-slate) stain
// ~18% of corridors in deterministic blobs, mirrored in the atlas.
// Each level is its own biome material: hedge, steel-blue stone,
// teal stone, navy-and-brass, ink-and-violet. Props sit on wall
// tops. All decoration is seeded by hash, so a level always paints
// the same; logic and movement stay cell-based.
// v12 makes it CATCHY: wall hues are vivid and far from the navy
// darkness (emerald, sapphire, teal-emerald, indigo, violet), the
// darkness overlay treats walls gentler than floors so the wall
// mass keeps its colour in the dark, charted lanes lift to pale
// slate-lavender ribbons against deep-navy uncharted lanes, and
// the corridor rims glow 2px with a soft halo. Dark and premium,
// but the maze pops at thumbnail size instead of sinking.

import { STAGE } from './config.js';
import { hash2 } from './random.js';
import { cellIndex, neighbours } from './maze.js';

// One biome per level. Colour discipline (v12): the darkness is
// deep navy, so walls must NOT be — each biome's wall mass is a
// vivid, hue-clear colour (emerald, sapphire, teal-emerald,
// indigo, violet) that stays itself under a gentle darkening,
// while floors carry the value story (pale lavender ribbon where
// charted, deep navy where not). One warm luminous counter-family
// (lantern pool, gold trail/trim) and full chroma on the small
// emissive signals: mint exit, violet shade, gold gate.
export const BIOMES = [
  { // L1 First Ink — vivid emerald hedge walls.
    sky: ['#0c2016', '#060f0b'], floor: '#f8e7b8',
    blockTop: '#147a46', blockFront: '#0a4228', tuft: '#8ff0a0',
    accent: '#ffc247', rug: '#c04a34',
    rim: '64,214,190', // emerald-cyan edge light
  },
  { // L2 Brass Door — sapphire stone.
    sky: ['#0a1830', '#050b18'], floor: '#f8e7b8',
    blockTop: '#1b66b8', blockFront: '#0d3a73', tuft: '#7fc4ff',
    accent: '#ffc247', rug: '#1e7fa8',
    rim: '80,200,240', // sapphire-cyan edge light
  },
  { // L3 Shade Hollow — vivid teal-emerald stone.
    sky: ['#08222a', '#04121a'], floor: '#f8e7b8',
    blockTop: '#14707a', blockFront: '#0a444e', tuft: '#5fe8d8',
    accent: '#ffc247', rug: '#a04a30',
    rim: '44,201,214', // cyan edge light #2CC9D6 (diagnosis: mint is exit-only)
  },
  { // L4 Twin Locks — indigo walls, brass rivets and rim.
    sky: ['#0c1430', '#060a1c'], floor: '#f8e7b8',
    blockTop: '#3548a8', blockFront: '#1b2766', tuft: '#ffc247',
    accent: '#ffc247', rug: '#a83244',
    rim: '190,230,180', // pale brass-cyan edge light
  },
  { // L5 The Deep Atlas — violet walls, coral-pink rim.
    sky: ['#180c2e', '#0a0518'], floor: '#f8e7b8',
    blockTop: '#6a3fb5', blockFront: '#3b1f70', tuft: '#ff8fb0',
    accent: '#ffc247', rug: '#7a2a5e',
    rim: '190,160,255', // violet-cyan edge light
  },
];

// Material zones (v11): two floor families staining ~18% of
// corridors in deterministic blobs — flooded (cyan sheen) and inked
// (violet-slate). Visual only; the atlas minimap mirrors the tints
// and the panel legend names them, competitor-style.
export const ZONES = {
  flooded: { fill: '20,66,78', map: 'rgba(46,156,201,0.75)', label: 'FLOODED' }, // fill #14424E, sheen #2E9CC9
  inked: { fill: '110,70,190', map: 'rgba(140,90,230,0.75)', label: 'INKED' },
};

// Blob centres/radii per level, seeded by hash so every level (and
// every screenshot) paints the same zones. Two blobs per family;
// radius in cell units, scaled to the maze so coverage stays ~18%.
function zoneBlobs(world) {
  const { maze } = world;
  const scale = Math.min(maze.w, maze.h);
  const blobs = [];
  for (const [kind, salt] of [['flooded', 301], ['inked', 401]]) {
    for (let i = 0; i < 2; i++) {
      blobs.push({
        kind,
        cx: (0.18 + hash2(world.levelIndex, i, salt) * 0.64) * maze.w,
        cy: (0.18 + hash2(i, world.levelIndex, salt + 1) * 0.64) * maze.h,
        r: scale * (0.165 + hash2(world.levelIndex + i, i, salt + 2) * 0.055),
      });
    }
  }
  return blobs;
}

// Zone at a cell-space point: {kind, strength 0..1} or null. The
// strength eases at blob edges so zones read as stains, not discs.
// Start and exit cells stay clean so their markers never fight.
export function zoneAt(world, cellX, cellY) {
  const { maze } = world;
  if ((cellX === maze.start.x && cellY === maze.start.y)
    || (cellX === maze.exit.x && cellY === maze.exit.y)) return null;
  let best = null;
  for (const blob of zoneBlobs(world)) {
    const d = Math.hypot(cellX + 0.5 - blob.cx, cellY + 0.5 - blob.cy);
    if (d >= blob.r) continue;
    const k = 1 - d / blob.r;
    const strength = Math.min(1, k * 1.8);
    if (!best || strength > best.strength) best = { kind: blob.kind, strength };
  }
  return best;
}

// Biome materials cycle through the 12-level campaign.
export const biomeIndex = (world) => world.levelIndex % BIOMES.length;
export const biomeFor = (world) => BIOMES[biomeIndex(world)];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- Tile classification --------------------------------------------
// Tile (tx,ty): odd/odd = cell floor, even/odd or odd/even = passage
// or wall between two cells, even/even = corner block. A tile is
// "lit" when any cell it touches has been charted.
export function tileInfo(world, tx, ty) {
  const { maze } = world;
  const explored = (x, y) => x >= 0 && y >= 0 && x < maze.w && y < maze.h
    && world.explored.has(cellIndex(maze, x, y));
  const oddX = tx % 2 === 1;
  const oddY = ty % 2 === 1;
  if (oddX && oddY) {
    const x = (tx - 1) / 2;
    const y = (ty - 1) / 2;
    return { block: false, lit: explored(x, y), cellX: x, cellY: y };
  }
  if (!oddX && oddY) {
    const y = (ty - 1) / 2;
    const left = tx / 2 - 1;
    const block = tx === 0 || tx === maze.w * 2
      || (maze.cells[cellIndex(maze, left, y)] & 2) !== 0;
    return { block, lit: explored(left, y) || explored(left + 1, y) };
  }
  if (oddX && !oddY) {
    const x = (tx - 1) / 2;
    const above = ty / 2 - 1;
    const block = ty === 0 || ty === maze.h * 2
      || (maze.cells[cellIndex(maze, x, above)] & 4) !== 0;
    return { block, lit: explored(x, above) || explored(x, above + 1) };
  }
  const cx = tx / 2;
  const cy = ty / 2;
  return {
    block: true,
    lit: explored(cx - 1, cy - 1) || explored(cx, cy - 1)
      || explored(cx - 1, cy) || explored(cx, cy),
  };
}

// Backdrop behind the tile grid: biome gradient, faint survey
// contour lines, a compass-rose watermark in the corner.
export function drawStageBackdrop(ctx, world) {
  const b = biomeFor(world);
  const grad = ctx.createLinearGradient(0, STAGE.y, 0, STAGE.y + STAGE.h);
  grad.addColorStop(0, b.sky[0]);
  grad.addColorStop(1, b.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);

  ctx.strokeStyle = 'rgba(247,236,201,0.07)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    const baseY = STAGE.y + 40 + i * 84;
    ctx.moveTo(STAGE.x, baseY);
    for (let x = 0; x <= STAGE.w; x += 58) {
      ctx.lineTo(STAGE.x + x, baseY + Math.sin(x * 0.012 + i * 1.7) * 26);
    }
    ctx.stroke();
  }

  const cx = STAGE.x + 54;
  const cy = STAGE.y + STAGE.h - 54;
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#f7ecc9';
  ctx.fillStyle = '#f7ecc9';
  ctx.lineWidth = 1.5;
  for (const r of [34, 24]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const len = i % 2 === 0 ? 34 : 20;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - 0.1) * len * 0.4, cy + Math.sin(a - 0.1) * len * 0.4);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.lineTo(cx + Math.cos(a + 0.1) * len * 0.4, cy + Math.sin(a + 0.1) * len * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - 42);
  ctx.restore();
}

// Corridor floor: ONE continuous warm surface (v11) — no grout
// seams, no checker, no speckle grid. Neighbouring floor tiles
// merge into paths; only the wall/floor boundary carries an edge
// (drawn with the walls). Material zones stain the surface, and
// decals are a rare accent (~7% of tiles, down from a third).
export function drawArtFloor(ctx, world, geo) {
  const b = biomeFor(world);
  const { maze } = world;
  const t = geo.tile;
  for (let ty = 0; ty < geo.tilesH; ty++) {
    for (let tx = 0; tx < geo.tilesW; tx++) {
      const info = tileInfo(world, tx, ty);
      if (info.block) continue;
      const px = geo.tileOx + tx * t;
      const py = geo.tileOy + ty * t;
      ctx.fillStyle = b.floor;
      ctx.fillRect(px, py, t + 0.5, t + 0.5);
      // Material zone stain, eased at blob edges. Tile -> nearest
      // cell so passage tiles inherit their corridor's zone.
      const zone = zoneAt(world,
        Math.max(0, Math.min(maze.w - 1, Math.round((tx - 1) / 2))),
        Math.max(0, Math.min(maze.h - 1, Math.round((ty - 1) / 2))));
      if (zone) {
        ctx.fillStyle = `rgba(${ZONES[zone.kind].fill},${(0.85 * zone.strength).toFixed(3)})`;
        ctx.fillRect(px, py, t + 0.5, t + 0.5);
        // Specular streak on flooded cell tiles: water catching light.
        if (zone.kind === 'flooded' && info.cellX !== undefined
          && hash2(tx, ty, 43) > 0.45) {
          ctx.strokeStyle = `rgba(46,156,201,${(0.65 * zone.strength).toFixed(3)})`; // #2E9CC9 sheen
          ctx.lineWidth = Math.max(1.2, t * 0.07);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px + t * 0.2, py + t * (0.35 + hash2(tx, ty, 44) * 0.3));
          ctx.lineTo(px + t * 0.62, py + t * (0.3 + hash2(ty, tx, 45) * 0.3));
          ctx.stroke();
        }
      }
      // Rare worn-stone decals only (v11: cut ~80%).
      const variant = hash2(tx * 7 + 3, ty * 11 + 5, 31 + world.levelIndex);
      if (variant > 0.965) {
        // Crack: a jagged dark polyline across the tile.
        ctx.strokeStyle = 'rgba(70,52,30,0.55)';
        ctx.lineWidth = Math.max(1, t * 0.045);
        ctx.beginPath();
        let cxp = px + t * (0.1 + hash2(tx, ty, 32) * 0.3);
        let cyp = py + t * 0.08;
        ctx.moveTo(cxp, cyp);
        for (let seg = 0; seg < 3; seg++) {
          cxp += (hash2(tx + seg, ty, 33) - 0.35) * t * 0.4;
          cyp += t * 0.28;
          ctx.lineTo(cxp, cyp);
        }
        ctx.stroke();
      } else if (variant > 0.945) {
        // Moss creeping in from one corner.
        ctx.fillStyle = 'rgba(70,130,80,0.45)';
        const mx = px + (hash2(tx, ty, 34) > 0.5 ? t * 0.85 : t * 0.15);
        const my = py + (hash2(ty, tx, 35) > 0.5 ? t * 0.85 : t * 0.15);
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(mx + (hash2(tx + i, ty, 36) - 0.5) * t * 0.4,
            my + (hash2(tx, ty + i, 37) - 0.5) * t * 0.4,
            t * (0.09 + hash2(i, tx, 38) * 0.09), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (variant > 0.925) {
        // Damp stain: a soft cool ellipse (tinted neutral, no mud).
        ctx.fillStyle = 'rgba(52,64,84,0.30)';
        ctx.beginPath();
        ctx.ellipse(px + t * (0.3 + hash2(tx, ty, 39) * 0.4),
          py + t * (0.3 + hash2(ty, tx, 40) * 0.4),
          t * 0.34, t * 0.22, hash2(tx, ty, 41) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Junction medallion / woven rug on some cell tiles.
      if (info.cellX !== undefined
        && neighbours(maze, info.cellX, info.cellY).length >= 3
        && hash2(info.cellX, info.cellY, 41) > 0.95) {
        const cx = px + t / 2;
        const cy = py + t / 2;
        if (hash2(info.cellX, info.cellY, 42) > 0.5) {
          ctx.fillStyle = b.rug;
          roundRect(ctx, px + t * 0.08, py + t * 0.08, t * 0.84, t * 0.84, t * 0.1);
          ctx.fill();
          ctx.strokeStyle = 'rgba(247,236,201,0.85)';
          ctx.lineWidth = Math.max(1.2, t * 0.06);
          roundRect(ctx, px + t * 0.2, py + t * 0.2, t * 0.6, t * 0.6, t * 0.08);
          ctx.stroke();
          ctx.fillStyle = 'rgba(247,236,201,0.9)';
          ctx.beginPath();
          ctx.moveTo(cx, cy - t * 0.18);
          ctx.lineTo(cx + t * 0.18, cy);
          ctx.lineTo(cx, cy + t * 0.18);
          ctx.lineTo(cx - t * 0.18, cy);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.strokeStyle = b.accent;
          ctx.globalAlpha = 0.4;
          ctx.lineWidth = Math.max(1.4, t * 0.07);
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.36, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      // Biome floor extra on cell tiles.
      if (info.cellX !== undefined) {
        const roll = hash2(info.cellX, info.cellY, 51);
        if (biomeIndex(world) === 1 && roll > 0.9) {
          // Puddle with a reflection streak.
          ctx.fillStyle = 'rgba(70,150,180,0.5)';
          ctx.beginPath();
          ctx.ellipse(px + t / 2, py + t / 2, t * 0.4, t * 0.26, 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(230,250,255,0.8)';
          ctx.lineWidth = Math.max(1.2, t * 0.06);
          ctx.beginPath();
          ctx.moveTo(px + t * 0.28, py + t * 0.44);
          ctx.lineTo(px + t * 0.58, py + t * 0.4);
          ctx.stroke();
        } else if (biomeIndex(world) === 4 && roll > 0.92) {
          ctx.fillStyle = 'rgba(181,123,255,0.55)';
          ctx.beginPath();
          ctx.moveTo(px + t / 2, py + t * 0.28);
          ctx.lineTo(px + t * 0.66, py + t / 2);
          ctx.lineTo(px + t / 2, py + t * 0.72);
          ctx.lineTo(px + t * 0.34, py + t / 2);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Charted/uncharted value is the darkness overlay's job now
      // (cool slate vs near-navy); the base floor stays one surface.
    }
  }
  // Start marker: inked ring on the start tile.
  const sx = geo.tileOx + (maze.start.x * 2 + 1.5) * t;
  const sy = geo.tileOy + (maze.start.y * 2 + 1.5) * t;
  ctx.strokeStyle = 'rgba(90,64,32,0.85)';
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.beginPath();
  ctx.arc(sx, sy, t * 0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(90,64,32,0.85)';
  ctx.beginPath();
  ctx.arc(sx, sy, Math.max(1.8, t * 0.08), 0, Math.PI * 2);
  ctx.fill();
}

// Walls as CONTINUOUS SHAPES (v11): neighbouring wall tiles merge
// into one dark mass — no per-tile seam, no bevel grid. Depth comes
// only where wall meets floor: a wall tile with floor to its south
// gets a darker front lip (bottom 35%), a 1px bright edge above the
// lip, and a 4px soft shadow cast onto the floor. Nothing overlaps
// the corridor, so no painter sorting and sprites/gates never clip.
export function drawArtWalls(ctx, world, geo) {
  const b = biomeFor(world);
  const t = geo.tile;
  const blocks = [];
  for (let ty = 0; ty < geo.tilesH; ty++) {
    for (let tx = 0; tx < geo.tilesW; tx++) {
      const info = tileInfo(world, tx, ty);
      if (info.block) blocks.push({ tx, ty, lit: info.lit });
    }
  }
  const isFloor = (tx, ty) => tx >= 0 && ty >= 0
    && tx < geo.tilesW && ty < geo.tilesH && !tileInfo(world, tx, ty).block;
  // Soft shadows first, only where a wall face meets floor south.
  for (const { tx, ty } of blocks) {
    if (!isFloor(tx, ty + 1)) continue;
    const x = geo.tileOx + tx * t;
    const y = geo.tileOy + (ty + 1) * t;
    const grad = ctx.createLinearGradient(0, y, 0, y + 5);
    grad.addColorStop(0, 'rgba(6,10,20,0.42)');
    grad.addColorStop(1, 'rgba(6,10,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, t + 0.5, 5);
  }
  const lipH = t * 0.35;
  for (const { tx, ty, lit } of blocks) {
    const x = geo.tileOx + tx * t;
    const y = geo.tileOy + ty * t;
    const shade = hash2(tx * 3 + 1, ty * 5 + 2, 7 + world.levelIndex);
    const southFloor = isFloor(tx, ty + 1);
    // One flat top colour across the whole wall mass.
    ctx.fillStyle = b.blockTop;
    ctx.fillRect(x, y, t + 0.5, t + 0.5);
    if (southFloor) {
      // Front lip: bottom 35% darker face, bright edge above it.
      ctx.fillStyle = b.blockFront;
      ctx.fillRect(x, y + t - lipH, t + 0.5, lipH + 0.5);
      ctx.fillStyle = `rgba(${b.rim},0.85)`;
      ctx.fillRect(x, y + t - lipH - 1, t + 0.5, 1.4);
    }
    // Whisper of tone variation (±1.5%) so the mass is not dead flat
    // up close, invisible as tiles at thumbnail size.
    ctx.fillStyle = shade > 0.5
      ? `rgba(255,252,238,${(shade - 0.5) * 0.03})`
      : `rgba(8,10,20,${(0.5 - shade) * 0.03})`;
    ctx.fillRect(x, y, t + 0.5, southFloor ? t - lipH : t + 0.5);
    // Surface detail: a rare accent only (v11 decals cut ~80%).
    const flecks = shade > 0.97 ? 1 : 0;
    for (let i = 0; i < flecks; i++) {
      const fx = x + (0.14 + hash2(tx * 9 + i, ty, 11) * 0.72) * t;
      const fy = y + (0.12 + hash2(tx, ty * 9 + i, 13) * 0.5) * t;
      if (biomeIndex(world) === 3) {
        ctx.fillStyle = '#e0aa3e'; // brass rivet
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.6, t * 0.07), 0, Math.PI * 2);
        ctx.fill();
      } else if (biomeIndex(world) === 0 && i === 0 && shade > 0.82) {
        ctx.fillStyle = '#ff8fb0'; // hedge flower
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.8, t * 0.09), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe9a8';
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1, t * 0.04), 0, Math.PI * 2);
        ctx.fill();
      } else if (biomeIndex(world) >= 2) {
        ctx.fillStyle = i === 0 ? b.accent : 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.3, t * 0.055), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.28)' : b.tuft;
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.5, t * 0.075), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // No seam, no per-tile dim: the darkness overlay owns value,
    // and neighbouring walls must merge into one continuous mass.
    void lit;
  }
}

// --- Props on block tops ---------------------------------------------
// Seeded, spaced block tiles carry torches, banners, plants, trees,
// bookshelves, standing stones, crates and barrels. Modest counts so
// the block grid itself stays the loudest thing on stage.

function blockTiles(world, geo) {
  const out = [];
  for (let ty = 0; ty < geo.tilesH; ty++) {
    for (let tx = 0; tx < geo.tilesW; tx++) {
      if (tileInfo(world, tx, ty).block) out.push({ tx, ty });
    }
  }
  return out;
}

// Pick spaced tiles by seeded rank (greedy, min Chebyshev distance).
function pickSpaced(candidates, count, minDist, seedSalt) {
  const ranked = candidates
    .map((c) => ({ ...c, rank: hash2(c.tx, c.ty, seedSalt) }))
    .sort((a, b2) => a.rank - b2.rank);
  const picked = [];
  for (const c of ranked) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.max(Math.abs(p.tx - c.tx), Math.abs(p.ty - c.ty)) >= minDist)) {
      picked.push(c);
    }
  }
  return picked;
}

function drawCrate(ctx, cx, cy, s) {
  ctx.fillStyle = '#a97a44';
  roundRect(ctx, cx - s * 0.24, cy - s * 0.26, s * 0.48, s * 0.46, 3);
  ctx.fill();
  ctx.strokeStyle = '#6e4c22';
  ctx.lineWidth = Math.max(1.6, s * 0.045);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.24, cy - s * 0.26);
  ctx.lineTo(cx + s * 0.24, cy + s * 0.2);
  ctx.moveTo(cx + s * 0.24, cy - s * 0.26);
  ctx.lineTo(cx - s * 0.24, cy + s * 0.2);
  ctx.stroke();
}

function drawBarrel(ctx, cx, cy, s) {
  ctx.fillStyle = '#8a5f33';
  ctx.beginPath();
  ctx.ellipse(cx, cy, s * 0.23, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b98d4f';
  ctx.beginPath();
  ctx.ellipse(cx, cy - s * 0.24, s * 0.2, s * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3520';
  ctx.lineWidth = Math.max(1.6, s * 0.05);
  for (const dy of [-0.12, 0.1]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * dy, s * 0.23, s * 0.1, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
}

function drawPlant(ctx, cx, cy, s, b) {
  ctx.fillStyle = '#b5533c';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.17, cy + s * 0.02);
  ctx.lineTo(cx + s * 0.17, cy + s * 0.02);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.28);
  ctx.lineTo(cx - s * 0.12, cy + s * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f3f2a';
  ctx.fillRect(cx - s * 0.19, cy - s * 0.05, s * 0.38, s * 0.09);
  ctx.strokeStyle = b.tuft;
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.04);
    ctx.quadraticCurveTo(cx + i * s * 0.1, cy - s * 0.3,
      cx + i * s * 0.16, cy - s * (0.34 - Math.abs(i) * 0.05));
    ctx.stroke();
  }
  ctx.fillStyle = b.tuft;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * s * 0.16, cy - s * (0.36 - Math.abs(i) * 0.05),
      Math.max(2, s * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
}

// A little round tree growing out of a hedge block (L1 signature).
function drawTree(ctx, cx, cy, s) {
  ctx.fillStyle = '#6e4c22';
  ctx.fillRect(cx - s * 0.045, cy - s * 0.08, s * 0.09, s * 0.3);
  const blobs = [[0, -0.34, 0.3], [-0.2, -0.18, 0.22], [0.2, -0.18, 0.22], [0, -0.12, 0.26]];
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = '#2e7d3c';
    ctx.beginPath();
    ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,230,140,0.5)';
    ctx.beginPath();
    ctx.arc(cx + dx * s - r * s * 0.3, cy + dy * s - r * s * 0.35, r * s * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff8fb0';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(cx + (hash2(i, 3, 77) - 0.5) * s * 0.55,
      cy - s * (0.14 + hash2(i, 5, 78) * 0.4), Math.max(1.6, s * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBookshelf(ctx, cx, cy, s) {
  ctx.fillStyle = '#5e4126';
  roundRect(ctx, cx - s * 0.34, cy - s * 0.42, s * 0.68, s * 0.78, 3);
  ctx.fill();
  const spines = ['#b5533c', '#2a6d8f', '#c9962e', '#5d9c6a', '#7a3c5e', '#e8d9ae'];
  for (let shelf = 0; shelf < 2; shelf++) {
    const sy = cy - s * 0.34 + shelf * s * 0.38;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = spines[(i + shelf * 3) % spines.length];
      const bh = s * (0.24 + hash2(i, shelf, 71) * 0.08);
      ctx.fillRect(cx - s * 0.29 + i * s * 0.1, sy + s * 0.3 - bh, s * 0.075, bh);
    }
    ctx.fillStyle = '#7a5a34';
    ctx.fillRect(cx - s * 0.34, sy + s * 0.3, s * 0.68, s * 0.05);
  }
}

function drawStandingStone(ctx, cx, cy, s, b) {
  ctx.fillStyle = '#6a6076';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.18, cy + s * 0.3);
  ctx.lineTo(cx - s * 0.13, cy - s * 0.34);
  ctx.quadraticCurveTo(cx, cy - s * 0.46, cx + s * 0.14, cy - s * 0.32);
  ctx.lineTo(cx + s * 0.19, cy + s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.13, cy - s * 0.34);
  ctx.quadraticCurveTo(cx, cy - s * 0.46, cx + s * 0.05, cy - s * 0.3);
  ctx.lineTo(cx - s * 0.02, cy + s * 0.3);
  ctx.lineTo(cx - s * 0.18, cy + s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = b.accent;
  ctx.lineWidth = Math.max(1.8, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.22);
  ctx.lineTo(cx, cy + s * 0.12);
  ctx.moveTo(cx, cy - s * 0.12);
  ctx.lineTo(cx + s * 0.1, cy - s * 0.2);
  ctx.moveTo(cx, cy - s * 0.02);
  ctx.lineTo(cx + s * 0.1, cy - s * 0.1);
  ctx.stroke();
}

export function drawProps(ctx, world, geo, t) {
  const b = biomeFor(world);
  const tile = geo.tile;
  const s = tile * 1.55; // prop drawing scale
  const blocks = blockTiles(world, geo);
  const centre = (c) => ({
    x: geo.tileOx + (c.tx + 0.5) * tile,
    y: geo.tileOy + (c.ty + 0.5) * tile,
  });

  // Standing props on block tops, away from the border ring.
  const inner = blocks.filter((c) => c.tx > 0 && c.ty > 0
    && c.tx < geo.tilesW - 1 && c.ty < geo.tilesH - 1);
  const kindsByLevel = [
    ['tree', 'plant', 'crate', 'tree', 'barrel', 'plant'],
    ['shelf', 'barrel', 'plant', 'shelf', 'crate', 'barrel'],
    ['stone', 'crate', 'stone', 'barrel', 'stone', 'crate'],
    ['crate', 'barrel', 'crate', 'barrel', 'crate', 'barrel'],
    ['stone', 'crate', 'stone', 'barrel', 'stone', 'crate'],
  ];
  const kinds = kindsByLevel[biomeIndex(world)];
  pickSpaced(inner, 5, 6, 61 + world.levelIndex).forEach((c, i) => {
    const { x: cx, y: cy } = centre(c);
    const kind = kinds[i % kinds.length];
    if (kind === 'tree') drawTree(ctx, cx, cy, s);
    else if (kind === 'plant') drawPlant(ctx, cx, cy, s, b);
    else if (kind === 'shelf') drawBookshelf(ctx, cx, cy, s * 0.92);
    else if (kind === 'stone') drawStandingStone(ctx, cx, cy, s, b);
    else if (kind === 'barrel') drawBarrel(ctx, cx, cy, s);
    else drawCrate(ctx, cx, cy, s);
  });

  // Torches standing on block tops, warm pools over the lanes.
  for (const c of pickSpaced(blocks, 5, 7, 81 + world.levelIndex)) {
    const { x: mx, y: my } = centre(c);
    const flicker = 0.85 + 0.15 * Math.sin(t * 9 + c.tx * 2.1 + c.ty);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pool = ctx.createRadialGradient(mx, my, 0, mx, my, tile * 2.2);
    pool.addColorStop(0, `rgba(255,176,84,${0.30 * flicker})`);
    pool.addColorStop(1, 'rgba(255,176,84,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(mx - tile * 2.2, my - tile * 2.2, tile * 4.4, tile * 4.4);
    ctx.restore();
    ctx.strokeStyle = '#4a3520';
    ctx.lineWidth = Math.max(2.5, tile * 0.14);
    ctx.beginPath();
    ctx.moveTo(mx, my + tile * 0.3);
    ctx.lineTo(mx, my - tile * 0.16);
    ctx.stroke();
    const flame = ctx.createRadialGradient(mx, my - tile * 0.4, 0, mx, my - tile * 0.4, tile * 0.55);
    flame.addColorStop(0, 'rgba(255,244,200,1)');
    flame.addColorStop(0.45, 'rgba(255,170,60,0.9)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.ellipse(mx, my - tile * 0.44, tile * 0.34 * flicker, tile * 0.55 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Banners hanging on block front faces (corridor tile below).
  if (world.levelIndex >= 1) {
    const faces = blocks.filter((c) => c.ty + 1 < geo.tilesH
      && !tileInfo(world, c.tx, c.ty + 1).block);
    for (const c of pickSpaced(faces, 3, 8, 91 + world.levelIndex)) {
      const x = geo.tileOx + c.tx * tile;
      const y = geo.tileOy + c.ty * tile;
      const mx = x + tile / 2;
      ctx.fillStyle = b.rug;
      ctx.beginPath();
      ctx.moveTo(mx - tile * 0.34, y + tile * 0.62);
      ctx.lineTo(mx + tile * 0.34, y + tile * 0.62);
      ctx.lineTo(mx + tile * 0.34, y + tile * 1.55);
      ctx.lineTo(mx, y + tile * 1.32);
      ctx.lineTo(mx - tile * 0.34, y + tile * 1.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(247,236,201,0.85)';
      ctx.lineWidth = Math.max(1.4, tile * 0.06);
      ctx.stroke();
      ctx.fillStyle = '#f7ecc9';
      ctx.beginPath();
      ctx.arc(mx, y + tile * 1.02, Math.max(2.6, tile * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Atmosphere: biome light wash, drifting motes, soft vignette.
export function drawAtmosphere(ctx, world, t) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wash = ctx.createRadialGradient(
    STAGE.x + STAGE.w * 0.18, STAGE.y + STAGE.h * 0.1, 0,
    STAGE.x + STAGE.w * 0.18, STAGE.y + STAGE.h * 0.1, STAGE.w * 0.75,
  );
  wash.addColorStop(0, biomeIndex(world) >= 2
    ? 'rgba(255,140,80,0.10)' : 'rgba(255,226,160,0.13)');
  wash.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  ctx.restore();
  const ember = biomeIndex(world) >= 2;
  for (let i = 0; i < 22; i++) {
    const seedX = hash2(i, 7, 101);
    const seedY = hash2(i, 13, 102);
    const drift = (t * (0.008 + hash2(i, 3, 103) * 0.014)) % 1;
    const x = STAGE.x + ((seedX + drift) % 1) * STAGE.w;
    const y = STAGE.y + ((seedY + Math.sin(t * 0.6 + i) * 0.012 + 1) % 1) * STAGE.h;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + i * 1.3));
    ctx.fillStyle = ember
      ? `rgba(255,150,70,${0.5 * twinkle})`
      : `rgba(255,240,200,${0.32 * twinkle})`;
    ctx.beginPath();
    ctx.arc(x, y, ember ? 2.1 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  const cx = STAGE.x + STAGE.w / 2;
  const cy = STAGE.y + STAGE.h / 2;
  const vig = ctx.createRadialGradient(cx, cy, STAGE.h * 0.42, cx, cy, STAGE.w * 0.62);
  vig.addColorStop(0, 'rgba(8,8,18,0)');
  vig.addColorStop(1, 'rgba(8,8,18,0.20)');
  ctx.fillStyle = vig;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
}

// Gilt corner brackets on the stage frame.
export function drawFrameCorners(ctx) {
  ctx.strokeStyle = '#c9962e';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const len = 34;
  const inset = 3;
  const corners = [
    [STAGE.x - inset, STAGE.y - inset, 1, 1],
    [STAGE.x + STAGE.w + inset, STAGE.y - inset, -1, 1],
    [STAGE.x - inset, STAGE.y + STAGE.h + inset, 1, -1],
    [STAGE.x + STAGE.w + inset, STAGE.y + STAGE.h + inset, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * len, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * len);
    ctx.stroke();
    ctx.fillStyle = '#c9962e';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- v10 darkness, v12 separation ------------------------------------
// A per-tile navy overlay. Inside the lantern radius the stage keeps
// its full warm reveal. Outside it, walls and floors darken by
// DIFFERENT rules so they never merge into the dark together:
//   wall mass  — gentle navy (charted 0.32 / uncharted 0.55), so the
//                vivid biome hue stays itself, clearly not darkness;
//   charted floor — slate-lavender wash (0.58) lifting the cream to
//                a pale ribbon: where you have been, drawn light;
//   uncharted floor — deep navy (0.92): the unknown stays dark.
// Explored-vs-unexplored contrast is the story, wall hue is the pop,
// and the glowing rims (drawWallRims, after this) trace the edges.
// The exit beacon and any lit (closed) gate punch small secondary
// holes in the dark, like the competitors' earned light.
export function drawDarkness(ctx, world, geo, lanternCells) {
  const t = geo.tile;
  const { player, maze } = world;
  // Secondary light holes in cell coordinates: exit + closed gates.
  const holes = [{ x: maze.exit.x + 0.5, y: maze.exit.y + 0.5, r: 1.9, strength: 0.9 }];
  for (const gate of maze.gates) {
    if (!gate.open) holes.push({ x: gate.x + 0.5, y: gate.y + 0.5, r: 1.3, strength: 0.65 });
  }
  for (let ty = 0; ty < geo.tilesH; ty++) {
    for (let tx = 0; tx < geo.tilesW; tx++) {
      const info = tileInfo(world, tx, ty);
      // Tile centre in cell coordinates (cell (x,y) centre = tile 2x+1).
      const cx = tx / 2;
      const cy = ty / 2;
      const dist = Math.hypot(cx - player.x, cy - player.y);
      // Lantern falloff: full reveal inside ~55% of the radius,
      // easing to the ambient level at ~1.35x it.
      const inner = lanternCells * 0.55;
      const outer = lanternCells * 1.35;
      let reveal = 1;
      if (dist > inner) {
        const k = Math.min(1, (dist - inner) / Math.max(0.001, outer - inner));
        reveal = 1 - k * k * (3 - 2 * k); // smoothstep
      }
      for (const hole of holes) {
        const hd = Math.hypot(cx - hole.x, cy - hole.y);
        if (hd < hole.r) reveal = Math.max(reveal, hole.strength * (1 - hd / hole.r));
      }
      let ambient;
      let tint;
      if (info.block) {
        ambient = info.lit ? 0.32 : 0.60;
        tint = '8,14,34';
      } else if (info.lit) {
        ambient = 0.62;
        tint = '92,100,152'; // slate-lavender ribbon
      } else {
        ambient = 0.92;
        tint = '8,13,32'; // deep navy unknown
      }
      const alpha = ambient * (1 - reveal);
      if (alpha < 0.01) continue;
      ctx.fillStyle = `rgba(${tint},${alpha.toFixed(3)})`;
      ctx.fillRect(geo.tileOx + tx * t, geo.tileOy + ty * t, t + 0.5, t + 0.5);
    }
  }
}

// Emissive corridor-facing rims, painted AFTER the darkness so the
// wall/floor boundary glows out of the dark (v12: 2px high-chroma
// core over a soft wide halo stroke, layered alpha instead of
// shadowBlur). Only edges that face a corridor tile get a rim; rims
// near the lantern burn brighter, far rims still read. Edges are
// bucketed by brightness so each pass is a handful of strokes.
export function drawWallRims(ctx, world, geo) {
  const b = biomeFor(world);
  const t = geo.tile;
  const { player } = world;
  const buckets = [[], [], [], []]; // far .. near
  for (let ty = 0; ty < geo.tilesH; ty++) {
    for (let tx = 0; tx < geo.tilesW; tx++) {
      if (!tileInfo(world, tx, ty).block) continue;
      const x = geo.tileOx + tx * t;
      const y = geo.tileOy + ty * t;
      const dist = Math.hypot(tx / 2 - player.x, ty / 2 - player.y);
      const near = Math.max(0, 1 - dist / 7);
      const bucket = buckets[Math.min(3, Math.floor(near * 4))];
      const edges = [
        [0, -1, x, y + 1, x + t, y + 1],              // top
        [0, 1, x, y + t - 1, x + t, y + t - 1],      // bottom
        [-1, 0, x + 1, y, x + 1, y + t],              // left
        [1, 0, x + t - 1, y, x + t - 1, y + t],      // right
      ];
      for (const [dx, dy, x1, y1, x2, y2] of edges) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (nx < 0 || ny < 0 || nx >= geo.tilesW || ny >= geo.tilesH) continue;
        if (tileInfo(world, nx, ny).block) continue;
        bucket.push(x1, y1, x2, y2);
      }
    }
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // Halo pass first (wide, faint), then the 2px core (narrow, hot).
  const passes = [
    { width: Math.max(5, t * 0.24), alphas: [0.05, 0.08, 0.12, 0.17] },
    { width: Math.max(2, t * 0.09), alphas: [0.38, 0.52, 0.68, 0.90] },
  ];
  for (const pass of passes) {
    ctx.lineWidth = pass.width;
    buckets.forEach((bucket, i) => {
      if (!bucket.length) return;
      ctx.strokeStyle = `rgba(${b.rim},${pass.alphas[i]})`;
      ctx.beginPath();
      for (let j = 0; j < bucket.length; j += 4) {
        ctx.moveTo(bucket[j], bucket[j + 1]);
        ctx.lineTo(bucket[j + 2], bucket[j + 3]);
      }
      ctx.stroke();
    });
  }
  ctx.restore();
}
