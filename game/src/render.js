// Maze rendering: tile-block walls under a low-key night (v10). The
// lantern pool earns the only full-bright warm reveal; charted lanes
// sit at muted slate, uncharted lanes near-navy, and emissive block
// rims plus a gold breadcrumb trail keep the structure traceable in
// the dark. The mint exit beacon and the little hooded cartographer
// with an oil ring stay bright above the darkness.

import {
  FOOTER, KEY_COLORS, LEVELS, PALETTE, STAGE, TOP_BAR_H, VIEW_H, VIEW_W,
} from './config.js';
import { DIR, cellIndex } from './maze.js';
import { exitHint, ghostPosition, lanternRadius } from './world.js';
import {
  drawArtFloor, drawArtWalls, drawAtmosphere, drawDarkness,
  drawFrameCorners, drawProps, drawStageBackdrop, drawWallRims,
} from './art.js';

// Pixel geometry of the maze inside the stage box. The stage is a
// TILE grid, (2W+1) x (2H+1) tiles for a W x H cell maze: every
// other tile is a full wall block, corridor lanes are the floor
// tiles between them. Cell (x,y) centres on tile (2x+1, 2y+1).
// `cell` stays 2 tiles so cell-space positions (player, shades,
// pickups) map with the same formula as before; `ox/oy` are shifted
// half a tile so cell centres land on their tile centres.
export function mazeGeometry(world) {
  const tilesW = world.maze.w * 2 + 1;
  const tilesH = world.maze.h * 2 + 1;
  const tile = Math.min(STAGE.w / tilesW, STAGE.h / tilesH);
  const tileOx = STAGE.x + (STAGE.w - tile * tilesW) / 2;
  const tileOy = STAGE.y + (STAGE.h - tile * tilesH) / 2;
  return {
    tile,
    tilesW,
    tilesH,
    tileOx,
    tileOy,
    cell: tile * 2,
    ox: tileOx + tile / 2,
    oy: tileOy + tile / 2,
  };
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#1d2b3a');
  grad.addColorStop(1, '#101a26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Top strip: title, level progress dots, live score and par time.
export function drawTopBar(ctx, world, score) {
  ctx.fillStyle = '#0d1622';
  ctx.fillRect(0, 0, VIEW_W, TOP_BAR_H);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, TOP_BAR_H - 3, VIEW_W, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166'; // title gold pops off the navy bar
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('LANTERN ATLAS', 20, TOP_BAR_H / 2 + 1);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#c9b98a';
  ctx.fillText(`Level ${world.levelIndex + 1} · ${world.level.name}`, 330, TOP_BAR_H / 2 + 2);

  // Campaign progress dots, one per level.
  for (let i = 0; i < LEVELS.length; i++) {
    const x = 596 + i * 27;
    ctx.beginPath();
    ctx.arc(x, TOP_BAR_H / 2, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < world.levelIndex ? PALETTE.gold
      : i === world.levelIndex ? PALETTE.mint : '#3a4a5c';
    ctx.fill();
    ctx.fillStyle = '#101a26';
    ctx.font = 'bold 10px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, TOP_BAR_H / 2 + 1);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#c9b98a';
  // Tabular condensed numerals: game-HUD, not bookish serif.
  ctx.font = '14px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`PAR ${formatTime(world.level.par)}`, 1030, TOP_BAR_H / 2 + 1);
  ctx.fillStyle = '#f7ecc9';
  ctx.font = 'bold 27px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(`SCORE ${score}`, VIEW_W - 20, TOP_BAR_H / 2 + 1);
  ctx.textAlign = 'left';
}

function drawChalkMarks(ctx, world, geo) {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(2.5, geo.tile * 0.16);
  ctx.lineCap = 'round';
  for (const mark of world.chalkMarks) {
    const cx = geo.ox + (mark.x + 0.5) * geo.cell;
    const cy = geo.oy + (mark.y + 0.5) * geo.cell;
    const len = geo.tile * 0.42;
    const dx = mark.dx || 1;
    const dy = mark.dy || 0;
    const norm = Math.hypot(dx, dy) || 1;
    const ux = dx / norm;
    const uy = dy / norm;
    ctx.beginPath();
    ctx.moveTo(cx - ux * len, cy - uy * len);
    ctx.lineTo(cx + ux * len, cy + uy * len);
    ctx.stroke();
    // Arrow head.
    const hx = cx + ux * len;
    const hy = cy + uy * len;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(hx - ux * len * 0.55 - uy * len * 0.4, hy - uy * len * 0.55 + ux * len * 0.4);
    ctx.lineTo(hx - ux * len * 0.55 + uy * len * 0.4, hy - uy * len * 0.55 - ux * len * 0.4);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawKeyIcon(ctx, x, y, size, colour) {
  // Dark under-stroke first so a brass key reads on cream parchment
  // and on the pale maze floor alike.
  for (const pass of ['#3a2a12', colour]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.strokeStyle = pass;
    ctx.fillStyle = pass;
    ctx.lineWidth = size * (pass === colour ? 0.16 : 0.27);
  ctx.beginPath();
  ctx.arc(-size * 0.32, 0, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.05, 0);
  ctx.lineTo(size * 0.55, 0);
  ctx.stroke();
    ctx.fillRect(size * 0.3, 0, size * 0.14, size * 0.3);
    ctx.fillRect(size * 0.48, 0, size * 0.14, size * 0.38);
    ctx.restore();
  }
}

function drawPickups(ctx, world, geo, t) {
  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    const cx = geo.ox + (pickup.x + 0.5) * geo.cell;
    const bob = Math.sin(t * 3 + pickup.x * 1.7 + pickup.y) * geo.tile * 0.07;
    const cy = geo.oy + (pickup.y + 0.5) * geo.cell + bob;
    const s = geo.tile * 1.38;
    // Soft halo so pickups read at thumbnail size.
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.55);
    halo.addColorStop(0, 'rgba(255,220,130,0.55)');
    halo.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - s * 0.55, cy - s * 0.55, s * 1.1, s * 1.1);

    if (pickup.kind === 'key') {
      // Dark disc behind the key so it pops off the pale floor.
      ctx.fillStyle = 'rgba(35,26,16,0.88)';
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = KEY_COLORS[pickup.colourIndex];
      ctx.lineWidth = Math.max(2.5, s * 0.07);
      ctx.stroke();
      drawKeyIcon(ctx, cx, cy, s * 1.05, KEY_COLORS[pickup.colourIndex]);
    } else if (pickup.kind === 'oil') {
      // Amber flask.
      ctx.fillStyle = '#8a5a1d';
      roundRect(ctx, cx - s * 0.1, cy - s * 0.34, s * 0.2, s * 0.14, 2);
      ctx.fill();
      ctx.fillStyle = '#f59b23';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.09, cy - s * 0.22);
      ctx.lineTo(cx + s * 0.09, cy - s * 0.22);
      ctx.lineTo(cx + s * 0.24, cy + s * 0.05);
      ctx.lineTo(cx + s * 0.24, cy + s * 0.3);
      ctx.quadraticCurveTo(cx, cy + s * 0.42, cx - s * 0.24, cy + s * 0.3);
      ctx.lineTo(cx - s * 0.24, cy + s * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(cx - s * 0.1, cy + s * 0.08, s * 0.05, s * 0.13, 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Chalk sticks.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(0.5);
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -s * 0.3, -s * 0.09, s * 0.6, s * 0.16, s * 0.06);
      ctx.fill();
      ctx.rotate(-0.9);
      ctx.fillStyle = '#e8e2d2';
      roundRect(ctx, -s * 0.3, -s * 0.08, s * 0.55, s * 0.15, s * 0.06);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawGates(ctx, world, geo) {
  for (const gate of world.maze.gates) {
    const d = DIR[gate.dir];
    const gx = geo.ox + (gate.x + 0.5 + d.dx * 0.5) * geo.cell;
    const gy = geo.oy + (gate.y + 0.5 + d.dy * 0.5) * geo.cell;
    const colour = KEY_COLORS[gate.colourIndex];
    const s = geo.tile * 1.5; // gate fills its corridor tile, lock oversized
    ctx.save();
    ctx.translate(gx, gy);
    if (d.dy !== 0) ctx.rotate(Math.PI / 2);
    if (gate.open) {
      // Both leaves swung flat against the corridor walls: still a
      // full-size coloured gate, just open, with its padlock undone.
      ctx.fillStyle = 'rgba(30,20,10,0.55)';
      roundRect(ctx, -s * 0.62, -s * 0.52, s * 1.24, s * 1.04, s * 0.08);
      ctx.fill();
      for (const side of [-1, 1]) {
        const leafX = side < 0 ? -s * 0.62 : s * 0.34;
        ctx.fillStyle = colour;
        ctx.fillRect(leafX, -s * 0.52, s * 0.28, s * 1.04);
        ctx.fillStyle = 'rgba(30,20,10,0.85)';
        for (const ry of [-0.34, 0, 0.34]) {
          ctx.fillRect(leafX + s * 0.04, ry * s - s * 0.045, s * 0.2, s * 0.09);
        }
      }
      ctx.strokeStyle = '#fff6dd';
      ctx.lineWidth = Math.max(3, s * 0.1);
      ctx.beginPath();
      ctx.arc(s * 0.14, -s * 0.3, s * 0.16, Math.PI * 0.9, Math.PI * 2.1);
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      roundRect(ctx, -s * 0.16, -s * 0.16, s * 0.42, s * 0.36, s * 0.07);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(s * 0.05, s * 0.0, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Halo so the locked gate pops at thumbnail size.
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 1.0);
      halo.addColorStop(0, 'rgba(255,220,130,0.65)');
      halo.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      // Barred gate sealing the whole corridor: dark backing, thick
      // colour posts and rails, big padlock in the middle.
      ctx.fillStyle = 'rgba(30,20,10,0.92)';
      roundRect(ctx, -s * 0.3, -s * 0.52, s * 0.6, s * 1.04, s * 0.08);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.fillRect(-s * 0.27, -s * 0.52, s * 0.15, s * 1.04);
      ctx.fillRect(s * 0.12, -s * 0.52, s * 0.15, s * 1.04);
      for (const ry of [-0.42, 0, 0.42]) {
        ctx.fillRect(-s * 0.3, ry * s - s * 0.065, s * 0.6, s * 0.13);
      }
      // Padlock, oversized so the lock reads at 768px.
      ctx.strokeStyle = '#fff6dd';
      ctx.lineWidth = Math.max(3.5, s * 0.12);
      ctx.beginPath();
      ctx.arc(0, -s * 0.12, s * 0.18, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      roundRect(ctx, -s * 0.24, -s * 0.12, s * 0.48, s * 0.4, s * 0.08);
      ctx.fill();
      ctx.strokeStyle = 'rgba(58,42,18,0.8)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.085, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.035, s * 0.05, s * 0.07, s * 0.15);
    }
    ctx.restore();
  }
}

// The exit: a big mint beacon with a light beam and EXIT label, drawn
// after the lantern dimming so it is unmissable in every frame. Mint
// stands apart from the warm gold family (v11 colour discipline).
function drawExit(ctx, world, geo, t) {
  const { exit } = world.maze;
  // Beacon glow stays inside the maze rectangle, never the header.
  ctx.save();
  ctx.beginPath();
  ctx.rect(geo.tileOx, geo.tileOy, geo.tilesW * geo.tile, geo.tilesH * geo.tile);
  ctx.clip();
  const cx = geo.ox + (exit.x + 0.5) * geo.cell;
  const cy = geo.oy + (exit.y + 0.5) * geo.cell;
  const s = geo.tile * 2.0;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  // Mint halo over the darkness, matched to the beam.
  drawHalo(ctx, cx, cy, geo.cell * 2.1, '82,224,160', 0.46 + pulse * 0.10); // #52E0A0

  // Light beam rising from the beacon: strong but still a beam,
  // not a smear (v12 alpha ~0.35 at the base).
  const beam = ctx.createLinearGradient(0, cy - s * 3.4, 0, cy);
  beam.addColorStop(0, 'rgba(82,224,160,0)');
  beam.addColorStop(1, `rgba(82,224,160,${0.30 + pulse * 0.10})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.16, cy);
  ctx.lineTo(cx - s * 0.55, cy - s * 3.4);
  ctx.lineTo(cx + s * 0.55, cy - s * 3.4);
  ctx.lineTo(cx + s * 0.16, cy);
  ctx.closePath();
  ctx.fill();

  // Pulsing rings on the floor.
  ctx.strokeStyle = `rgba(82,224,160,${0.75 - pulse * 0.4})`;
  ctx.lineWidth = Math.max(2.5, s * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, s * (0.42 + pulse * 0.22), 0, Math.PI * 2);
  ctx.stroke();

  // Stone archway framing the beacon, with worn steps below.
  ctx.fillStyle = 'rgba(60,44,30,0.35)';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * (0.4 + i * 0.13), s * (0.42 + i * 0.13), s * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#7a6248';
  ctx.lineWidth = Math.max(4, s * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.44, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.44, cy - s * 0.3);
  ctx.quadraticCurveTo(cx, cy - s * 0.78, cx + s * 0.44, cy - s * 0.3);
  ctx.lineTo(cx + s * 0.44, cy + s * 0.42);
  ctx.stroke();
  ctx.strokeStyle = '#a98a5f';
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.44, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.44, cy - s * 0.3);
  ctx.quadraticCurveTo(cx, cy - s * 0.78, cx + s * 0.44, cy - s * 0.3);
  ctx.lineTo(cx + s * 0.44, cy + s * 0.42);
  ctx.stroke();
  // Keystone.
  ctx.fillStyle = PALETTE.mint;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.82);
  ctx.lineTo(cx + s * 0.1, cy - s * 0.62);
  ctx.lineTo(cx - s * 0.1, cy - s * 0.62);
  ctx.closePath();
  ctx.fill();

  // Beacon tower: stone base, mint lamp.
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.18, cy - s * 0.05);
  ctx.lineTo(cx + s * 0.18, cy - s * 0.05);
  ctx.lineTo(cx + s * 0.3, cy + s * 0.42);
  ctx.closePath();
  ctx.fill();
  const lampGlow = ctx.createRadialGradient(cx, cy - s * 0.28, 0, cx, cy - s * 0.28, s * 0.85);
  lampGlow.addColorStop(0, 'rgba(234,255,244,0.95)'); // #EAFFF4 white-hot core
  lampGlow.addColorStop(0.35, 'rgba(82,224,160,0.55)');
  lampGlow.addColorStop(1, 'rgba(82,224,160,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(cx - s * 0.85, cy - s * 1.13, s * 1.7, s * 1.7);
  ctx.fillStyle = PALETTE.mint;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.28, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafff4'; // white-hot core
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.28, s * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // EXIT label pill above the lamp.
  const labelW = Math.max(60, s * 1.5);
  const labelH = Math.max(23, s * 0.52);
  // The exit sits in the top row, so the label hangs left of the lamp
  // where neither the stage edge nor the beam can clip it.
  const lx = Math.max(STAGE.x + 2, cx - labelW - s * 0.55);
  const ly = cy - s * 0.28 - labelH / 2;
  ctx.fillStyle = PALETTE.mintDark;
  roundRect(ctx, lx, ly, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.mint;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(14, s * 0.36)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', lx + labelW / 2, ly + labelH / 2 + 1);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawShade(ctx, shade, geo, t) {
  const cx = geo.ox + shade.x * geo.cell;
  const cy = geo.oy + shade.y * geo.cell;
  const s = geo.tile * 1.5;
  // Violet halo: the shade carries its own cold light in the dark.
  drawHalo(ctx, cx, cy, geo.cell * 1.9, '181,123,255', 0.52);
  const wobble = Math.sin(t * 4 + shade.phase) * s * 0.04;
  // Ground shadow.
  ctx.fillStyle = 'rgba(20,12,30,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wispy tail trailing behind the body.
  for (let i = 1; i <= 3; i++) {
    ctx.fillStyle = `rgba(54,40,84,${0.32 - i * 0.08})`;
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(t * 3 + shade.phase + i) * s * 0.08,
      cy + s * (0.34 + i * 0.14), s * (0.3 - i * 0.06), s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Smoky body with a tattered hem — a clear dark silhouette.
  const bodyGrad = ctx.createLinearGradient(cx, cy - s * 0.46, cx, cy + s * 0.4);
  bodyGrad.addColorStop(0, 'rgba(66,50,102,0.96)');
  bodyGrad.addColorStop(1, 'rgba(30,22,46,0.94)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.34, cy + s * 0.38 + wobble);
  ctx.quadraticCurveTo(cx - s * 0.42, cy - s * 0.3, cx, cy - s * 0.46);
  ctx.quadraticCurveTo(cx + s * 0.42, cy - s * 0.3, cx + s * 0.34, cy + s * 0.38 - wobble);
  for (let i = 3; i >= 0; i--) {
    const fx = cx + (i / 3 - 0.5) * s * 0.62;
    ctx.lineTo(fx, cy + s * (0.24 + (i % 2) * 0.16) + wobble * (i % 2 ? 1 : -1));
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,120,220,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Glowing amber eyes.
  for (const side of [-1, 1]) {
    const ex = cx + side * s * 0.14;
    const ey = cy - s * 0.16;
    const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, s * 0.16);
    glow.addColorStop(0, 'rgba(255,190,60,0.95)');
    glow.addColorStop(1, 'rgba(255,190,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - s * 0.16, ey - s * 0.16, s * 0.32, s * 0.32);
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(2.5, s * 0.055), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world, geo, t) {
  const { player } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  const s = geo.tile * 1.55; // ~1.1 tiles wide, taller than wide, drawn above
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * s * 0.07 : Math.sin(t * 2) * s * 0.02;
  const blink = player.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;

  // Dash streak.
  for (const point of world.trail) {
    const alpha = Math.max(0, point.life) * 0.5;
    ctx.fillStyle = `rgba(255,190,90,${alpha})`;
    ctx.beginPath();
    ctx.arc(geo.ox + point.x * geo.cell, geo.oy + point.y * geo.cell, geo.tile * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Oil ring: remaining lantern oil as an arc around the cartographer,
  // green to amber to red as it drains.
  const ringR = geo.tile * 0.54;
  ctx.lineWidth = Math.max(3, s * 0.09);
  ctx.strokeStyle = 'rgba(20,16,8,0.55)';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  const oilColour = world.oil > 45 ? PALETTE.oilGood : world.oil > 20 ? PALETTE.gold : PALETTE.oilLow;
  ctx.strokeStyle = oilColour;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + (world.oil / 100) * Math.PI * 2);
  ctx.stroke();

  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(40,28,10,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.38, s * 0.3, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak with shaded folds and a gilt hem.
  const cloakGrad = ctx.createLinearGradient(cx - s * 0.3, cy, cx + s * 0.3, cy);
  cloakGrad.addColorStop(0, '#1d4a73');
  cloakGrad.addColorStop(0.45, '#35719f');
  cloakGrad.addColorStop(1, '#1d4a73');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy + s * 0.4 - bob);
  ctx.quadraticCurveTo(cx - s * 0.36, cy - s * 0.28 - bob, cx, cy - s * 0.42 - bob);
  ctx.quadraticCurveTo(cx + s * 0.36, cy - s * 0.28 - bob, cx + s * 0.3, cy + s * 0.4 - bob);
  ctx.quadraticCurveTo(cx, cy + s * 0.3 - bob, cx - s * 0.3, cy + s * 0.4 - bob);
  ctx.fill();
  ctx.strokeStyle = '#173d5e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,176,32,0.85)';
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.28, cy + s * 0.36 - bob);
  ctx.quadraticCurveTo(cx, cy + s * 0.26 - bob, cx + s * 0.28, cy + s * 0.36 - bob);
  ctx.stroke();
  // Coral scarf at the throat.
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.ellipse(cx, cy - s * 0.02 - bob, s * 0.17, s * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Face and hood.
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.18 - bob, s * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d4a73';
  ctx.lineWidth = Math.max(3, s * 0.1);
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.2 - bob, s * 0.24, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  // Eyes look toward travel.
  ctx.fillStyle = PALETTE.ink;
  const lookX = player.faceX * s * 0.05;
  const lookY = player.faceY * s * 0.03;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * s * 0.07 + lookX, cy - s * 0.18 - bob + lookY, Math.max(1.8, s * 0.032), 0, Math.PI * 2);
    ctx.fill();
  }
  // Satchel strap.
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = Math.max(2.5, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.2, cy - s * 0.02 - bob);
  ctx.lineTo(cx + s * 0.22, cy + s * 0.3 - bob);
  ctx.stroke();
  // Lantern held out toward facing, swinging as they walk.
  const swing = Math.sin(player.walkPhase * 0.9 + t * 1.4) * s * 0.05;
  const lx = cx + player.faceX * s * 0.42 + swing;
  const ly = cy + s * 0.08 + player.faceY * s * 0.2 - bob + Math.abs(swing) * 0.4;
  ctx.strokeStyle = '#5a4632';
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + player.faceX * s * 0.2, cy + s * 0.05 - bob);
  ctx.lineTo(lx, ly - s * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#3a2c18';
  roundRect(ctx, lx - s * 0.13, ly - s * 0.16, s * 0.26, s * 0.34, s * 0.05);
  ctx.fill();
  const flame = ctx.createRadialGradient(lx, ly, 0, lx, ly, s * 0.3);
  flame.addColorStop(0, 'rgba(255,240,190,1)');
  flame.addColorStop(0.4, 'rgba(255,180,70,0.9)');
  flame.addColorStop(1, 'rgba(255,150,50,0)');
  ctx.fillStyle = flame;
  ctx.fillRect(lx - s * 0.3, ly - s * 0.3, s * 0.6, s * 0.6);
  ctx.fillStyle = '#fff3cf';
  roundRect(ctx, lx - s * 0.08, ly - s * 0.1, s * 0.16, s * 0.22, s * 0.04);
  ctx.fill();
  ctx.restore();
}

// Lantern light (v10): the darkness overlay does the value flip;
// this adds the warm #FFD9A0 pool at the heart of it. The pool is
// the brightest thing on stage — light as a gameplay actor.
function drawLanternLight(ctx, world, geo, t) {
  const { player } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  // The flame breathes: a gentle flicker on the glow radius.
  const flicker = 1 + Math.sin(t * 7.3) * 0.02 + Math.sin(t * 13.1) * 0.012;
  const radius = lanternRadius(world) * geo.cell * flicker * 1.18;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  // White-hot heart, #FFE7AE mid, #B8895A rim (v12: bigger, brighter).
  glow.addColorStop(0, 'rgba(255,246,214,0.58)');
  glow.addColorStop(0.35, 'rgba(255,231,174,0.40)');
  glow.addColorStop(0.65, 'rgba(232,196,128,0.22)');
  glow.addColorStop(1, 'rgba(184,137,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

// Gold breadcrumb trail along the walked route (world.route): the
// competitors' strongest depth signal — where you have been, drawn
// as earned light over the darkness.
function drawBreadcrumb(ctx, world, geo) {
  if (!world.route || world.route.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const path = () => {
    ctx.beginPath();
    world.route.forEach((c, i) => {
      const px = geo.ox + (c.x + 0.5) * geo.cell;
      const py = geo.oy + (c.y + 0.5) * geo.cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
  };
  // Soft gold glow under a thick hot core (v12).
  ctx.strokeStyle = 'rgba(255,194,71,0.22)';
  ctx.lineWidth = Math.max(6, geo.tile * 0.24);
  path();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,205,84,0.80)'; // trail gold #FFC247, hotter
  ctx.lineWidth = Math.max(3.2, geo.tile * 0.13);
  path();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,230,160,0.95)';
  for (let i = 0; i < world.route.length; i += 2) {
    const c = world.route[i];
    ctx.beginPath();
    ctx.arc(geo.ox + (c.x + 0.5) * geo.cell, geo.oy + (c.y + 0.5) * geo.cell,
      Math.max(2, geo.tile * 0.085), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Semantic halo behind an entity, painted over the darkness so each
// actor carries its own colour of light: shade violet, ghost pale,
// gate gold, exit mint.
function drawHalo(ctx, cx, cy, radius, rgb, alpha = 0.4) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  halo.addColorStop(0, `rgba(${rgb},${alpha})`);
  halo.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = halo;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawMessage(ctx, world) {
  if (world.messageTime <= 0 || !world.message) return;
  ctx.font = 'bold 21px Verdana, sans-serif';
  const w = ctx.measureText(world.message).width + 44;
  const x = STAGE.x + (STAGE.w - w) / 2;
  const y = STAGE.y + STAGE.h - 58;
  ctx.fillStyle = 'rgba(16,22,34,0.88)';
  roundRect(ctx, x, y, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f7ecc9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, STAGE.x + STAGE.w / 2, y + 22);
  ctx.textAlign = 'left';
}

// Thread route back to the start, dashed gold over the floor.
function drawThread(ctx, world, geo) {
  if (!world.threadPath || world.threadTime <= 0) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,194,71,0.9)';
  ctx.lineWidth = Math.max(3, geo.tile * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([geo.tile * 0.45, geo.tile * 0.28]);
  ctx.beginPath();
  world.threadPath.forEach((c, i) => {
    const px = geo.ox + (c.x + 0.5) * geo.cell;
    const py = geo.oy + (c.y + 0.5) * geo.cell;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

// Honest feature counts, computed from the level table itself.
export function drawFeatureStrip(ctx) {
  const cells = LEVELS.reduce((sum, l) => sum + l.w * l.h, 0);
  const gates = LEVELS.reduce((sum, l) => sum + l.gates, 0);
  const shades = LEVELS.reduce((sum, l) => sum + l.shades, 0);
  ctx.fillStyle = '#0d1622';
  roundRect(ctx, FOOTER.x, FOOTER.y, FOOTER.w, FOOTER.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 16px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${LEVELS.length} charted mazes · ${cells.toLocaleString('en-US')} corridor cells`
    + ` · ${gates} locked gates · ${shades} shades · 6 route tools · ${LEVELS.length * 3} stars`,
    FOOTER.x + FOOTER.w / 2, FOOTER.y + FOOTER.h / 2 + 1,
  );
  ctx.textAlign = 'left';
}

// Small dark name tag over an entity, competitor-style: everything
// on stage is labelled so a thumbnail reader knows what each mark is.
function drawTag(ctx, text, cx, cy, colour = '#ffd98a') {
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 12;
  const x = Math.max(STAGE.x + 3, Math.min(STAGE.x + STAGE.w - w - 3, cx - w / 2));
  const y = Math.max(STAGE.y + 3, cy);
  ctx.fillStyle = 'rgba(10,17,28,0.86)';
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + 8.5);
  ctx.textAlign = 'left';
}

function drawStageTags(ctx, world, geo) {
  const cellPx = (x, y) => ({
    px: geo.ox + (x + 0.5) * geo.cell,
    py: geo.oy + (y + 0.5) * geo.cell,
  });
  const start = cellPx(world.maze.start.x, world.maze.start.y);
  drawTag(ctx, 'START', start.px, start.py - geo.tile * 1.15, '#a8e6a1');
  for (const pickup of world.pickups) {
    if (pickup.kind !== 'key' || pickup.taken) continue;
    const p = cellPx(pickup.x, pickup.y);
    drawTag(ctx, 'KEY', p.px, p.py - geo.tile * 1.25, '#ffb020');
  }
  for (const gate of world.maze.gates) {
    const d = DIR[gate.dir];
    const gx = geo.ox + (gate.x + 0.5 + d.dx * 0.5) * geo.cell;
    const gy = geo.oy + (gate.y + 0.5 + d.dy * 0.5) * geo.cell;
    drawTag(ctx, gate.open ? 'GATE OPEN' : 'GATE', gx, gy - geo.tile * 1.45,
      KEY_COLORS[gate.colourIndex]);
  }
  for (const shade of world.shades) {
    const px = geo.ox + shade.x * geo.cell;
    const py = geo.oy + shade.y * geo.cell;
    drawTag(ctx, world.freezeTime > 0 ? 'SHADE ❄' : 'SHADE', px, py - geo.tile * 1.35, '#c9a8ff');
  }
}

// The ghost rival: a translucent cartographer racing the solution
// path at par pace, labelled so the race reads at a glance.
function drawGhost(ctx, world, geo, t) {
  const ghost = ghostPosition(world);
  if (!ghost) return;
  const cx = geo.ox + ghost.x * geo.cell;
  const cy = geo.oy + ghost.y * geo.cell;
  const s = geo.tile * 1.5;
  // Pale slate halo (#9AAFC8) so the rival reads across the dark.
  drawHalo(ctx, cx, cy, geo.cell * 1.4, '154,175,200', ghost.finished ? 0.14 : 0.28);
  ctx.save();
  ctx.globalAlpha = ghost.finished ? 0.32 : 0.58;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.8);
  glow.addColorStop(0, 'rgba(190,230,255,0.55)');
  glow.addColorStop(1, 'rgba(190,230,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s * 0.8, cy - s * 0.8, s * 1.6, s * 1.6);
  ctx.fillStyle = 'rgba(220,242,255,0.9)';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy + s * 0.4);
  ctx.quadraticCurveTo(cx - s * 0.38, cy - s * 0.3, cx, cy - s * 0.46);
  ctx.quadraticCurveTo(cx + s * 0.38, cy - s * 0.3, cx + s * 0.3, cy + s * 0.4);
  for (let i = 3; i >= 0; i--) {
    ctx.lineTo(cx + (i / 3 - 0.5) * s * 0.55, cy + s * (0.26 + (i % 2) * 0.14));
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,50,80,0.9)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * s * 0.1, cy - s * 0.18, Math.max(2, s * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  drawTag(ctx, ghost.finished ? 'GHOST ✓' : 'GHOST', cx, cy - s * 0.95, '#bfe9ff');
  void t;
}

// Compass tool: a gold arrow from the cartographer toward the exit
// with the true remaining step count, while the charge lasts.
function drawCompass(ctx, world, geo) {
  if (world.compassTime <= 0) return;
  const { player, maze } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  const dx = maze.exit.x + 0.5 - player.x;
  const dy = maze.exit.y + 0.5 - player.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const arrowLen = geo.cell * 2.1;
  const tipX = cx + ux * arrowLen;
  const tipY = cy + uy * arrowLen;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,176,32,0.95)';
  ctx.fillStyle = 'rgba(255,176,32,0.95)';
  ctx.lineWidth = Math.max(3.5, geo.tile * 0.16);
  ctx.lineCap = 'round';
  ctx.setLineDash([geo.tile * 0.4, geo.tile * 0.22]);
  ctx.beginPath();
  ctx.moveTo(cx + ux * geo.tile * 0.8, cy + uy * geo.tile * 0.8);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(tipX + ux * geo.tile * 0.5, tipY + uy * geo.tile * 0.5);
  ctx.lineTo(tipX - uy * geo.tile * 0.3, tipY + ux * geo.tile * 0.3);
  ctx.lineTo(tipX + uy * geo.tile * 0.3, tipY - ux * geo.tile * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const hint = exitHint(world);
  drawTag(ctx, hint.steps === null ? 'EXIT barred' : `EXIT ~${hint.steps} steps`,
    tipX, tipY - geo.tile * 1.1, '#ffb020');
}

// Full maze stage. `t` is animation time in seconds (fixed in shots).
export function drawStage(ctx, world, t) {
  const geo = mazeGeometry(world);
  // Stage frame.
  ctx.fillStyle = '#0d1622';
  roundRect(ctx, STAGE.x - 6, STAGE.y - 6, STAGE.w + 12, STAGE.h + 12, 12);
  ctx.fill();
  ctx.save();
  roundRect(ctx, STAGE.x, STAGE.y, STAGE.w, STAGE.h, 8);
  ctx.clip();
  drawStageBackdrop(ctx, world);
  drawArtFloor(ctx, world, geo);
  drawThread(ctx, world, geo);
  drawChalkMarks(ctx, world, geo);
  drawPickups(ctx, world, geo, t);
  drawArtWalls(ctx, world, geo);
  drawProps(ctx, world, geo, t);
  drawGates(ctx, world, geo);
  // v10 value flip: darkness over the whole stage, then the things
  // that earn light back — rims, breadcrumb, lantern pool, halos,
  // beacon, shades, ghost and player all stay bright above it.
  drawDarkness(ctx, world, geo, lanternRadius(world));
  drawWallRims(ctx, world, geo);
  // Gold halos on locked gates, over the darkness.
  for (const gate of world.maze.gates) {
    if (gate.open) continue;
    const d = DIR[gate.dir];
    drawHalo(ctx,
      geo.ox + (gate.x + 0.5 + d.dx * 0.5) * geo.cell,
      geo.oy + (gate.y + 0.5 + d.dy * 0.5) * geo.cell,
      geo.cell * 1.6, '255,194,71', 0.55);
  }
  drawBreadcrumb(ctx, world, geo);
  drawLanternLight(ctx, world, geo, t);
  drawExit(ctx, world, geo, t);
  for (const shade of world.shades) drawShade(ctx, shade, geo, t);
  if (world.freezeTime > 0) {
    // Ice rings so frozen shades read as held, not merely idle.
    ctx.strokeStyle = 'rgba(160,225,255,0.9)';
    ctx.lineWidth = Math.max(2.5, geo.tile * 0.1);
    for (const shade of world.shades) {
      ctx.beginPath();
      ctx.arc(geo.ox + shade.x * geo.cell, geo.oy + shade.y * geo.cell,
        geo.tile * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGhost(ctx, world, geo, t);
  drawPlayer(ctx, world, geo, t);
  drawCompass(ctx, world, geo);
  drawStageTags(ctx, world, geo);
  drawAtmosphere(ctx, world, t);
  ctx.restore();
  drawFrameCorners(ctx);
  drawMessage(ctx, world);
  return geo;
}

export { cellIndex };
