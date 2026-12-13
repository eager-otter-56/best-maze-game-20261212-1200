// Title, pause, level-clear and all-clear screens. The clear panel is
// deliberately compact and translucent, parked left of centre, so the
// cartographer standing on the exit beacon and the inked atlas stay
// visible behind it.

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
  ctx.fillStyle = primary ? PALETTE.mintDark : 'rgba(247,236,201,0.92)';
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = primary ? PALETTE.mint : PALETTE.parchmentEdge;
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

// Level-select buttons on the title screen: 12 campaign levels, 6x2.
export function levelButtons() {
  return LEVELS.map((level, i) => ({
    x: 196 + (i % 6) * 150, y: 452 + Math.floor(i / 6) * 92,
    w: 138, h: 82, levelIndex: i,
  }));
}

export function drawTitle(ctx, t, campaignStars = []) {
  ctx.fillStyle = 'rgba(10,17,28,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Lantern glow behind the title.
  const glow = ctx.createRadialGradient(VIEW_W / 2, 190, 0, VIEW_W / 2, 190, 340);
  glow.addColorStop(0, 'rgba(255,190,90,0.5)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW_W / 2 - 340, -150, 680, 680);

  ctx.fillStyle = '#f7ecc9';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('LANTERN ATLAS', VIEW_W / 2, 205);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(VIEW_W / 2 - 260, 228, 520, 5);
  ctx.fillStyle = '#e8d5a8';
  ctx.font = 'italic 25px Georgia, serif';
  ctx.fillText('Chart the dusk maze. Ink the atlas. Reach the mint beacon.', VIEW_W / 2, 278);

  ctx.fillStyle = '#f7ecc9';
  ctx.font = '20px Verdana, sans-serif';
  const lines = [
    'WASD / arrows move · Shift dashes (burns oil) · click charted floor to walk there',
    'Keys hide in dead ends and open their colour-matched gates · six route tools (1–5 + ⇧ dash)',
    'Oil drains, shades snuff 15% on touch, and from level 3 a ghost races you at par pace!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 332 + i * 32));

  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText(`TWELVE CHARTED MAZES — CHOOSE A LEVEL  (★ ${campaignStars.reduce((a, b) => a + b, 0)}/36)`, VIEW_W / 2, 440);

  for (const button of levelButtons()) {
    const level = LEVELS[button.levelIndex];
    const pulse = button.levelIndex === 0 ? 0.5 + 0.5 * Math.sin(t * 3) : 0;
    ctx.fillStyle = button.levelIndex === 0 ? PALETTE.mintDark : 'rgba(247,236,201,0.95)';
    roundRect(ctx, button.x, button.y, button.w, button.h, 14);
    ctx.fill();
    if (pulse > 0.6) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = button.levelIndex === 0 ? '#ffffff' : PALETTE.ink;
    ctx.font = 'bold 30px Verdana, sans-serif';
    ctx.fillText(String(button.levelIndex + 1), button.x + button.w / 2, button.y + 34);
    ctx.font = 'bold 13px Verdana, sans-serif';
    ctx.fillText(level.name, button.x + button.w / 2, button.y + 54);
    ctx.font = '12px Verdana, sans-serif';
    ctx.globalAlpha = 0.85;
    const earned = campaignStars[button.levelIndex] || 0;
    ctx.fillText(`${level.w}×${level.h} · par ${formatTime(level.par)} · ${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}`, button.x + button.w / 2, button.y + 72);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#c9b98a';
  ctx.font = '17px Verdana, sans-serif';
  ctx.fillText('Enter starts level 1 · click any level · every maze is seeded, so the maze you learn stays learned', VIEW_W / 2, 668);
  ctx.textAlign = 'left';
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,17,28,0.62)';
  ctx.fillRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7ecc9';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('PAUSED', STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2 - 10);
  ctx.font = '21px Verdana, sans-serif';
  ctx.fillText('P or Esc to resume · R to restart the level', STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2 + 36);
  ctx.textAlign = 'left';
}

export const NEXT_BUTTON = { x: 300, y: 556, w: 240, h: 54 };
export const REPLAY_BUTTON = { x: 560, y: 556, w: 200, h: 54 };

function drawStars(ctx, count, cx, cy, size) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * size * 1.7;
    ctx.fillStyle = i < count ? PALETTE.gold : 'rgba(90,64,32,0.35)';
    ctx.strokeStyle = i < count ? '#c98500' : 'rgba(90,64,32,0.5)';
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

// Compact translucent clear panel over the left half of the maze.
export function drawClear(ctx, world, isFinalLevel, totalScore = null) {
  const score = scoreBreakdown(world);
  const panel = { x: 110, y: 110, w: 620, h: 512 };
  ctx.fillStyle = 'rgba(247,236,201,0.88)';
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(
    isFinalLevel ? 'THE ATLAS IS COMPLETE!' : `LEVEL ${world.levelIndex + 1} CHARTED!`,
    panel.x + panel.w / 2, panel.y + 62,
  );
  drawStars(ctx, starsFor(world), panel.x + panel.w / 2, panel.y + 112, 30);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(
    `TIME ${formatTime(world.time)}  ·  PAR ${formatTime(world.level.par)}`,
    panel.x + panel.w / 2, panel.y + 172,
  );
  ctx.font = '21px Verdana, sans-serif';
  ctx.fillText(
    `STEPS ${world.steps} / par ${world.parSteps}  ·  EXPLORED ${exploredPercent(world)}%`
    + `   ·   OIL LEFT ${Math.round(world.oil)}%`,
    panel.x + panel.w / 2, panel.y + 210,
  );

  // Score breakdown, two columns of small print.
  ctx.font = '19px Verdana, sans-serif';
  ctx.fillStyle = '#5a4632';
  const rows = [
    ['Survey base', `+${score.base}`],
    [`Atlas inked ${exploredPercent(world)}%`, `+${score.exploreBonus}`],
    ['Oil saved', `+${score.oilBonus}`],
    ['Time', `−${score.timePenalty}`],
    ['Steps', `−${score.stepPenalty}`],
    [`Wrong turns ×${world.wrongTurns || 0}`, `−${score.wrongPenalty}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = panel.y + 248 + i * 27;
    ctx.textAlign = 'left';
    ctx.fillText(label, panel.x + 150, y);
    ctx.textAlign = 'right';
    ctx.fillText(value, panel.x + panel.w - 150, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9a6a14';
  ctx.font = 'bold 36px Verdana, sans-serif';
  const total = totalScore === null ? score.total : totalScore;
  ctx.fillText(
    total > score.total ? `LEVEL ${score.total}  ·  TOTAL ${total}` : `SCORE ${score.total}`,
    panel.x + panel.w / 2, panel.y + 248 + rows.length * 27 + 22,
  );
  ctx.textAlign = 'left';

  if (!isFinalLevel) drawButton(ctx, NEXT_BUTTON, 'NEXT LEVEL ▸', true);
  else drawButton(ctx, NEXT_BUTTON, 'TITLE SCREEN', true);
  drawButton(ctx, REPLAY_BUTTON, 'REPLAY (R)');
}

export function drawTutorialHint(ctx, text) {
  ctx.font = 'bold 22px Verdana, sans-serif';
  const w = ctx.measureText(text).width + 48;
  const x = STAGE.x + (STAGE.w - w) / 2;
  const y = STAGE.y + 18;
  ctx.fillStyle = 'rgba(16,22,34,0.9)';
  roundRect(ctx, x, y, w, 46, 23);
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#f7ecc9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, STAGE.x + STAGE.w / 2, y + 24);
  ctx.textAlign = 'left';
}
