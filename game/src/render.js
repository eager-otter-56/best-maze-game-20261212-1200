// Board rendering: copper trace walls with via rings on a deep green
// substrate, the chip's cyan signal glow (beyond it the board only
// dims 40%, so traces stay readable everywhere), the exit LED on its
// gold pad, magenta static with RGB-split glitch, and the chip itself
// with gold pins, an afterimage trail and a charge ring.

import { KEY_COLORS, PALETTE, STAGE, TOP_BAR_H, VIEW_H, VIEW_W } from './config.js';
import { hash2 } from './random.js';
import { DIR } from './maze.js';
import { glowRadius } from './world.js';
import { probeRingRadius } from './probe.js';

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
  grad.addColorStop(0, '#0e2a20');
  grad.addColorStop(1, '#071a13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Top strip: title, board progress dots, live score and par time.
export function drawTopBar(ctx, world, score) {
  ctx.fillStyle = '#081f17';
  ctx.fillRect(0, 0, VIEW_W, TOP_BAR_H);
  ctx.fillStyle = PALETTE.copper;
  ctx.fillRect(0, TOP_BAR_H - 3, VIEW_W, 3);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.silk;
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText('TRACEROUTE', 20, TOP_BAR_H / 2 + 1);
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText(`Board ${world.levelIndex + 1} · ${world.level.name}`, 262, TOP_BAR_H / 2 + 2);

  // Board progress dots, lit like LEDs.
  for (let i = 0; i < 5; i++) {
    const x = 560 + i * 34;
    ctx.beginPath();
    ctx.arc(x, TOP_BAR_H / 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < world.levelIndex ? PALETTE.ledGreen
      : i === world.levelIndex ? PALETTE.cyan : '#27473a';
    ctx.fill();
    ctx.fillStyle = '#081f17';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x, TOP_BAR_H / 2 + 1);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fc4b4';
  ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(`PAR ${formatTime(world.level.par)}`, 1030, TOP_BAR_H / 2 + 1);
  ctx.fillStyle = PALETTE.silk;
  ctx.font = 'bold 26px Verdana, sans-serif';
  ctx.fillText(`SCORE ${score}`, VIEW_W - 20, TOP_BAR_H / 2 + 1);
  ctx.textAlign = 'left';
}

const SILK_LABELS = ['R12', 'C7', 'U3', 'TP9', 'Q2', 'L5', 'D14', 'J8'];

function drawFloor(ctx, world, geo) {
  const { maze } = world;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.substrate : PALETTE.substrateAlt;
      ctx.fillRect(geo.ox + x * geo.cell, geo.oy + y * geo.cell, geo.cell + 0.5, geo.cell + 0.5);
      // Sparse silkscreen component labels and test-point dots.
      const h = hash2(x, y, 31);
      const nearPad = Math.abs(x - maze.start.x) + Math.abs(y - maze.start.y) <= 1
        || Math.abs(x - maze.exit.x) + Math.abs(y - maze.exit.y) <= 1;
      if (h > 0.93 && geo.cell > 26 && !nearPad) {
        ctx.fillStyle = 'rgba(242,239,228,0.4)';
        ctx.font = `bold ${Math.max(9, geo.cell * 0.26)}px Verdana, sans-serif`;
        ctx.fillText(
          SILK_LABELS[Math.floor(hash2(y, x, 7) * SILK_LABELS.length)],
          geo.ox + (x + 0.14) * geo.cell,
          geo.oy + (y + 0.36) * geo.cell,
        );
      } else if (h < 0.3) {
        ctx.fillStyle = 'rgba(232,163,61,0.28)';
        ctx.beginPath();
        ctx.arc(
          geo.ox + (x + 0.2 + hash2(x, y, 3) * 0.6) * geo.cell,
          geo.oy + (y + 0.2 + hash2(y, x, 5) * 0.6) * geo.cell,
          Math.max(1.4, geo.cell * 0.045), 0, Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }
  // Start pad: a silkscreen square where the signal enters.
  const sx = geo.ox + maze.start.x * geo.cell;
  const sy = geo.oy + maze.start.y * geo.cell;
  ctx.strokeStyle = 'rgba(242,239,228,0.85)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.06);
  ctx.strokeRect(sx + geo.cell * 0.18, sy + geo.cell * 0.18, geo.cell * 0.64, geo.cell * 0.64);
  ctx.fillStyle = 'rgba(242,239,228,0.85)';
  ctx.font = `bold ${Math.max(10, geo.cell * 0.3)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('IN', sx + geo.cell / 2, sy + geo.cell * 0.62);
  ctx.textAlign = 'left';
}

function drawWalls(ctx, world, geo) {
  const thick = Math.max(5, geo.cell * 0.23);
  ctx.lineCap = 'round';
  const strokePass = (colour, width) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const seg of world.segments) {
      ctx.moveTo(geo.ox + seg.x1 * geo.cell, geo.oy + seg.y1 * geo.cell);
      ctx.lineTo(geo.ox + seg.x2 * geo.cell, geo.oy + seg.y2 * geo.cell);
    }
    ctx.stroke();
  };
  // Copper trace: dark edge, copper body, bright core line.
  strokePass(PALETTE.copperDark, thick + 2.5);
  strokePass(PALETTE.copper, thick);
  strokePass(PALETTE.copperLight, thick * 0.38);

  // Via rings at trace joints.
  const seen = new Set();
  for (const seg of world.segments) {
    for (const [vx, vy] of [[seg.x1, seg.y1], [seg.x2, seg.y2]]) {
      const key = `${vx},${vy}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const px = geo.ox + vx * geo.cell;
      const py = geo.oy + vy * geo.cell;
      ctx.fillStyle = PALETTE.copper;
      ctx.beginPath();
      ctx.arc(px, py, thick * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.substrateDark;
      ctx.beginPath();
      ctx.arc(px, py, thick * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Dashed cyan A* route preview, from the chip toward its target.
function drawRoutePreview(ctx, world, geo, t) {
  const path = world.routePreview;
  if (!path || path.length < 2) return;
  ctx.save();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = Math.max(3, geo.cell * 0.13);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([geo.cell * 0.32, geo.cell * 0.24]);
  ctx.lineDashOffset = -t * geo.cell * 1.4;
  ctx.shadowColor = PALETTE.cyan;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(geo.ox + world.player.x * geo.cell, geo.oy + world.player.y * geo.cell);
  for (const cell of path.slice(1)) {
    ctx.lineTo(geo.ox + (cell.x + 0.5) * geo.cell, geo.oy + (cell.y + 0.5) * geo.cell);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const end = path[path.length - 1];
  ctx.beginPath();
  ctx.arc(
    geo.ox + (end.x + 0.5) * geo.cell, geo.oy + (end.y + 0.5) * geo.cell,
    geo.cell * 0.3, 0, Math.PI * 2,
  );
  ctx.stroke();
  ctx.restore();
}

function drawMarks(ctx, world, geo) {
  ctx.strokeStyle = 'rgba(242,239,228,0.95)';
  ctx.fillStyle = 'rgba(242,239,228,0.95)';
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

// A fuse: glass tube, metal caps, glowing filament in the relay colour.
export function drawFuseIcon(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  const w = size * 1.15;
  const h = size * 0.42;
  ctx.fillStyle = 'rgba(220,245,255,0.9)';
  roundRect(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = size * 0.07;
  ctx.stroke();
  ctx.fillStyle = colour;
  roundRect(ctx, -w / 2, -h / 2, w * 0.24, h, h * 0.4);
  ctx.fill();
  roundRect(ctx, w / 2 - w * 0.24, -h / 2, w * 0.24, h, h * 0.4);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = size * 0.09;
  ctx.beginPath();
  ctx.moveTo(-w * 0.26, 0);
  ctx.lineTo(-w * 0.08, -h * 0.22);
  ctx.lineTo(w * 0.08, h * 0.22);
  ctx.lineTo(w * 0.26, 0);
  ctx.stroke();
  ctx.restore();
}

function drawPickups(ctx, world, geo, t) {
  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    const cx = geo.ox + (pickup.x + 0.5) * geo.cell;
    const bob = Math.sin(t * 3 + pickup.x * 1.7 + pickup.y) * geo.cell * 0.05;
    const cy = geo.oy + (pickup.y + 0.5) * geo.cell + bob;
    const s = geo.cell;
    const haloColour = pickup.kind === 'oil' ? '155,232,56' : '255,220,130';
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.58);
    halo.addColorStop(0, `rgba(${haloColour},0.5)`);
    halo.addColorStop(1, `rgba(${haloColour},0)`);
    ctx.fillStyle = halo;
    ctx.fillRect(cx - s * 0.58, cy - s * 0.58, s * 1.16, s * 1.16);

    if (pickup.kind === 'key') {
      drawFuseIcon(ctx, cx, cy, s * 0.8, KEY_COLORS[pickup.colourIndex]);
    } else if (pickup.kind === 'oil') {
      // Battery cell with a charge bolt.
      ctx.fillStyle = '#3f6212';
      roundRect(ctx, cx - s * 0.2, cy - s * 0.36, s * 0.4, s * 0.72, s * 0.09);
      ctx.fill();
      ctx.fillStyle = PALETTE.battery;
      roundRect(ctx, cx - s * 0.2, cy - s * 0.12, s * 0.4, s * 0.48, s * 0.09);
      ctx.fill();
      ctx.fillStyle = '#d9f99d';
      ctx.fillRect(cx - s * 0.09, cy - s * 0.46, s * 0.18, s * 0.12);
      ctx.fillStyle = '#1a2e05';
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.05, cy - s * 0.24);
      ctx.lineTo(cx - s * 0.11, cy + s * 0.08);
      ctx.lineTo(cx - s * 0.01, cy + s * 0.08);
      ctx.lineTo(cx - s * 0.05, cy + s * 0.3);
      ctx.lineTo(cx + s * 0.12, cy - s * 0.03);
      ctx.lineTo(cx + s * 0.01, cy - s * 0.03);
      ctx.closePath();
      ctx.fill();
    } else {
      // Silkscreen marker pens.
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(0.5);
      ctx.fillStyle = PALETTE.silk;
      roundRect(ctx, -s * 0.3, -s * 0.09, s * 0.6, s * 0.16, s * 0.06);
      ctx.fill();
      ctx.rotate(-0.9);
      ctx.fillStyle = PALETTE.silkDim;
      roundRect(ctx, -s * 0.3, -s * 0.08, s * 0.55, s * 0.15, s * 0.06);
      ctx.fill();
      ctx.restore();
    }
  }
}

// Relay gates span the whole corridor: thick bars in the fuse colour
// with a big lock, so gate and fuse read as a pair across the board.
function drawGates(ctx, world, geo) {
  for (const gate of world.maze.gates) {
    const d = DIR[gate.dir];
    const gx = geo.ox + (gate.x + 0.5 + d.dx * 0.5) * geo.cell;
    const gy = geo.oy + (gate.y + 0.5 + d.dy * 0.5) * geo.cell;
    const colour = KEY_COLORS[gate.colourIndex];
    const s = geo.cell;
    ctx.save();
    ctx.translate(gx, gy);
    if (d.dy !== 0) ctx.rotate(Math.PI / 2);
    if (gate.open) {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = colour;
      ctx.fillRect(-s * 0.11, -s * 0.55, s * 0.22, s * 0.34);
      ctx.fillRect(-s * 0.11, s * 0.21, s * 0.22, s * 0.34);
    } else {
      const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 0.95);
      halo.addColorStop(0, 'rgba(255,220,130,0.55)');
      halo.addColorStop(1, 'rgba(255,220,130,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(-s * 0.95, -s * 0.95, s * 1.9, s * 1.9);
      // Dark relay housing across the full corridor width.
      ctx.fillStyle = 'rgba(8,24,18,0.92)';
      ctx.fillRect(-s * 0.27, -s * 0.58, s * 0.54, s * 1.16);
      ctx.strokeStyle = colour;
      ctx.lineWidth = Math.max(3, s * 0.09);
      ctx.strokeRect(-s * 0.27, -s * 0.58, s * 0.54, s * 1.16);
      // Thick bars.
      ctx.fillStyle = colour;
      for (let i = -2; i <= 2; i++) {
        ctx.fillRect(-s * 0.2, i * s * 0.23 - s * 0.07, s * 0.4, s * 0.14);
      }
      // Big padlock in the middle.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3, s * 0.11);
      ctx.beginPath();
      ctx.arc(0, -s * 0.13, s * 0.19, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -s * 0.26, -s * 0.13, s * 0.52, s * 0.44, s * 0.08);
      ctx.fill();
      ctx.fillStyle = PALETTE.ink;
      ctx.beginPath();
      ctx.arc(0, s * 0.05, s * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-s * 0.033, s * 0.05, s * 0.066, s * 0.14);
    }
    ctx.restore();
  }
}

// The exit: a 1.5-cell gold pad, pulsing LED ring, light beam and a
// big EXIT tag. Red while any relay is locked (with a fuse slot),
// green once the way is open. Drawn above the dimming, always.
function drawExit(ctx, world, geo, t) {
  const { exit } = world.maze;
  const s = geo.cell;
  // The 1.5-cell pad is clamped inside the stage so a corner exit
  // never clips against the frame.
  const padHalf = s * 0.75;
  const cx = Math.max(STAGE.x + padHalf + 2, Math.min(
    STAGE.x + STAGE.w - padHalf - 2, geo.ox + (exit.x + 0.5) * s,
  ));
  const cy = Math.max(STAGE.y + padHalf + 2, Math.min(
    STAGE.y + STAGE.h - padHalf - 2, geo.oy + (exit.y + 0.5) * s,
  ));
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
  const unlocked = world.maze.gates.every((g) => g.open);
  const led = unlocked ? PALETTE.ledGreen : PALETTE.ledRed;
  const ledRgb = unlocked ? '61,255,122' : '255,59,48';

  // Light beam rising from the LED.
  const beam = ctx.createLinearGradient(0, cy - s * 3.6, 0, cy);
  beam.addColorStop(0, `rgba(${ledRgb},0)`);
  beam.addColorStop(1, `rgba(${ledRgb},${0.36 + pulse * 0.16})`);
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.2, cy);
  ctx.lineTo(cx - s * 0.62, cy - s * 3.6);
  ctx.lineTo(cx + s * 0.62, cy - s * 3.6);
  ctx.lineTo(cx + s * 0.2, cy);
  ctx.closePath();
  ctx.fill();

  // Gold pad, 1.5 cells wide, with corner vias.
  const pad = s * 1.5;
  ctx.fillStyle = '#8a5a10';
  roundRect(ctx, cx - pad / 2, cy - pad / 2 + 3, pad, pad, s * 0.22);
  ctx.fill();
  const padGrad = ctx.createLinearGradient(cx, cy - pad / 2, cx, cy + pad / 2);
  padGrad.addColorStop(0, '#ffd76b');
  padGrad.addColorStop(1, '#e8a33d');
  ctx.fillStyle = padGrad;
  roundRect(ctx, cx - pad / 2, cy - pad / 2, pad, pad, s * 0.22);
  ctx.fill();
  ctx.strokeStyle = '#fff3cf';
  ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.stroke();
  ctx.fillStyle = PALETTE.substrateDark;
  for (const [vx, vy] of [[-0.58, -0.58], [0.58, -0.58], [-0.58, 0.58], [0.58, 0.58]]) {
    ctx.beginPath();
    ctx.arc(cx + vx * s, cy + vy * s, Math.max(2.5, s * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  // Pulsing LED ring on the pad.
  ctx.strokeStyle = `rgba(${ledRgb},${0.9 - pulse * 0.45})`;
  ctx.lineWidth = Math.max(3, s * 0.11);
  ctx.beginPath();
  ctx.arc(cx, cy, s * (0.5 + pulse * 0.26), 0, Math.PI * 2);
  ctx.stroke();

  // LED dome with halo.
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 1.05);
  glow.addColorStop(0, `rgba(${ledRgb},0.85)`);
  glow.addColorStop(0.4, `rgba(${ledRgb},0.4)`);
  glow.addColorStop(1, `rgba(${ledRgb},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s * 1.05, cy - s * 1.05, s * 2.1, s * 2.1);
  ctx.fillStyle = led;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - s * 0.11, cy - s * 0.12, s * 0.14, 0, Math.PI * 2);
  ctx.fill();

  // Fuse slot while locked: an empty fuse outline under the LED.
  if (!unlocked) {
    ctx.save();
    ctx.globalAlpha = 0.95;
    drawFuseIcon(ctx, cx, cy + s * 0.52, s * 0.52, '#7a4a08');
    ctx.restore();
  }

  // EXIT tag, big and bold, left of the pad where nothing clips it.
  const labelW = Math.max(64, s * 1.85);
  const labelH = Math.max(24, s * 0.62);
  const lx = Math.max(STAGE.x + 2, cx - pad / 2 - labelW - s * 0.18);
  const ly = cy - labelH / 2;
  ctx.fillStyle = unlocked ? '#0d7a38' : '#c41f16';
  roundRect(ctx, lx, ly, labelW, labelH, labelH / 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(17, s * 0.44)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', lx + labelW / 2, ly + labelH / 2 + 1);
  ctx.textAlign = 'left';
}

// Static: a magenta glitch blob with RGB-split copies and white eyes.
function drawStatic(ctx, shade, geo, t) {
  const cx = geo.ox + shade.x * geo.cell;
  const cy = geo.oy + shade.y * geo.cell;
  const s = geo.cell;
  const jitter = Math.sin(t * 23 + shade.phase * 7) * s * 0.045;

  const blob = (ox, colour, alpha) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour;
    ctx.beginPath();
    const spikes = 13;
    for (let i = 0; i <= spikes; i++) {
      const angle = (i / spikes) * Math.PI * 2;
      const r = s * (0.3 + 0.2 * hash2(i, Math.floor(shade.phase * 10), 41));
      const px = cx + ox + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r * 1.08 + jitter * (i % 2 ? 1 : -1);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  // RGB split, then the deep magenta body with a dark outline.
  blob(-s * 0.1, PALETTE.cyan, 0.55);
  blob(s * 0.1, '#ff2a2a', 0.5);
  blob(0, '#c2185b', 0.98);
  blob(0, PALETTE.magenta, 0.55);
  // Scanline slice through the middle.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(cx - s * 0.38 + jitter * 2, cy + s * 0.12, s * 0.76, Math.max(2, s * 0.04));
  // White-hot eyes.
  for (const side of [-1, 1]) {
    const ex = cx + side * s * 0.15;
    const ey = cy - s * 0.13;
    const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, s * 0.17);
    glow.addColorStop(0, 'rgba(255,255,255,0.95)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - s * 0.17, ey - s * 0.17, s * 0.34, s * 0.34);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(3.5, s * 0.085), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b0a1a';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(1.8, s * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
}

// The chip: rounded square body, gold pins, cyan core, afterimage
// trail, and a charge ring that shifts cyan -> amber -> red.
function drawPlayer(ctx, world, geo, t) {
  const { player } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  const s = geo.cell;
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * s * 0.05 : Math.sin(t * 2) * s * 0.015;
  const blink = player.invulnerable > 0 && Math.floor(t * 12) % 2 === 0;

  // Afterimage trail: fading cyan chip ghosts.
  for (const point of world.trail) {
    const alpha = Math.max(0, point.life) * 0.55;
    ctx.fillStyle = `rgba(77,232,194,${alpha})`;
    const ghost = s * 0.52;
    roundRect(
      ctx,
      geo.ox + point.x * geo.cell - ghost / 2,
      geo.oy + point.y * geo.cell - ghost / 2,
      ghost, ghost, ghost * 0.24,
    );
    ctx.fill();
  }

  // Charge ring around the chip.
  const ringR = s * 0.62;
  ctx.lineWidth = Math.max(3.5, s * 0.1);
  ctx.strokeStyle = 'rgba(4,20,15,0.65)';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
  ctx.stroke();
  const chargeColour = world.oil > 45 ? PALETTE.cyan
    : world.oil > 20 ? PALETTE.gold : PALETTE.chargeLow;
  ctx.strokeStyle = chargeColour;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, -Math.PI / 2, -Math.PI / 2 + (world.oil / 100) * Math.PI * 2);
  ctx.stroke();

  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  const body = s * 0.78;
  const bx = cx - body / 2;
  const by = cy - body / 2 - bob;
  // Gold pins on all four sides.
  ctx.fillStyle = PALETTE.gold;
  const pinW = s * 0.09;
  const pinL = s * 0.16;
  for (let i = 0; i < 4; i++) {
    const off = body * (0.16 + i * 0.225);
    ctx.fillRect(bx + off - pinW / 2, by - pinL, pinW, pinL);
    ctx.fillRect(bx + off - pinW / 2, by + body, pinW, pinL);
    ctx.fillRect(bx - pinL, by + off - pinW / 2, pinL, pinW);
    ctx.fillRect(bx + body, by + off - pinW / 2, pinL, pinW);
  }
  // Body.
  const bodyGrad = ctx.createLinearGradient(bx, by, bx, by + body);
  bodyGrad.addColorStop(0, '#1d3a4a');
  bodyGrad.addColorStop(1, '#0e2233');
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, bx, by, body, body, body * 0.2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = Math.max(2.5, s * 0.07);
  ctx.stroke();
  // Pin-1 dot and silkscreen label.
  ctx.fillStyle = PALETTE.silk;
  ctx.beginPath();
  ctx.arc(bx + body * 0.18, by + body * 0.18, Math.max(2.5, s * 0.055), 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `bold ${Math.max(9, s * 0.24)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('U1', cx, by + body * 0.3);
  ctx.textAlign = 'left';
  // Cyan core eye, looking toward travel.
  const coreX = cx + player.faceX * s * 0.1;
  const coreY = cy + s * 0.08 - bob + player.faceY * s * 0.06;
  const coreGlow = ctx.createRadialGradient(coreX, coreY, 0, coreX, coreY, s * 0.34);
  coreGlow.addColorStop(0, 'rgba(190,255,240,1)');
  coreGlow.addColorStop(0.4, 'rgba(77,232,194,0.85)');
  coreGlow.addColorStop(1, 'rgba(77,232,194,0)');
  ctx.fillStyle = coreGlow;
  ctx.fillRect(coreX - s * 0.34, coreY - s * 0.34, s * 0.68, s * 0.68);
  ctx.fillStyle = '#eafff8';
  ctx.beginPath();
  ctx.arc(coreX, coreY, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Signal glow: cyan light near the chip, and beyond it the board
// dims 40% at most — never black, traces always readable.
function drawSignalGlow(ctx, world, geo) {
  const { player } = world;
  const cx = geo.ox + player.x * geo.cell;
  const cy = geo.oy + player.y * geo.cell;
  const radius = glowRadius(world) * geo.cell;

  const dim = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 1.9);
  dim.addColorStop(0, 'rgba(4,18,14,0)');
  dim.addColorStop(1, 'rgba(4,18,14,0.40)');
  ctx.fillStyle = dim;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  glow.addColorStop(0, 'rgba(77,232,194,0.40)');
  glow.addColorStop(0.55, 'rgba(77,232,194,0.16)');
  glow.addColorStop(1, 'rgba(77,232,194,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

// Expanding probe ring with tick marks, drawn over the dimming.
function drawProbeRing(ctx, world, geo) {
  if (!world.probe) return;
  const cx = geo.ox + world.probe.x * geo.cell;
  const cy = geo.oy + world.probe.y * geo.cell;
  const radius = probeRingRadius(world) * geo.cell;
  const fade = Math.max(0, 1 - world.probe.age / 0.85);
  ctx.save();
  ctx.strokeStyle = `rgba(77,232,194,${0.95 * fade})`;
  ctx.lineWidth = Math.max(3, geo.cell * 0.11);
  ctx.shadowColor = PALETTE.cyan;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(190,255,240,${0.6 * fade})`;
  ctx.lineWidth = Math.max(2, geo.cell * 0.06);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  // Radial ticks on the wavefront.
  ctx.strokeStyle = `rgba(77,232,194,${0.9 * fade})`;
  ctx.lineWidth = Math.max(2.5, geo.cell * 0.08);
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * radius * 0.94, cy + Math.sin(angle) * radius * 0.94);
    ctx.lineTo(cx + Math.cos(angle) * radius * 1.08, cy + Math.sin(angle) * radius * 1.08);
    ctx.stroke();
  }
  ctx.restore();
}

// Low-charge red vignette pulse at the stage edges.
function drawLowChargeVignette(ctx, world, t) {
  if (world.oil > 32 || world.cleared) return;
  const strength = (1 - world.oil / 32) * (0.34 + 0.16 * Math.sin(t * 4.5));
  const grad = ctx.createRadialGradient(
    STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2, STAGE.h * 0.34,
    STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2, STAGE.w * 0.62,
  );
  grad.addColorStop(0, 'rgba(232,58,42,0)');
  grad.addColorStop(1, `rgba(232,58,42,${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
}

function drawFloaters(ctx, world, geo) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const floater of world.floaters) {
    ctx.globalAlpha = Math.min(1, floater.life);
    ctx.font = `bold ${Math.max(17, geo.cell * 0.52)}px Verdana, sans-serif`;
    ctx.fillStyle = floater.colour;
    ctx.strokeStyle = 'rgba(4,20,15,0.85)';
    ctx.lineWidth = 4;
    const x = geo.ox + floater.x * geo.cell;
    const y = geo.oy + floater.y * geo.cell;
    ctx.strokeText(floater.text, x, y);
    ctx.fillText(floater.text, x, y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawMessage(ctx, world) {
  if (world.messageTime <= 0 || !world.message) return;
  ctx.font = 'bold 21px Verdana, sans-serif';
  const w = ctx.measureText(world.message).width + 44;
  const x = STAGE.x + (STAGE.w - w) / 2;
  const y = STAGE.y + STAGE.h - 58;
  ctx.fillStyle = 'rgba(6,26,20,0.92)';
  roundRect(ctx, x, y, w, 42, 21);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.silk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(world.message, STAGE.x + STAGE.w / 2, y + 22);
  ctx.textAlign = 'left';
}

// Full board stage. `t` is animation time in seconds (fixed in shots).
export function drawStage(ctx, world, t) {
  const geo = mazeGeometry(world);
  ctx.fillStyle = '#081f17';
  roundRect(ctx, STAGE.x - 6, STAGE.y - 6, STAGE.w + 12, STAGE.h + 12, 12);
  ctx.fill();
  ctx.save();
  roundRect(ctx, STAGE.x, STAGE.y, STAGE.w, STAGE.h, 8);
  ctx.clip();
  ctx.fillStyle = PALETTE.substrateDark;
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  drawFloor(ctx, world, geo);
  drawMarks(ctx, world, geo);
  drawPickups(ctx, world, geo, t);
  drawWalls(ctx, world, geo);
  drawRoutePreview(ctx, world, geo, t);
  drawGates(ctx, world, geo);
  drawSignalGlow(ctx, world, geo);
  // Exit, static, chip and probe stay bright above the dimming.
  drawExit(ctx, world, geo, t);
  for (const shade of world.shades) drawStatic(ctx, shade, geo, t);
  drawPlayer(ctx, world, geo, t);
  drawProbeRing(ctx, world, geo);
  drawLowChargeVignette(ctx, world, t);
  drawFloaters(ctx, world, geo);
  ctx.restore();
  drawMessage(ctx, world);
  return geo;
}
