// Maze rendering: stone walls with mossy tops on a cream floor, the
// lantern's warm glow (the maze beyond it only sinks slightly blue, so
// walls and paths stay readable everywhere), the coral exit beacon,
// and the little hooded cartographer with an oil ring around them.

import { KEY_COLORS, PALETTE, STAGE, TOP_BAR_H, VIEW_H, VIEW_W } from './config.js';
import { hash2 } from './random.js';
import { DIR, cellIndex } from './maze.js';
import { lanternRadius } from './world.js';

// Pixel geometry of the maze inside the stage box.
export function mazeGeometry(world) {
  const cell = Math.min(STAGE.w / world.maze.w, STAGE.h / world.maze.h);
  return {
    cell,
    ox: STAGE.x + (STAGE.w - cell * world.maze.w) / 2,
    oy: STAGE.y + (STAGE.h - cell * world.maze.h) / 2,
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
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(0, TOP_BAR_H - 3, VIEW_W, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f7ecc9';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('LANTERN ATLAS', 20, TOP_BAR_H / 2 + 1);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = '#c9b98a';
  ctx.fillText(`Level ${world.levelIndex + 1} · ${world.level.name}`, 330, TOP_BAR_H / 2 + 2);

  // Level progress dots.
  for (let i = 0; i < 5; i++) {
    const x = 610 + i * 34;
    ctx.beginPath();
    ctx.arc(x, TOP_BAR_H / 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < world.levelIndex ? PALETTE.gold
      : i === world.levelIndex ? PALETTE.coral : '#3a4a5c';
    ctx.fill();
    ctx.fillStyle = '#101a26';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, TOP_BAR_H / 2 + 1);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#c9b98a';
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(`PAR ${formatTime(world.level.par)}`, 1030, TOP_BAR_H / 2 + 1);
  ctx.fillStyle = '#f7ecc9';
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(`SCORE ${score}`, VIEW_W - 20, TOP_BAR_H / 2 + 1);
  ctx.textAlign = 'left';
}

function drawFloor(ctx, world, geo) {
  const { maze } = world;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
      // Deterministic stone speckles.
      ctx.fillStyle = 'rgba(146,116,66,0.35)';
      for (let i = 0; i < 2; i++) {
        const sx = geo.ox + (x + 0.15 + hash2(x, y, i) * 0.7) * geo.cell;
        const sy = geo.oy + (y + 0.15 + hash2(y, x, i + 5) * 0.7) * geo.cell;
        ctx.fillRect(sx, sy, Math.max(1.5, geo.cell * 0.05), Math.max(1.5, geo.cell * 0.05));
      }
    }
  }
  // Start marker: a small inked X where the survey began.
  const sx = geo.ox + (maze.start.x + 0.5) * geo.cell;
  const sy = geo.oy + (maze.start.y + 0.5) * geo.cell;
  const r = geo.cell * 0.22;
  ctx.strokeStyle = 'rgba(90,64,32,0.8)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.07);
  ctx.beginPath();
  ctx.moveTo(sx - r, sy - r); ctx.lineTo(sx + r, sy + r);
  ctx.moveTo(sx + r, sy - r); ctx.lineTo(sx - r, sy + r);
  ctx.stroke();
}

function drawWalls(ctx, world, geo) {
  const { maze } = world;
  const thick = Math.max(5, geo.cell * 0.24);
  ctx.lineCap = 'round';
  const strokePass = (colour, width, dy) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const seg of world.segments) {
      ctx.moveTo(geo.ox + seg.x1 * geo.cell, geo.oy + seg.y1 * geo.cell + dy);
      ctx.lineTo(geo.ox + seg.x2 * geo.cell, geo.oy + seg.y2 * geo.cell + dy);
    }
    ctx.stroke();
  };
  // Soft shadow, stone body, sunlit top edge.
  strokePass('rgba(40,28,10,0.35)', thick + 3, 3);
  strokePass(PALETTE.wall, thick, 0);
  strokePass(PALETTE.wallTop, thick * 0.45, -thick * 0.22);

  // Moss tufts along some wall tops.
  ctx.fillStyle = PALETTE.moss;
  for (const seg of world.segments) {
    if (hash2(seg.cx * 3 + seg.x1, seg.cy * 3 + seg.y1, 9) < 0.62) continue;
    const t = 0.25 + hash2(seg.cx, seg.cy, 4) * 0.5;
    const mx = geo.ox + (seg.x1 + (seg.x2 - seg.x1) * t) * geo.cell;
    const my = geo.oy + (seg.y1 + (seg.y2 - seg.y1) * t) * geo.cell - thick * 0.3;
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(2, geo.cell * 0.09), 0, Math.PI * 2);
    ctx.arc(mx + geo.cell * 0.12, my + 1, Math.max(1.5, geo.cell * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }
  void maze;
}

