// The parchment atlas panel: the map that inks in as you walk, plus
// the run's vital signs in very large type — TIME, STEPS, EXPLORED —
// an oil bar, key and chalk counts, and a compass needle that points
// at the exit as the crow flies (gates may still bar the straight way).

import { KEY_COLORS, PALETTE, PANEL } from './config.js';
import { hash2 } from './random.js';
import { cellIndex } from './maze.js';
import { exploredPercent, playerCell } from './world.js';
import { drawKeyIcon, formatTime } from './render.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParchment(ctx) {
  ctx.fillStyle = '#0d1622';
  roundRect(ctx, PANEL.x - 6, PANEL.y - 6, PANEL.w + 12, PANEL.h + 12, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, PALETTE.parchmentLight);
  grad.addColorStop(1, PALETTE.parchment);
  ctx.fillStyle = grad;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Age spots.
  ctx.fillStyle = 'rgba(150,110,55,0.16)';
  for (let i = 0; i < 26; i++) {
    const x = PANEL.x + hash2(i, 3, 21) * PANEL.w;
    const y = PANEL.y + hash2(7, i, 22) * PANEL.h;
    ctx.beginPath();
    ctx.arc(x, y, 3 + hash2(i, i, 23) * 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Hand-drawn line-art atlas: charted corridors are pale parchment
// floor ruled with dark ink wall lines, so the map reads as THIS maze
// filling in; uncharted parchment stays hatched and blank.
function drawAtlasMap(ctx, world, box) {
  const { maze } = world;
  ctx.save();
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.clip();
  ctx.fillStyle = '#f0deb2';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // Diagonal hatching over the uncharted blank.
  ctx.strokeStyle = 'rgba(150,110,55,0.30)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let d = -box.h; d < box.w; d += 7) {
    ctx.moveTo(box.x + d, box.y + box.h);
    ctx.lineTo(box.x + d + box.h, box.y);
  }
  ctx.stroke();

  const cell = Math.min((box.w - 14) / maze.w, (box.h - 14) / maze.h);
  const ox = box.x + (box.w - cell * maze.w) / 2;
  const oy = box.y + (box.h - cell * maze.h) / 2;

  // Charted floor: bright parchment laid over the hatching.
  ctx.fillStyle = '#fff9e3';
  for (const index of world.explored) {
    const x = index % maze.w;
    const y = Math.floor(index / maze.w);
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
  }
  // Ink wall lines around every charted cell (2px+, thumbnail-proof).
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = Math.max(2, cell * 0.2);
  ctx.lineCap = 'square';
  ctx.beginPath();
  for (const index of world.explored) {
    const x = index % maze.w;
    const y = Math.floor(index / maze.w);
    const walls = maze.cells[index];
    const px = ox + x * cell;
    const py = oy + y * cell;
    if (walls & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
    if (walls & 2) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    if (walls & 4) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
    if (walls & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
  }
  ctx.stroke();
  // The walked route, inked as a dotted survey line.
  if (world.route && world.route.length > 1) {
    ctx.strokeStyle = 'rgba(42,93,143,0.85)';
    ctx.lineWidth = Math.max(2, cell * 0.22);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([0.1, Math.max(3.5, cell * 0.55)]);
    ctx.beginPath();
    world.route.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cell;
      const py = oy + (c.y + 0.5) * cell;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Chalk arrows copied into the atlas as inked arrowheads.
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = Math.max(1.8, cell * 0.18);
  ctx.lineCap = 'round';
  for (const mark of world.chalkMarks) {
    const mx = ox + (mark.x + 0.5) * cell;
    const my = oy + (mark.y + 0.5) * cell;
    const r = Math.max(2.5, cell * 0.32);
    ctx.beginPath();
    ctx.moveTo(mx - mark.dx * r, my - mark.dy * r);
    ctx.lineTo(mx + mark.dx * r, my + mark.dy * r);
    ctx.moveTo(mx + mark.dx * r, my + mark.dy * r);
    ctx.lineTo(mx + mark.dx * r * 0.2 - mark.dy * r * 0.7, my + mark.dy * r * 0.2 + mark.dx * r * 0.7);
    ctx.moveTo(mx + mark.dx * r, my + mark.dy * r);
    ctx.lineTo(mx + mark.dx * r * 0.2 + mark.dy * r * 0.7, my + mark.dy * r * 0.2 - mark.dx * r * 0.7);
    ctx.stroke();
  }
  // Gates as thick colour ticks sealing their edge; keys as ringed
  // dots — both once charted, both matching the in-world colours.
  for (const gate of maze.gates) {
    if (!world.explored.has(cellIndex(maze, gate.x, gate.y))) continue;
    const gx = ox + gate.x * cell;
    const gy = oy + gate.y * cell;
    ctx.strokeStyle = KEY_COLORS[gate.colourIndex];
    ctx.globalAlpha = gate.open ? 0.4 : 1;
    ctx.lineWidth = Math.max(3.5, cell * 0.42);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    if (gate.dir === 0) { ctx.moveTo(gx, gy); ctx.lineTo(gx + cell, gy); }
    if (gate.dir === 1) { ctx.moveTo(gx + cell, gy); ctx.lineTo(gx + cell, gy + cell); }
    if (gate.dir === 2) { ctx.moveTo(gx, gy + cell); ctx.lineTo(gx + cell, gy + cell); }
    if (gate.dir === 3) { ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + cell); }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const pickup of world.pickups) {
    if (pickup.kind !== 'key' || pickup.taken) continue;
    if (!world.explored.has(cellIndex(maze, pickup.x, pickup.y))) continue;
    ctx.fillStyle = KEY_COLORS[pickup.colourIndex];
    ctx.strokeStyle = '#2b2118';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + (pickup.x + 0.5) * cell, oy + (pickup.y + 0.5) * cell, Math.max(3.5, cell * 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Exit star, always charted — the beacon is visible for miles.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = (i % 2 === 0 ? 0.62 : 0.28) * Math.max(cell, 9);
    const px = ex + Math.cos(angle) * r;
    const py = ey + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Cartographer dot: cloak-blue core, white halo, ink ring.
  const pc = playerCell(world);
  const px = ox + (pc.x + 0.5) * cell;
  const py = oy + (pc.y + 0.5) * cell;
  ctx.fillStyle = 'rgba(255,176,32,0.45)';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(7, cell * 0.85), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px, py, Math.max(5, cell * 0.56), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloak;
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3.6, cell * 0.42), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 2.5;
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.stroke();
}

function bigStat(ctx, label, value, x, y, width) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 47px Verdana, sans-serif';
  ctx.fillText(value, x - 2, y + 46);
  void width;
}

function drawOilBar(ctx, world, x, y, w) {
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.oil <= 20 ? 'OIL — LOW!' : 'LANTERN OIL', x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = world.oil <= 20 ? PALETTE.oilLow : PALETTE.ink;
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText(`${Math.round(world.oil)}%`, x + w, y + 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(90,64,32,0.35)';
  roundRect(ctx, x, y + 10, w, 22, 11);
  ctx.fill();
  const colour = world.oil > 45 ? PALETTE.oilGood : world.oil > 20 ? PALETTE.gold : PALETTE.oilLow;
  ctx.fillStyle = colour;
  const fillW = Math.max(22, (w * world.oil) / 100);
  roundRect(ctx, x, y + 10, Math.min(w, fillW), 22, 11);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  roundRect(ctx, x + 3, y + 13, Math.max(10, Math.min(w, fillW) - 6), 7, 3.5);
  ctx.fill();
}

function drawCompass(ctx, world, cx, cy, r) {
  ctx.fillStyle = '#fdf6dd';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - r + 11);
  // Needle toward the exit beacon, straight-line only.
  const dx = world.maze.exit.x + 0.5 - world.player.x;
  const dy = world.maze.exit.y + 0.5 - world.player.y;
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(r - 9, 0);
  ctx.lineTo(-6, -8);
  ctx.lineTo(-6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.moveTo(-(r - 13), 0);
  ctx.lineTo(4, -6);
  ctx.lineTo(4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 12px Verdana, sans-serif';
  ctx.fillText('EXIT', cx, cy + r + 13);
  ctx.textAlign = 'left';
}

export function drawPanel(ctx, world) {
  drawParchment(ctx);
  const x = PANEL.x + 18;
  const w = PANEL.w - 36;
  let y = PANEL.y + 16;

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`ATLAS · LEVEL ${world.levelIndex + 1}`, x, y + 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText(world.level.name, x + w, y + 18);
  ctx.textAlign = 'left';
  y += 30;

  drawAtlasMap(ctx, world, { x, y, w, h: 176 });
  y += 192;

  // The three numbers the run is judged by, huge.
  bigStat(ctx, 'TIME', formatTime(world.time), x, y + 14, w / 2);
  bigStat(ctx, 'STEPS', String(world.steps), x + w / 2 + 8, y + 14, w / 2);
  y += 74;
  bigStat(ctx, 'EXPLORED', `${exploredPercent(world)}%`, x, y + 14, w / 2);
  // Keys held, large and colour-matched to their gates.
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('KEYS', x + w / 2 + 8, y + 14);
  if (world.keysHeld.length) {
    world.keysHeld.forEach((colourIndex, i) => {
      drawKeyIcon(ctx, x + w / 2 + 44 + i * 62, y + 44, 60, KEY_COLORS[colourIndex]);
    });
  } else {
    ctx.fillStyle = 'rgba(90,64,32,0.45)';
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.fillText('—', x + w / 2 + 14, y + 54);
  }
  y += 74;

  drawOilBar(ctx, world, x, y + 14, w);
  y += 56;

  // Chalk count and compass share a row.
  ctx.fillStyle = '#8a6a35';
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillText('CHALK', x, y + 14);
  ctx.save();
  ctx.translate(x + 24, y + 44);
  ctx.rotate(0.5);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#b98d4f';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -22, -6, 44, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 34px Verdana, sans-serif';
  ctx.fillText(`× ${world.chalk}`, x + 56, y + 56);
  drawCompass(ctx, world, x + w - 52, y + 40, 36);
  y += 92;

  // Controls, small print at the foot of the parchment.
  ctx.strokeStyle = 'rgba(138,106,53,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.fillStyle = '#6d5326';
  ctx.font = '14.5px Verdana, sans-serif';
  const hints = [
    'WASD / arrows — move    Shift — dash',
    'Click charted floor — walk there',
    'C / right-click — chalk arrow',
    'P — pause    R — restart level',
  ];
  hints.forEach((line, i) => ctx.fillText(line, x, y + 22 + i * 19));
}
