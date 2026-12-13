// Deterministic staged states for the four screenshots (?shot=1..4).
// Each shot builds a real world through createWorld, then walks the
// cartographer along the true solution path and sets the counters to a
// consistent mid-run moment, so every number on screen agrees with
// the maze, the atlas ink and the score formula.

import { DIR, cellIndex, neighbours, shortestPath } from './maze.js';
import { createWorld } from './world.js';

// Solution path with gates treated as passable (the staged runs hold
// or have used their keys).
function solutionPath(world) {
  const { maze } = world;
  return shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
}

function placePlayer(world, cell, faceToward) {
  world.player.x = cell.x + 0.5;
  world.player.y = cell.y + 0.5;
  if (faceToward) {
    const dx = faceToward.x - cell.x;
    const dy = faceToward.y - cell.y;
    const len = Math.hypot(dx, dy) || 1;
    world.player.faceX = dx / len;
    world.player.faceY = dy / len;
  }
  world.player.moving = true;
  world.player.walkPhase = 2.2;
  world.lastCell = cellIndex(world.maze, cell.x, cell.y);
}

// Ink the atlas along the travelled route: cells nearest the path up
// to `upto` first, until exactly `percent` of the maze is charted.
function inkAtlas(world, path, upto, percent) {
  const { maze } = world;
  const total = maze.w * maze.h;
  const target = Math.round((percent / 100) * total);
  const route = path.slice(0, upto + 1);
  const scored = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      let best = Infinity;
      for (const cell of route) {
        const d = Math.hypot(x - cell.x, y - cell.y);
        if (d < best) best = d;
      }
      scored.push({ index: cellIndex(maze, x, y), d: best });
    }
  }
  scored.sort((a, b) => a.d - b.d);
  world.explored = new Set(scored.slice(0, target).map((s) => s.index));
  // The cartographer's own cell is always charted.
  const pc = { x: Math.floor(world.player.x), y: Math.floor(world.player.y) };
  world.explored.add(cellIndex(maze, pc.x, pc.y));
}

function takePickup(world, kind, colourIndex = null) {
  const pickup = world.pickups.find(
    (p) => p.kind === kind && (colourIndex === null || p.colourIndex === colourIndex),
  );
  if (pickup) pickup.taken = true;
  return pickup;
}

// Park a shade on a corridor cell a few cells from the player, clear
// of the lantern glow, where its silhouette and eyes read as danger.
function placeShade(world, shade, minDist, maxDist) {
  const { maze, player } = world;
  let best = null;
  let bestScore = -Infinity;
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const d = Math.hypot(x + 0.5 - player.x, y + 0.5 - player.y);
      if (d < minDist || d > maxDist) continue;
      if (neighbours(maze, x, y).length < 2) continue;
      // Prefer cells up-left of the player so shades never hide the exit.
      const score = (player.x - x) + (player.y - y) * 0.5 - Math.abs(d - (minDist + maxDist) / 2);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  if (best) {
    shade.x = best.x + 0.5;
    shade.y = best.y + 0.5;
    shade.targetX = best.x;
    shade.targetY = best.y;
  }
}

// Shot 1 (cover): level 3 mid-run, brass key in hand, its gate just
// ahead, a shade closing in beyond the lantern glow, exit beacon lit.
function shotCover() {
  const world = createWorld(2);
  const path = solutionPath(world);
  const gate = world.maze.gates[0];
  const gateAt = path.findIndex((c) => c.x === gate.x && c.y === gate.y);
  const at = Math.max(2, gateAt); // standing at the gate threshold
  placePlayer(world, path[at], path[at + 1]);
  // Step back so the whole barred gate and padlock clear the hood.
  world.player.x -= DIR[gate.dir].dx * 0.45;
  world.player.y -= DIR[gate.dir].dy * 0.45;
  takePickup(world, 'key', gate.colourIndex);
  world.keysHeld = [gate.colourIndex];
  world.time = 107;      // 01:47
  world.steps = 132;
  world.oil = 64;
  world.chalk = 4;
  inkAtlas(world, path, at, 62);
  world.route = path.slice(0, at + 1);
  if (world.shades[0]) placeShade(world, world.shades[0], 4.2, 6.5);
  world.message = 'Brass key in hand — the gate is just ahead!';
  world.messageTime = 3;
  return { world, screen: 'play' };
}

