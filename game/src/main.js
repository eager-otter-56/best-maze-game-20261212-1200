// Lantern Atlas — entry point. Owns the game state machine (title,
// play, pause, clear), the animation loop, click routing, and sound
// triggers. A ?shot=1..4 parameter stages a deterministic screenshot
// state instead of starting live play.

import { LEVELS, STAGE, VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { sounds } from './audio.js';
import {
  createWorld, dropChalk, planWalk, scoreBreakdown, starsFor, updateWorld,
  useCompass, useFlare, useFreeze, useThread,
} from './world.js';
import {
  drawBackdrop, drawFeatureStrip, drawStage, drawTopBar, mazeGeometry,
} from './render.js';
import { drawPanel } from './atlas.js';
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
  totalScore: staged ? staged.banked || 0 : 0,
  finishedLevels: new Set(),
  campaignStars: staged && staged.campaignStars
    ? staged.campaignStars.slice()
    : new Array(LEVELS.length).fill(0),
};

function startLevel(levelIndex) {
  game.world = createWorld(levelIndex);
  game.screen = 'play';
  game.hint = levelIndex === 0
    ? 'WASD / arrows to move — follow the mint EXIT beacon!'
    : '';
  game.hintTime = 6;
}

function handleEvents() {
  for (const event of input.drainEvents()) {
    if (game.screen === 'title') {
      if (event.startsWith('level:')) startLevel(Number(event.slice(6)));
      else if (event === 'confirm') startLevel(0);
    } else if (game.screen === 'play') {
      if (event === 'pause') game.screen = 'pause';
      else if (event === 'restart') startLevel(game.world.levelIndex);
      else if (event === 'chalk' && dropChalk(game.world)) sounds.chalk();
      else if (event === 'flare' && useFlare(game.world)) sounds.oil();
      else if (event === 'thread' && useThread(game.world)) sounds.click();
      else if (event === 'compass' && useCompass(game.world)) sounds.click();
      else if (event === 'freeze' && useFreeze(game.world)) sounds.chalk();
      // Numbered route tools: 1 chalk, 2 flare, 3 thread, 4 compass, 5 freeze.
      else if (event === 'level:0' && dropChalk(game.world)) sounds.chalk();
      else if (event === 'level:1' && useFlare(game.world)) sounds.oil();
      else if (event === 'level:2' && useThread(game.world)) sounds.click();
      else if (event === 'level:3' && useCompass(game.world)) sounds.click();
      else if (event === 'level:4' && useFreeze(game.world)) sounds.chalk();
    } else if (game.screen === 'pause') {
      if (event === 'pause' || event === 'confirm') game.screen = 'play';
      else if (event === 'restart') startLevel(game.world.levelIndex);
    } else if (game.screen === 'clear') {
      if (event === 'restart') startLevel(game.world.levelIndex);
      else if (event === 'confirm') advance();
    }
  }
}

function advance() {
  const next = game.world.levelIndex + 1;
  if (next >= LEVELS.length) {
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
      if (click.button === 2) {
        if (dropChalk(game.world)) sounds.chalk();
      } else if (click.button === 0) {
        // Click charted floor to walk there along the atlas. The
        // stage is a tile grid; a corridor tile maps to its cell.
        const geo = mazeGeometry(game.world);
        const tileX = Math.floor((click.x - geo.tileOx) / geo.tile);
        const tileY = Math.floor((click.y - geo.tileOy) / geo.tile);
        const cellX = Math.round((tileX - 1) / 2);
        const cellY = Math.round((tileY - 1) / 2);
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

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const t = staged ? 1.234 : now / 1000; // fixed animation time in shots

  if (!staged) {
    handleEvents();
    handleClicks();
    if (game.screen === 'play') {
      const events = updateWorld(game.world, dt, input.movement());
      for (const event of events) {
        if (EVENT_SOUNDS[event]) EVENT_SOUNDS[event]();
        if (event === 'clear') {
          game.screen = 'clear';
          if (!game.finishedLevels.has(game.world.levelIndex)) {
            game.finishedLevels.add(game.world.levelIndex);
            game.totalScore += scoreBreakdown(game.world).total;
            game.campaignStars[game.world.levelIndex] = Math.max(
              game.campaignStars[game.world.levelIndex], starsFor(game.world));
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
  drawFeatureStrip(ctx);
  drawPanel(ctx, game.world, game.campaignStars);
  if (game.hint && game.hintTime > 0 && game.screen === 'play') {
    drawTutorialHint(ctx, game.hint);
  }
  if (game.screen === 'title') drawTitle(ctx, t, game.campaignStars);
  else if (game.screen === 'pause') drawPause(ctx);
  else if (game.screen === 'clear') drawClear(ctx, game.world, game.world.levelIndex === LEVELS.length - 1, liveScore);
  void STAGE;

  if (!staged) requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Exposed for automated play-testing in a headless browser.
window.__lanternAtlas = game;
