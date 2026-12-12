// The silkscreen schematic panel: the line-art map that fills in as
// you route (dark mapped cells, copper wall lines, hatched unknown),
// plus the run's vital signs in very large type — TIME, STEPS,
// MAPPED — a charge bar, fuse and mark counts, and the round PROBE
// button that spends 12% charge to map through walls.

import { KEY_COLORS, PALETTE, PANEL, TUNING } from './config.js';
import { cellIndex } from './maze.js';
import { exploredPercent, playerCell } from './world.js';
import { probeReady } from './probe.js';
import { drawFuseIcon, formatTime } from './render.js';

// Clickable probe button geometry (canvas pixels), shared with main.js.
export const PROBE_BUTTON = { x: PANEL.x + PANEL.w - 68, y: PANEL.y + 476, r: 40 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSilkscreen(ctx) {
  ctx.fillStyle = '#081f17';
  roundRect(ctx, PANEL.x - 6, PANEL.y - 6, PANEL.w + 12, PANEL.h + 12, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#f7f4e8');
  grad.addColorStop(1, PALETTE.silk);
  ctx.fillStyle = grad;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.copperDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Copper rule under the header zone.
  ctx.fillStyle = PALETTE.copper;
  ctx.fillRect(PANEL.x + 14, PANEL.y + 44, PANEL.w - 28, 3);
}

// Line-art schematic: mapped cells are dark substrate with 2px copper
// wall lines; unmapped board stays pale and hatched. The walked trail
// is a cyan thread, relay gates are gold ticks, the exit a red star
// (always charted), and the chip a cyan dot with a white halo.
function drawSchematicMap(ctx, world, box) {
  const { maze } = world;
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.clip();
  ctx.fillStyle = '#e9e4d2';
  ctx.fillRect(box.x, box.y, box.w, box.h);

  const cell = Math.min((box.w - 14) / maze.w, (box.h - 14) / maze.h);
  const ox = box.x + (box.w - cell * maze.w) / 2;
  const oy = box.y + (box.h - cell * maze.h) / 2;

  // Hatch the whole board first; mapped cells paint over it.
  ctx.strokeStyle = 'rgba(90,100,88,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let hx = box.x - box.h; hx < box.x + box.w; hx += 7) {
    ctx.moveTo(hx, box.y + box.h);
    ctx.lineTo(hx + box.h, box.y);
  }
  ctx.stroke();

  // Mapped cells: dark substrate fill.
  ctx.fillStyle = '#14382b';
  for (const index of world.explored) {
    const x = index % maze.w;
    const y = Math.floor(index / maze.w);
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
  }

  // Copper wall lines wherever either side of the wall is mapped.
  ctx.strokeStyle = PALETTE.copper;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const seg of world.segments) {
    const nearMapped = world.explored.has(cellIndex(maze, seg.cx, seg.cy))
      || (seg.x1 === seg.x2
        ? (seg.cx > 0 && world.explored.has(cellIndex(maze, seg.cx - 1, seg.cy)))
        : (seg.cy > 0 && world.explored.has(cellIndex(maze, seg.cx, seg.cy - 1))));
    if (!nearMapped) continue;
    ctx.moveTo(ox + seg.x1 * cell, oy + seg.y1 * cell);
    ctx.lineTo(ox + seg.x2 * cell, oy + seg.y2 * cell);
  }
  ctx.stroke();

  // Walked trail: cyan thread through the cells actually routed.
  if (world.routeTrail && world.routeTrail.length > 1) {
    ctx.strokeStyle = 'rgba(77,232,194,0.85)';
    ctx.lineWidth = Math.max(1.8, cell * 0.22);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    world.routeTrail.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cell;
      const py = oy + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Silkscreen marks copied into the schematic.
  ctx.fillStyle = '#ffffff';
  for (const mark of world.chalkMarks) {
    ctx.beginPath();
    ctx.arc(ox + (mark.x + 0.5) * cell, oy + (mark.y + 0.5) * cell, Math.max(1.8, cell * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }

  // Relay gates as thick gold ticks across their edge, once mapped.
  for (const gate of maze.gates) {
    if (!world.explored.has(cellIndex(maze, gate.x, gate.y))) continue;
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const d = dirs[gate.dir];
    const gx = ox + (gate.x + 0.5 + d[0] * 0.5) * cell;
    const gy = oy + (gate.y + 0.5 + d[1] * 0.5) * cell;
    ctx.strokeStyle = KEY_COLORS[gate.colourIndex];
    ctx.globalAlpha = gate.open ? 0.35 : 1;
    ctx.lineWidth = Math.max(3, cell * 0.42);
    ctx.beginPath();
    if (d[0] !== 0) {
      ctx.moveTo(gx, gy - cell * 0.5);
      ctx.lineTo(gx, gy + cell * 0.5);
    } else {
      ctx.moveTo(gx - cell * 0.5, gy);
      ctx.lineTo(gx + cell * 0.5, gy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Unclaimed fuses, once their cell is mapped.
  for (const pickup of world.pickups) {
    if (pickup.kind !== 'key' || pickup.taken) continue;
    if (!world.explored.has(cellIndex(maze, pickup.x, pickup.y))) continue;
    ctx.fillStyle = KEY_COLORS[pickup.colourIndex];
    ctx.beginPath();
    ctx.arc(ox + (pickup.x + 0.5) * cell, oy + (pickup.y + 0.5) * cell, Math.max(3, cell * 0.36), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Exit star, always charted — the LED is visible across the board.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.ledRed;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 === 0 ? 0.68 : 0.3) * Math.max(cell, 10);
    const px = ex + Math.cos(angle) * r;
    const py = ey + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Chip dot with a white halo.
  const pc = playerCell(world);
  const px = ox + (pc.x + 0.5) * cell;
  const py = oy + (pc.y + 0.5) * cell;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(5.5, cell * 0.58), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyanDark;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
  ctx.strokeStyle = PALETTE.copperDark;
  ctx.lineWidth = 2.5;
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.stroke();
}

function bigStat(ctx, label, value, x, y) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#7a6a4a';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 47px Verdana, sans-serif';
  ctx.fillText(value, x - 2, y + 46);
}

function drawChargeBar(ctx, world, x, y, w) {
  const low = world.oil <= 32;
  ctx.fillStyle = '#7a6a4a';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(low ? 'CHARGE — LOW!' : 'CHARGE', x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = low ? PALETTE.chargeLow : PALETTE.ink;
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText(`${Math.round(world.oil)}%`, x + w, y + 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(16,35,28,0.22)';
  roundRect(ctx, x, y + 10, w, 22, 11);
  ctx.fill();
  const colour = world.oil > 45 ? PALETTE.chargeGood
    : world.oil > 20 ? '#f59b23' : PALETTE.chargeLow;
  ctx.fillStyle = colour;
  const fillW = Math.max(22, (w * world.oil) / 100);
  roundRect(ctx, x, y + 10, Math.min(w, fillW), 22, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  roundRect(ctx, x + 3, y + 13, Math.max(10, Math.min(w, fillW) - 6), 7, 3.5);
  ctx.fill();
}

// Round PROBE button: cyan ring, cost printed on its face, dimmed
// while cooling down or when charge cannot pay.
function drawProbeButton(ctx, world) {
  const { x, y, r } = PROBE_BUTTON;
  const ready = probeReady(world);
  ctx.save();
  if (!ready) ctx.globalAlpha = 0.45;
  const grad = ctx.createRadialGradient(x, y - r * 0.4, 0, x, y, r);
  grad.addColorStop(0, '#1d5c4a');
  grad.addColorStop(1, '#0c2a20');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Pulse rings glyph.
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  for (const rr of [7, 13]) {
    ctx.beginPath();
    ctx.arc(x, y - 13, rr, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(x, y - 13, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PROBE', x, y + 7);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(`-${TUNING.probeCost}% · SPACE`, x, y + 24);
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawPanel(ctx, world) {
  drawSilkscreen(ctx);
  const x = PANEL.x + 18;
  const w = PANEL.w - 36;
  let y = PANEL.y + 16;

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SCHEMATIC · BOARD ${world.levelIndex + 1}`, x, y + 18);
  y += 36;

  drawSchematicMap(ctx, world, { x, y, w, h: 176 });
  y += 192;

  // The three numbers the run is judged by, huge.
  bigStat(ctx, 'TIME', formatTime(world.time), x, y + 14);
  bigStat(ctx, 'STEPS', String(world.steps), x + w / 2 + 8, y + 14);
  y += 74;
  bigStat(ctx, 'MAPPED', `${exploredPercent(world)}%`, x, y + 14);
  // Fuses held, large and colour-matched to their relays.
  ctx.fillStyle = '#7a6a4a';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('FUSES', x + w / 2 + 8, y + 14);
  if (world.keysHeld.length) {
    world.keysHeld.forEach((colourIndex, i) => {
      drawFuseIcon(ctx, x + w / 2 + 44 + i * 58, y + 44, 42, KEY_COLORS[colourIndex]);
    });
  } else {
    ctx.fillStyle = 'rgba(16,35,28,0.4)';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.fillText('—', x + w / 2 + 14, y + 54);
  }
  y += 74;

  drawChargeBar(ctx, world, x, y + 14, w);
  y += 56;

  // Marks count and the probe button share a row.
  ctx.fillStyle = '#7a6a4a';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('MARKS', x, y + 14);
  ctx.save();
  ctx.translate(x + 24, y + 44);
  ctx.rotate(0.5);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = PALETTE.copperDark;
  ctx.lineWidth = 1.5;
  roundRect(ctx, -22, -6, 44, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 34px Verdana, sans-serif';
  ctx.fillText(`× ${world.chalk}`, x + 56, y + 56);
  drawProbeButton(ctx, world);
  y += 92;

  // Controls, two short lines at the foot of the silkscreen.
  ctx.strokeStyle = 'rgba(122,106,74,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.fillStyle = '#5c4f33';
  ctx.font = '14.5px Verdana, sans-serif';
  const hints = [
    'WASD move · Shift dash · click to route',
    'SPACE probe -12% · C mark · P pause · R',
  ];
  hints.forEach((line, i) => ctx.fillText(line, x, y + 24 + i * 20));
}
