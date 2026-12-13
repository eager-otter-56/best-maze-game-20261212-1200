// Deterministic staged states for the four screenshots (?shot=1..4).
// Each shot builds a real world through createWorld, then walks the
// cartographer along the true solution path and sets the counters to a
// consistent mid-run moment, so every number on screen agrees with
// the maze, the atlas ink and the score formula.

import { cellIndex, neighbours, shortestPath } from './maze.js';
import { createWorld, useThread } from './world.js';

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
  const at = Math.max(2, gateAt - 1); // a full cell short of the gate
  placePlayer(world, path[at], path[at + 1]);
  takePickup(world, 'key', gate.colourIndex);
  world.keysHeld = [gate.colourIndex];
  world.time = 107;      // 01:47
  world.steps = 132;
  world.oil = 64;
  world.chalk = 4;
  world.wrongTurns = 3;
  world.flares = 2;
  world.threads = 2;
  world.compasses = 1;
  world.freezes = 2;
  inkAtlas(world, path, at, 62);
  world.route = path.slice(0, at + 1);
  if (world.shades[0]) placeShade(world, world.shades[0], 4.2, 6.5);
  world.message = 'Brass key in hand — the gate is just ahead!';
  world.messageTime = 3;
  // Banked score from levels 1-2, so the header reads cumulative.
  return { world, screen: 'play', banked: 3800, campaignStars: [3, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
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
  world.wrongTurns = 1;
  world.flares = 2;
  world.threads = 2;
  world.compasses = 2;
  world.freezes = 2;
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
  useThread(world); // dashed route back, threads 2 -> 1
  world.message = '';
  world.messageTime = 0;
  return {
    world,
    screen: 'play',
    banked: 0,
    campaignStars: new Array(12).fill(0),
    hint: 'WASD / arrows to move — follow the mint EXIT beacon!',
  };
}

// Shot 3: level 4 late run, first gate open behind, second key in
// hand with its closed gate in frame, oil nearly gone, two shades.
function shotLate() {
  const world = createWorld(3);
  const path = solutionPath(world);
  const lastGate = world.maze.gates[world.maze.gates.length - 1];
  const gateAt = path.findIndex((c) => c.x === lastGate.x && c.y === lastGate.y);
  const at = Math.max(2, gateAt - 3); // clear of the last gate, in frame
  placePlayer(world, path[at], path[at + 1]);
  for (const gate of world.maze.gates) {
    gate.open = gate !== lastGate;
    takePickup(world, 'key', gate.colourIndex);
  }
  world.keysHeld = [lastGate.colourIndex];
  world.time = 192;      // 03:12
  world.steps = 286;
  world.oil = 31;
  world.chalk = 2;
  world.wrongTurns = 7;
  world.flares = 1;
  world.threads = 1;
  world.compasses = 1;
  world.compassTime = 6;   // compass arrow up, pointing at the exit
  world.freezes = 1;
  world.freezeTime = 4;    // shades held in ice rings
  world.dashing = true;
  inkAtlas(world, path, at, 81);
  world.route = path.slice(0, at + 1);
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
  world.message = 'Oil low — second key in hand, one gate to go!';
  world.messageTime = 3;
  return { world, screen: 'play', banked: 6150, campaignStars: [3, 2, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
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
  world.time = 216;      // 03:36 against par 04:30
  world.steps = 310;
  world.oil = 28;
  world.chalk = 2;
  world.wrongTurns = 8;
  world.flares = 1;
  world.threads = 1;
  world.compasses = 1;
  world.freezes = 1;
  inkAtlas(world, path, path.length - 1, 96);
  world.route = path.slice();
  if (world.shades[0]) placeShade(world, world.shades[0], 6, 9);
  return { world, screen: 'clear', banked: 6200, campaignStars: [3, 2, 3, 3, 0, 0, 0, 0, 0, 0, 0, 0] };
}

const SHOTS = { 1: shotCover, 2: shotStart, 3: shotLate, 4: shotClear };

// Returns {world, screen, hint?} for ?shot=1..4, or null for live play.
export function stageShot(params) {
  const shot = SHOTS[params.get('shot')];
  return shot ? shot() : null;
}