// Shot 2: level 1, early survey, chalk arrows marking the way back.
function shotStart() {
  const world = createWorld(0);
  const path = solutionPath(world);
  const at = Math.min(path.length - 2, Math.round(path.length * 0.42));
  placePlayer(world, path[at], path[at + 1]);
  world.time = 41;       // 00:41
  world.steps = 46;
  world.oil = 47;
  world.chalk = 3;
  inkAtlas(world, path, at, 27);
  world.route = path.slice(0, at + 1);
  for (const back of [Math.round(at * 0.35), Math.round(at * 0.7)]) {
    const cell = path[back];
    const next = path[Math.min(path.length - 1, back + 1)];
    world.chalkMarks.push({
      x: cell.x, y: cell.y,
      dx: Math.sign(next.x - cell.x), dy: Math.sign(next.y - cell.y),
    });
  }
  return {
    world,
    screen: 'play',
    hint: 'WASD / arrows to move — follow the coral EXIT beacon!',
  };
}

// Shot 3: level 4 late run, both gates open, oil nearly gone, two
// shades hunting, dash streak behind the cartographer.
function shotLate() {
  const world = createWorld(3);
  const path = solutionPath(world);
  const at = Math.min(path.length - 3, Math.round(path.length * 0.8));
  placePlayer(world, path[at], path[at + 1]);
  for (const gate of world.maze.gates) {
    gate.open = true;
    takePickup(world, 'key', gate.colourIndex);
  }
  world.keysHeld = [];
  world.time = 192;      // 03:12
  world.steps = 286;
  world.oil = 31;
  world.chalk = 2;
  world.dashing = true;
  inkAtlas(world, path, at, 81);
  world.route = path.slice(0, at + 1);
  // Second shade joins the hunt for the late-game squeeze.
  if (world.shades.length < 2) {
    world.shades.push({
      x: 0, y: 0, targetX: 0, targetY: 0, repath: 0, stun: 0, phase: 2.4,
    });
  }
  placeShade(world, world.shades[0], 3.4, 5.2);
  placeShade(world, world.shades[1], 5.5, 8);
  // Dash streak along the last few path cells.
  world.trail = [];
  for (let i = 0; i < 9; i++) {
    const cell = path[Math.max(0, at - i)];
    world.trail.push({
      x: cell.x + 0.5 + (world.player.x - (cell.x + 0.5)) * (i / 9) * 0.4,
      y: cell.y + 0.5 + (world.player.y - (cell.y + 0.5)) * (i / 9) * 0.4,
      life: 0.45 - i * 0.045,
    });
  }
  world.message = 'Oil running low — dash for the beacon!';
  world.messageTime = 3;
  return { world, screen: 'play' };
}

// Shot 4: level 4 clear — cartographer standing on the exit, compact
// translucent panel, three stars, atlas almost fully inked.
function shotClear() {
  const world = createWorld(3);
  const path = solutionPath(world);
  for (const gate of world.maze.gates) {
    gate.open = true;
    takePickup(world, 'key', gate.colourIndex);
  }
  placePlayer(world, world.maze.exit, null);
  world.player.faceX = -0.7;
  world.player.faceY = 0.7;
  world.player.moving = false;
  world.cleared = true;
  world.time = 238;      // 03:58 against par 04:30
  world.steps = 341;
  world.oil = 24;
  world.chalk = 2;
  inkAtlas(world, path, path.length - 1, 92);
  world.route = path.slice();
  if (world.shades[0]) placeShade(world, world.shades[0], 6, 9);
  return { world, screen: 'clear' };
}

const SHOTS = { 1: shotCover, 2: shotStart, 3: shotLate, 4: shotClear };

// Returns {world, screen, hint?} for ?shot=1..4, or null for live play.
export function stageShot(params) {
  const shot = SHOTS[params.get('shot')];
  return shot ? shot() : null;
}
