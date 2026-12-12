// TRACEROUTE — entry point. Owns the game state machine (title,
// play, pause, clear), the animation loop, click/hover routing, the
// probe trigger, and sound triggers. A ?shot=1..4 parameter stages a
// deterministic screenshot state instead of starting live play.

import { STAGE, VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { sounds } from './audio.js';
import {
  createWorld, dropChalk, planWalk, previewRoute, scoreBreakdown, updateWorld,
} from './world.js';
import { fireProbe } from './probe.js';
import { drawBackdrop, drawStage, drawTopBar, mazeGeometry } from './render.js';
import { PROBE_BUTTON, drawPanel } from './atlas.js';
import {
  NEXT_BUTTON, REPLAY_BUTTON, drawClear, drawPause, drawTitle,
  drawTutorialHint, hitButton, levelButtons,
} from './screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const staged = stageShot(params);

const game = {
  screen: staged ? staged.screen : 'title',
  world: staged ? staged.world : createWorld(0),
  hint: staged ? staged.hint || '' : '',
  hintTime: staged && staged.hint ? 999 : 0,
  totalScore: 0,
  finishedLevels: new Set(),
};

function startLevel(levelIndex) {
  game.world = createWorld(levelIndex);
  game.screen = 'play';
  game.hint = levelIndex === 0
    ? 'WASD / arrows to move — route to the red EXIT LED!'
    : '';
  game.hintTime = 6;
}

function handleEvents() {
  for (const event of input.drainEvents()) {
    if (game.screen === 'title') {
      if (event.startsWith('level:')) startLevel(Number(event.slice(6)));
      else if (event === 'confirm' || event === 'probe') startLevel(0);
    } else if (game.screen === 'play') {
      if (event === 'pause') game.screen = 'pause';
      else if (event === 'restart') startLevel(game.world.levelIndex);
      else if (event === 'chalk' && dropChalk(game.world)) sounds.chalk();
      else if (event === 'probe' && fireProbe(game.world)) sounds.probe();
    } else if (game.screen === 'pause') {
      if (event === 'pause' || event === 'confirm') game.screen = 'play';
      else if (event === 'restart') startLevel(game.world.levelIndex);
    } else if (game.screen === 'clear') {
      if (event === 'restart') startLevel(game.world.levelIndex);
      else if (event === 'confirm' || event === 'probe') advance();
    }
  }
}

function advance() {
  const next = game.world.levelIndex + 1;
  if (next >= 5) {
    game.screen = 'title';
    game.world = createWorld(0);
  } else {
    startLevel(next);
  }
}

function handleClicks() {
  for (const click of input.drainClicks()) {
    if (game.screen === 'title') {
      for (const button of levelButtons()) {
        if (hitButton(button, click.x, click.y)) {
          sounds.click();
          startLevel(button.levelIndex);
        }
      }
    } else if (game.screen === 'play') {
      const probeDist = Math.hypot(click.x - PROBE_BUTTON.x, click.y - PROBE_BUTTON.y);
      if (click.button === 0 && probeDist <= PROBE_BUTTON.r) {
        if (fireProbe(game.world)) sounds.probe();
      } else if (click.button === 2) {
        if (dropChalk(game.world)) sounds.chalk();
      } else if (click.button === 0) {
        // Click mapped board to route there along the schematic.
        const geo = mazeGeometry(game.world);
        const cellX = Math.floor((click.x - geo.ox) / geo.cell);
        const cellY = Math.floor((click.y - geo.oy) / geo.cell);
        if (cellX >= 0 && cellY >= 0 && cellX < game.world.maze.w && cellY < game.world.maze.h) {
          if (planWalk(game.world, cellX, cellY)) sounds.click();
        }
      }
    } else if (game.screen === 'clear') {
      if (hitButton(NEXT_BUTTON, click.x, click.y)) {
        sounds.click();
        advance();
      } else if (hitButton(REPLAY_BUTTON, click.x, click.y)) {
        sounds.click();
        startLevel(game.world.levelIndex);
      }
    }
  }
}

const EVENT_SOUNDS = {
  step: () => sounds.step(),
  key: () => sounds.key(),
  gate: () => sounds.gate(),
  oil: () => sounds.oil(),
  chalk: () => sounds.chalk(),
  'shade-hit': () => sounds.shadeHit(),
  clear: () => sounds.clear(),
};

// Hovering mapped board previews the dashed A* route to that cell.
function updateHoverPreview() {
  if (game.screen !== 'play' || game.world.walkPath) return;
  const { mouse } = input;
  if (!mouse.inside) {
    game.world.routePreview = null;
    return;
  }
  const geo = mazeGeometry(game.world);
  const cellX = Math.floor((mouse.x - geo.ox) / geo.cell);
  const cellY = Math.floor((mouse.y - geo.oy) / geo.cell);
  if (cellX >= 0 && cellY >= 0 && cellX < game.world.maze.w && cellY < game.world.maze.h) {
    previewRoute(game.world, cellX, cellY);
  } else {
    game.world.routePreview = null;
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = staged ? 1.234 : now / 1000; // fixed animation time in shots

  if (!staged) {
    handleEvents();
    handleClicks();
    updateHoverPreview();
    if (game.screen === 'play') {
      const events = updateWorld(game.world, dt, input.movement());
      for (const event of events) {
        if (EVENT_SOUNDS[event]) EVENT_SOUNDS[event]();
        if (event === 'clear') {
          game.screen = 'clear';
          if (!game.finishedLevels.has(game.world.levelIndex)) {
            game.finishedLevels.add(game.world.levelIndex);
            game.totalScore += scoreBreakdown(game.world).total;
          }
        }
      }
      if (game.hintTime > 0) game.hintTime -= dt;
    }
  }

  drawBackdrop(ctx);
  const liveScore = game.screen === 'title' || game.finishedLevels.has(game.world.levelIndex)
    ? game.totalScore
    : game.totalScore + scoreBreakdown(game.world).total;
  drawTopBar(ctx, game.world, liveScore);
  drawStage(ctx, game.world, t);
  drawPanel(ctx, game.world);
  if (game.hint && game.hintTime > 0 && game.screen === 'play') {
    drawTutorialHint(ctx, game.hint);
  }
  if (game.screen === 'title') drawTitle(ctx, t);
  else if (game.screen === 'pause') drawPause(ctx);
  else if (game.screen === 'clear') drawClear(ctx, game.world, game.world.levelIndex === 4);
  void STAGE;

  if (!staged) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Exposed for automated play-testing in a headless browser.
window.__traceroute = game;
