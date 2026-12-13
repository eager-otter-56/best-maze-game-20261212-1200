// The dark atlas panel: parchment map that inks in as you walk, an
// OBJECTIVE checklist, the run's vital signs in large type — TIME,
// STEPS, EXPLORED — wrong turns and the ghost race, an oil bar, six
// numbered route tools, and the 12-level campaign list with stars.

import { KEY_COLORS, KEY_NAMES, LEVELS, PALETTE, PANEL } from './config.js';
import { hash2 } from './random.js';
import { cellIndex } from './maze.js';
import { exitHint, exploredPercent, playerCell } from './world.js';
import { drawKeyIcon, formatTime } from './render.js';
import { ZONES, zoneAt } from './art.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Dark navy ink panel, gold headings, parchment text. The atlas map
// itself stays parchment so the inked chart reads against the dark.
const UI = {
  gold: '#ffd166',
  label: '#a8c4e8',
  value: '#fff6dd',
  muted: '#d8c493',
  chip: 'rgba(42,64,102,0.9)',
  chipEdge: 'rgba(255,209,102,0.8)',
};

function drawParchment(ctx) {
  ctx.fillStyle = '#060c16';
  roundRect(ctx, PANEL.x - 6, PANEL.y - 6, PANEL.w + 12, PANEL.h + 12, 12);
  ctx.fill();
  const grad = ctx.createLinearGradient(PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.h);
  grad.addColorStop(0, '#182740');
  grad.addColorStop(1, '#0b1424');
  ctx.fillStyle = grad;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.85)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Faint survey stars in the panel ink.
  ctx.fillStyle = 'rgba(247,236,201,0.10)';
  for (let i = 0; i < 26; i++) {
    const x = PANEL.x + hash2(i, 3, 21) * PANEL.w;
    const y = PANEL.y + hash2(7, i, 22) * PANEL.h;
    ctx.beginPath();
    ctx.arc(x, y, 1 + hash2(i, i, 23) * 2.2, 0, Math.PI * 2);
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
  ctx.fillStyle = '#d8ba82';
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // Diagonal hatching over the uncharted blank, dark enough that the
  // bright charted share reads as the EXPLORED percentage.
  ctx.strokeStyle = 'rgba(120,84,36,0.55)';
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

  // Charted floor: bright parchment laid over the hatching, with
  // material-zone tints mirrored from the stage (flooded cyan,
  // inked violet) so the chart and the maze tell the same story.
  ctx.fillStyle = '#fff9e3';
  for (const index of world.explored) {
    const x = index % maze.w;
    const y = Math.floor(index / maze.w);
    ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
  }
  for (const index of world.explored) {
    const x = index % maze.w;
    const y = Math.floor(index / maze.w);
    const zone = zoneAt(world, x, y);
    if (!zone) continue;
    ctx.fillStyle = ZONES[zone.kind].map;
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
  // Maze boundary, so the charted share reads against the whole map.
  ctx.strokeStyle = '#2b2118';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(ox, oy, maze.w * cell, maze.h * cell);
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
  // Thread route back to the start, dashed gold like the maze.
  if (world.threadPath && world.threadTime > 0) {
    ctx.strokeStyle = 'rgba(217,150,20,0.95)';
    ctx.lineWidth = Math.max(2.2, cell * 0.24);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([cell * 0.5, cell * 0.32]);
    ctx.beginPath();
    world.threadPath.forEach((c, i) => {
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
  ctx.fillStyle = PALETTE.mint;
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

function bigStat(ctx, label, value, x, y, suffix = '') {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = UI.label;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = UI.value;
  // Tabular condensed numerals for the big stats (TIME/STEPS/%).
  ctx.font = 'bold 38px "Arial Narrow", Arial, sans-serif';
  ctx.fillText(value, x - 2, y + 36);
  if (suffix) {
    const valueW = ctx.measureText(value).width;
    ctx.fillStyle = UI.muted;
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText(suffix, x + valueW + 4, y + 36);
  }
}

// Six numbered route tools in a 3x2 chip grid: key, name, count.
// Active timed tools (flare/thread/compass/freeze) glow gold.
function drawToolChips(ctx, world, x, y, w) {
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('ROUTE TOOLS — press 1–5 + ⇧', x, y);
  const tools = [
    ['1', 'CHALK', `×${world.chalk}`, false],
    ['2', 'FLARE', `×${world.flares}`, world.flareTime > 0],
    ['3', 'THREAD', `×${world.threads}`, world.threadTime > 0],
    ['4', 'COMPASS', `×${world.compasses}`, world.compassTime > 0],
    ['5', 'FREEZE', `×${world.freezes}`, world.freezeTime > 0],
    ['⇧', 'DASH', 'oil×2', world.dashing],
  ];
  const chipW = (w - 12) / 3;
  tools.forEach(([key, name, count, active], i) => {
    const cx = x + (i % 3) * (chipW + 6);
    const cy = y + 7 + Math.floor(i / 3) * 40;
    const empty = count === '×0';
    ctx.fillStyle = active ? 'rgba(255,176,32,0.32)' : UI.chip;
    roundRect(ctx, cx, cy, chipW, 36, 7);
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.gold : UI.chipEdge;
    ctx.lineWidth = active ? 2.4 : 1.5;
    ctx.stroke();
    ctx.fillStyle = empty ? 'rgba(201,185,138,0.45)' : UI.value;
    ctx.font = 'bold 12.5px Verdana, sans-serif';
    ctx.fillText(name, cx + 7, cy + 16);
    ctx.font = `bold ${count.length > 3 ? 14 : 17}px Verdana, sans-serif`;
    ctx.fillText(count, cx + 7, cy + 33);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(key, cx + chipW - 7, cy + 33);
    ctx.textAlign = 'left';
  });
}

// OBJECTIVE box: goal line plus checklist chips (key, chart target,
// wrong turns) so the depth story reads without playing.
function drawObjective(ctx, world, x, y, w) {
  ctx.fillStyle = 'rgba(38,56,86,0.55)';
  roundRect(ctx, x, y, w, 56, 8);
  ctx.fill();
  ctx.strokeStyle = UI.chipEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 12.5px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`OBJECTIVE — ${world.level.name.toUpperCase()}`, x + 9, y + 16);
  const gates = world.maze.gates;
  const sealed = gates.filter((g) => !g.open);
  ctx.fillStyle = UI.value;
  ctx.font = '12.5px Verdana, sans-serif';
  ctx.fillText(sealed.length
    ? `Reach the EXIT beacon. Sealed: ${sealed.map((g) => `${KEY_NAMES[g.colourIndex]} gate`).join(' + ')}.`
    : 'Reach the EXIT beacon — the way stands open.', x + 9, y + 33);
  const found = gates.filter((g) => g.open || world.keysHeld.includes(g.colourIndex)).length;
  const charted = exploredPercent(world);
  const chips = [
    gates.length ? `⚷ keys ${found}/${gates.length}${found === gates.length ? ' ✓' : ''}` : '⚷ no gates',
    `▦ ${charted}%/60%${charted >= 60 ? ' ✓' : ''}`,
    `✕ wrong ${world.wrongTurns} −2 oil`,
  ];
  let cx = x + 9;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  for (const chip of chips) {
    const cw = ctx.measureText(chip).width + 12;
    ctx.fillStyle = 'rgba(11,20,36,0.85)';
    roundRect(ctx, cx, y + 38, cw, 15, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = UI.gold;
    ctx.fillText(chip, cx + 7, y + 49);
    cx += cw + 6;
  }
}

const SHORT_NAMES = {
  'Brass Observatory': 'Brass Observ.',
  'Heart of the Atlas': 'Heart of Atlas',
  'Glasshouse Rows': 'Glasshouse',
  'The Deep Atlas': 'Deep Atlas',
};

// Campaign list: all 12 named levels with earned stars, current
// level highlighted, cleared count and star total in the heading.
function drawCampaign(ctx, world, campaignStars, x, y, w) {
  const stars = campaignStars || [];
  const cleared = stars.filter((s) => s > 0).length;
  const totalStars = stars.reduce((a, b) => a + b, 0);
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`CAMPAIGN · ${cleared}/12 cleared · ★ ${totalStars}/36`, x, y);
  const colW = w / 2;
  LEVELS.forEach((level, i) => {
    const cx = x + (i % 2) * colW;
    const cy = y + 8 + Math.floor(i / 2) * 15;
    const current = i === world.levelIndex;
    if (current) {
      ctx.fillStyle = 'rgba(255,194,71,0.22)';
      roundRect(ctx, cx - 3, cy - 1, colW - 4, 15, 4);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    const earned = stars[i] || 0;
    ctx.fillStyle = current ? '#ffffff' : earned ? UI.value : 'rgba(201,185,138,0.55)';
    ctx.font = `${current ? 'bold ' : ''}11px Verdana, sans-serif`;
    ctx.fillText(`${i + 1}. ${SHORT_NAMES[level.name] || level.name}`, cx, cy + 11);
    ctx.fillStyle = earned ? PALETTE.gold : 'rgba(201,185,138,0.35)';
    ctx.font = '10px Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('★'.repeat(earned) + '☆'.repeat(3 - earned), cx + colW - 9, cy + 11);
    ctx.textAlign = 'left';
  });
}


function drawOilBar(ctx, world, x, y, w) {
  ctx.fillStyle = UI.label;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.oil <= 20 ? 'OIL — LOW!' : 'LANTERN OIL', x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = world.oil <= 20 ? PALETTE.oilLow : UI.value;
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillText(`${Math.round(world.oil)}%`, x + w, y + 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(157,180,208,0.25)';
  roundRect(ctx, x, y + 8, w, 18, 9);
  ctx.fill();
  const colour = world.oil > 45 ? PALETTE.oilGood : world.oil > 20 ? PALETTE.gold : PALETTE.oilLow;
  ctx.fillStyle = colour;
  const fillW = Math.max(22, (w * world.oil) / 100);
  roundRect(ctx, x, y + 8, Math.min(w, fillW), 18, 9);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  roundRect(ctx, x + 3, y + 11, Math.max(10, Math.min(w, fillW) - 6), 6, 3);
  ctx.fill();
}

export function drawPanel(ctx, world, campaignStars = []) {
  drawParchment(ctx);
  const x = PANEL.x + 18;
  const w = PANEL.w - 36;
  let y = PANEL.y + 12;

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = UI.gold;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(`ATLAS · LV ${world.levelIndex + 1}/12`, x, y + 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = UI.muted;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillText(world.level.name, x + w, y + 16);
  ctx.textAlign = 'left';
  y += 26;

  // Parchment map inside the dark panel, explored % in the corner.
  drawAtlasMap(ctx, world, { x, y, w, h: 86 });
  ctx.fillStyle = 'rgba(11,20,36,0.88)';
  roundRect(ctx, x + w - 86, y + 6, 80, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#7ee2a8';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`MAP ${exploredPercent(world)}%`, x + w - 46, y + 20);
  ctx.textAlign = 'left';
  // Floor-zone legend: the two material families staining the maze,
  // swatched in their stage colours and mirrored on the chart above.
  let legendX = x;
  ctx.font = 'bold 10.5px Verdana, sans-serif';
  for (const kind of ['flooded', 'inked']) {
    const label = ZONES[kind].label;
    const chipW = ctx.measureText(label).width + 30;
    ctx.fillStyle = 'rgba(11,20,36,0.85)';
    roundRect(ctx, legendX, y + 90, chipW, 15, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = `rgba(${ZONES[kind].fill},0.95)`;
    roundRect(ctx, legendX + 5, y + 93.5, 11, 8, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(247,236,201,0.7)';
    ctx.stroke();
    ctx.fillStyle = UI.gold;
    ctx.fillText(label, legendX + 20, y + 101);
    legendX += chipW + 6;
  }
  ctx.fillStyle = UI.muted;
  ctx.font = '10.5px Verdana, sans-serif';
  ctx.fillText('floor zones', legendX + 2, y + 101);
  y += 110;

  drawObjective(ctx, world, x, y, w);
  y += 62;

  // The numbers the run is judged by, large; steps against par.
  bigStat(ctx, 'TIME', formatTime(world.time), x, y + 12);
  bigStat(ctx, 'STEPS', String(world.steps), x + w / 2 + 8, y + 12, `/ par ${world.parSteps}`);
  y += 52;
  bigStat(ctx, 'EXPLORED', `${exploredPercent(world)}%`, x, y + 12);
  const gates = world.maze.gates;
  const found = gates.filter(
    (g) => g.open || world.keysHeld.includes(g.colourIndex),
  ).length;
  ctx.fillStyle = UI.label;
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(gates.length ? `KEYS ${found}/${gates.length}` : 'KEYS', x + w / 2 + 8, y + 12);
  if (gates.length) {
    gates.forEach((gate, i) => {
      const held = world.keysHeld.includes(gate.colourIndex);
      const kx = x + w / 2 + 32 + i * 54;
      ctx.save();
      if (!held && !gate.open) ctx.globalAlpha = 0.18;
      else if (gate.open && !held) ctx.globalAlpha = 0.45;
      drawKeyIcon(ctx, kx, y + 34, 40, KEY_COLORS[gate.colourIndex]);
      ctx.restore();
      if (gate.open && !held) {
        ctx.strokeStyle = '#7ee2a8';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(kx + 6, y + 42);
        ctx.lineTo(kx + 13, y + 49);
        ctx.lineTo(kx + 26, y + 30);
        ctx.stroke();
      }
    });
  } else {
    ctx.fillStyle = 'rgba(201,185,138,0.5)';
    ctx.font = 'bold 26px Verdana, sans-serif';
    ctx.fillText('—', x + w / 2 + 14, y + 44);
  }
  y += 54;

  // Wrong turns with quantified cost, exit hint, ghost race line.
  const hint = exitHint(world);
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillStyle = UI.label;
  ctx.fillText('WRONG TURNS', x, y + 10);
  ctx.fillStyle = world.wrongTurns > 0 ? '#ff8a70' : UI.value;
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.fillText(String(world.wrongTurns), x + 106, y + 11);
  ctx.fillStyle = UI.muted;
  ctx.font = 'bold 11.5px Verdana, sans-serif';
  ctx.fillText('· −2 oil', x + 128, y + 11);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ff8a70';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(
    hint.steps === null
      ? `EXIT ${hint.direction} barred`
      : `EXIT ${hint.direction} ~${hint.steps}${hint.viaKey ? ' to key' : ''}`,
    x + w, y + 11,
  );
  ctx.textAlign = 'left';
  ctx.fillStyle = '#bfe9ff';
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.fillText(world.ghostPath
    ? `👻 GHOST best ${formatTime(world.level.par)} · racing you`
    : '👻 GHOST joins at level 3', x, y + 30);
  y += 38;

  drawOilBar(ctx, world, x, y + 10, w);
  y += 40;

  drawToolChips(ctx, world, x, y + 10, w);
  y += 96;

  drawCampaign(ctx, world, campaignStars, x, y + 10, w);
  y += 104;

  ctx.strokeStyle = 'rgba(185,141,79,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.fillStyle = UI.muted;
  ctx.font = '12.5px Verdana, sans-serif';
  ctx.fillText('WASD move · ⇧ dash · click charted floor to walk', x, y + 17);
  ctx.fillText('1–5 tools · P pause · R retry · ★★★ = beat par', x, y + 33);
}