function drawChalkMarks(ctx, world, geo) {
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(2.5, geo.cell * 0.1);
  ctx.lineCap = 'round';
  for (const mark of world.chalkMarks) {
    const cx = geo.ox + (mark.x + 0.5) * geo.cell;
    const cy = geo.oy + (mark.y + 0.5) * geo.cell;
    const len = geo.cell * 0.3;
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
    const bob = Math.sin(t * 3 + pickup.x * 1.7 + pickup.y) * geo.cell * 0.05;
    const cy = geo.oy + (pickup.y + 0.5) * geo.cell + bob;
    const s = geo.cell;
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
    const s = geo.cell;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1.22, 1.22);
    if (d.dy !== 0) ctx.rotate(Math.PI / 2);
    if (gate.open) {
      // Swung-open bars tucked against the wall.
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = colour;
      ctx.fillRect(-s * 0.11, -s * 0.58, s * 0.22, s * 0.34);
      ctx.fillRect(-s * 0.11, s * 0.24, s * 0.22, s * 0.34);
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
      roundRect(ctx, -s * 0.27, -s * 0.62, s * 0.54, s * 1.24, s * 0.08);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.fillRect(-s * 0.24, -s * 0.62, s * 0.13, s * 1.24);
      ctx.fillRect(s * 0.11, -s * 0.62, s * 0.13, s * 1.24);
      for (const ry of [-0.52, 0, 0.52]) {
        ctx.fillRect(-s * 0.27, ry * s - s * 0.065, s * 0.54, s * 0.13);
      }
      // Padlock, oversized so the lock reads at 768px.
      ctx.strokeStyle = '#fff6dd';
      ctx.lineWidth = Math.max(3.5, s * 0.13);
      ctx.beginPath();
      ctx.arc(0, -s * 0.14, s * 0.2, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#fff6dd';
      roundRect(ctx, -s * 0.27, -s * 0.14, s * 0.54, s * 0.44, s * 0.08);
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

// The exit: a big coral beacon with a light beam and EXIT label, drawn
// after the lantern dimming so it is unmissable in every frame.
function drawExit(ctx, world, geo, t) {
  const { exit } = world.maze;
  const cx = geo.ox + (exit.x + 0.5) * geo.cell;
  const cy = geo.oy + (exit.y + 0.5) * geo.cell;
  const s = geo.cell;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);

  // Light beam rising from the beacon.
  const beam = ctx.createLinearGradient(0, cy - s * 3.4, 0, cy);
  beam.addColorStop(0, 'rgba(255,120,80,0)');
  beam.addColorStop(1, `rgba(255,120,80,${0.34 + pulse * 0.14})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.16, cy);
  ctx.lineTo(cx - s * 0.55, cy - s * 3.4);
  ctx.lineTo(cx + s * 0.55, cy - s * 3.4);
  ctx.lineTo(cx + s * 0.16, cy);
  ctx.closePath();
  ctx.fill();

  // Pulsing rings on the floor.
  ctx.strokeStyle = `rgba(255,90,60,${0.75 - pulse * 0.4})`;
  ctx.lineWidth = Math.max(2.5, s * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, s * (0.42 + pulse * 0.22), 0, Math.PI * 2);
  ctx.stroke();

  // Beacon tower: stone base, coral lamp.
  ctx.fillStyle = '#5a4632';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.18, cy - s * 0.05);
  ctx.lineTo(cx + s * 0.18, cy - s * 0.05);
  ctx.lineTo(cx + s * 0.3, cy + s * 0.42);
  ctx.closePath();
  ctx.fill();
  const lampGlow = ctx.createRadialGradient(cx, cy - s * 0.28, 0, cx, cy - s * 0.28, s * 0.85);
  lampGlow.addColorStop(0, 'rgba(255,170,110,0.95)');
  lampGlow.addColorStop(0.35, 'rgba(255,90,60,0.55)');
  lampGlow.addColorStop(1, 'rgba(255,90,60,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(cx - s * 0.85, cy - s * 1.13, s * 1.7, s * 1.7);
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.28, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9c9';
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.28, s * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // EXIT label pill above the lamp.
  const labelW = Math.max(52, s * 1.5);
  const labelH = Math.max(20, s * 0.52);
  // The exit sits in the top row, so the label hangs left of the lamp
  // where neither the stage edge nor the beam can clip it.
  const lx = Math.max(STAGE.x + 2, cx - labelW - s * 0.55);
  const ly = cy - s * 0.28 - labelH / 2;
  ctx.fillStyle = PALETTE.coralDark;
  roundRect(ctx, lx, ly, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd9c9';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(14, s * 0.36)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', lx + labelW / 2, ly + labelH / 2 + 1);
  ctx.textAlign = 'left';
}

function drawShade(ctx, shade, geo, t) {
  const cx = geo.ox + shade.x * geo.cell;
  const cy = geo.oy + shade.y * geo.cell;
  const s = geo.cell;
  const wobble = Math.sin(t * 4 + shade.phase) * s * 0.04;
  // Ground shadow.
  ctx.fillStyle = 'rgba(20,12,30,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.36, s * 0.34, s * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Smoky body with a tattered hem — a clear dark silhouette.
  ctx.fillStyle = 'rgba(36,27,51,0.94)';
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
  const s = geo.cell;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * s * 0.07 : Math.sin(t * 2) * s * 0.02;
  const blink = player.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;

  // Dash streak.
  for (const point of world.trail) {
    const alpha = Math.max(0, point.life) * 0.5;
    ctx.fillStyle = `rgba(255,190,90,${alpha})`;
    ctx.beginPath();
    ctx.arc(geo.ox + point.x * geo.cell, geo.oy + point.y * geo.cell, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Oil ring: remaining lantern oil as an arc around the cartographer,
  // green to amber to red as it drains.
  const ringR = s * 0.58;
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
  // Cloak.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.3, cy + s * 0.4 - bob);
  ctx.quadraticCurveTo(cx - s * 0.36, cy - s * 0.28 - bob, cx, cy - s * 0.42 - bob);
  ctx.quadraticCurveTo(cx + s * 0.36, cy - s * 0.28 - bob, cx + s * 0.3, cy + s * 0.4 - bob);
  ctx.quadraticCurveTo(cx, cy + s * 0.3 - bob, cx - s * 0.3, cy + s * 0.4 - bob);
  ctx.fill();
  ctx.strokeStyle = '#173d5e';
  ctx.lineWidth = 2;
  ctx.stroke();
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
  // Lantern held out toward facing.
  const lx = cx + player.faceX * s * 0.42;
  const ly = cy + s * 0.08 + player.faceY * s * 0.2 - bob;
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

// Lantern light: warm glow near the player, and beyond it the maze
// only sinks slightly blue — never dark enough to hide the route.
function drawLanternLight(ctx, world, geo) {
  const { player } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  const radius = lanternRadius(world) * geo.cell;

  const dim = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 1.9);
  dim.addColorStop(0, 'rgba(14,30,66,0)');
  dim.addColorStop(1, 'rgba(14,30,66,0.42)');
  ctx.fillStyle = dim;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255,190,90,0.42)');
  glow.addColorStop(0.55, 'rgba(255,160,70,0.18)');
  glow.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = glow;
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
  ctx.fillStyle = '#243447';
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  drawFloor(ctx, world, geo);
  drawChalkMarks(ctx, world, geo);
  drawPickups(ctx, world, geo, t);
  drawWalls(ctx, world, geo);
  drawGates(ctx, world, geo);
  drawLanternLight(ctx, world, geo);
  // Beacon, shades and player stay bright above the dimming.
  drawExit(ctx, world, geo, t);
  for (const shade of world.shades) drawShade(ctx, shade, geo, t);
  drawPlayer(ctx, world, geo, t);
  ctx.restore();
  drawMessage(ctx, world);
  return geo;
}

export { cellIndex };
