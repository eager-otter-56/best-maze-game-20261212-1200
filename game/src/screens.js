// Title, pause, board-clear and all-clear screens. The clear panel is
// deliberately compact and translucent, parked left of centre, so the
// chip standing on the exit LED and the mapped schematic stay visible.

import { LEVELS, PALETTE, STAGE, VIEW_H, VIEW_W } from './config.js';
import { exploredPercent, scoreBreakdown, starsFor } from './world.js';
import { formatTime } from './render.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawButton(ctx, button, label, primary = false) {
  ctx.fillStyle = primary ? '#0d7a5c' : 'rgba(242,239,228,0.95)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = primary ? PALETTE.cyan : PALETTE.copperDark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = primary ? '#ffffff' : PALETTE.ink;
  ctx.font = 'bold 21px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  ctx.textAlign = 'left';
}

export const hitButton = (button, x, y) => (
  x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h
);

// Board-select buttons on the title screen.
export function levelButtons() {
  return LEVELS.map((level, i) => ({
    x: 290 + i * 142, y: 470, w: 128, h: 96, levelIndex: i,
  }));
}

export function drawTitle(ctx, t) {
  ctx.fillStyle = 'rgba(5,20,15,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Cyan signal glow behind the title.
  const glow = ctx.createRadialGradient(VIEW_W / 2, 190, 0, VIEW_W / 2, 190, 340);
  glow.addColorStop(0, 'rgba(77,232,194,0.42)');
  glow.addColorStop(1, 'rgba(77,232,194,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW_W / 2 - 340, -150, 680, 680);

  ctx.fillStyle = PALETTE.silk;
  ctx.font = 'bold 92px Verdana, sans-serif';
  ctx.fillText('TRACEROUTE', VIEW_W / 2, 205);
  ctx.fillStyle = PALETTE.copper;
  ctx.fillRect(VIEW_W / 2 - 260, 228, 520, 5);
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = 'italic 25px Verdana, sans-serif';
  ctx.fillText('Route the signal across a blackout circuit board.', VIEW_W / 2, 278);

  ctx.fillStyle = PALETTE.silk;
  ctx.font = '20px Verdana, sans-serif';
  const lines = [
    'WASD / arrows move · Shift dashes (burns charge) · click mapped floor to route there',
    'Fuses hide in dead ends and open their colour-matched relays · C drops a silkscreen mark',
    'SPACE probes: -12% charge maps through walls · static drains 15% on touch — keep moving!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 332 + i * 32));

  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText('CHOOSE A BOARD  (or press 1–5)', VIEW_W / 2, 448);

  for (const button of levelButtons()) {
    const level = LEVELS[button.levelIndex];
    const pulse = button.levelIndex === 0 ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
    ctx.fillStyle = button.levelIndex === 0 ? '#0d7a5c' : 'rgba(242,239,228,0.95)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 14);
    ctx.fill();
    if (pulse > 0.6) {
      ctx.strokeStyle = PALETTE.cyan;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = button.levelIndex === 0 ? '#ffffff' : PALETTE.ink;
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.fillText(String(button.levelIndex + 1), button.x + button.w / 2, button.y + 46);
    ctx.font = 'bold 14px Verdana, sans-serif';
    ctx.fillText(level.name, button.x + button.w / 2, button.y + 70);
    ctx.font = '13px Verdana, sans-serif';
    ctx.globalAlpha = 0.85;
    ctx.fillText(`${level.w}×${level.h} · par ${formatTime(level.par)}`, button.x + button.w / 2, button.y + 89);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#9fc4b4';
  ctx.font = '17px Verdana, sans-serif';
  ctx.fillText('Enter starts board 1 · every board is seeded, so the route you learn stays learned', VIEW_W / 2, 620);
  ctx.textAlign = 'left';
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,20,15,0.66)';
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.silk;
  ctx.font = 'bold 64px Verdana, sans-serif';
  ctx.fillText('PAUSED', STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2 - 10);
  ctx.font = '21px Verdana, sans-serif';
  ctx.fillText('P or Esc to resume · R to restart the board', STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2 + 36);
  ctx.textAlign = 'left';
}

export const NEXT_BUTTON = { x: 300, y: 556, w: 240, h: 54 };
export const REPLAY_BUTTON = { x: 560, y: 556, w: 200, h: 54 };

function drawStars(ctx, count, cx, cy, size) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * size * 1.7;
    ctx.fillStyle = i < count ? PALETTE.gold : 'rgba(16,35,28,0.3)';
    ctx.strokeStyle = i < count ? PALETTE.copperDark : 'rgba(16,35,28,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let p = 0; p < 10; p++) {
      const angle = -Math.PI / 2 + (p * Math.PI) / 5;
      const r = p % 2 === 0 ? size : size * 0.45;
      const px = x + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

// Compact translucent clear panel over the left half of the board.
export function drawClear(ctx, world, isFinalLevel) {
  const score = scoreBreakdown(world);
  const panel = { x: 110, y: 110, w: 620, h: 512 };
  ctx.fillStyle = 'rgba(242,239,228,0.9)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.copperDark;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 46px Verdana, sans-serif';
  ctx.fillText(
    isFinalLevel ? 'ALL BOARDS ROUTED!' : `BOARD ${world.levelIndex + 1} ROUTED!`,
    panel.x + panel.w / 2, panel.y + 62,
  );
  drawStars(ctx, starsFor(world), panel.x + panel.w / 2, panel.y + 112, 30);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(
    `TIME ${formatTime(world.time)}  ·  PAR ${formatTime(world.level.par)}`,
    panel.x + panel.w / 2, panel.y + 172,
  );
  ctx.font = '23px Verdana, sans-serif';
  ctx.fillText(
    `STEPS ${world.steps}   ·   MAPPED ${exploredPercent(world)}%   ·   CHARGE ${Math.round(world.oil)}%`,
    panel.x + panel.w / 2, panel.y + 210,
  );

  // Score breakdown, two columns of small print.
  ctx.font = '19px Verdana, sans-serif';
  ctx.fillStyle = '#4a4230';
  const rows = [
    ['Signal base', `+${score.base}`],
    [`Schematic mapped ${exploredPercent(world)}%`, `+${score.exploreBonus}`],
    ['Charge saved', `+${score.chargeBonus}`],
    ['Time', `−${score.timePenalty}`],
    ['Steps', `−${score.stepPenalty}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = panel.y + 248 + i * 27;
    ctx.textAlign = 'left';
    ctx.fillText(label, panel.x + 150, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, panel.x + panel.w - 150, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0d7a5c';
  ctx.font = 'bold 36px Verdana, sans-serif';
  ctx.fillText(`SCORE ${score.total}`, panel.x + panel.w / 2, panel.y + 248 + rows.length * 27 + 22);
  ctx.textAlign = 'left';

  if (!isFinalLevel) drawButton(ctx, NEXT_BUTTON, 'NEXT BOARD ▸', true);
  else drawButton(ctx, NEXT_BUTTON, 'TITLE SCREEN', true);
  drawButton(ctx, REPLAY_BUTTON, 'REPLAY (R)');
}

export function drawTutorialHint(ctx, text) {
  ctx.font = 'bold 22px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 48;
  const x = STAGE.x + (STAGE.w - w) / 2;
  const y = STAGE.y + 18;
  ctx.fillStyle = 'rgba(6,26,20,0.92)';
  roundRect(ctx, x, y, w, 46, 23);
  ctx.fill();
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.silk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, STAGE.x + STAGE.w / 2, y + 24);
  ctx.textAlign = 'left';
}
