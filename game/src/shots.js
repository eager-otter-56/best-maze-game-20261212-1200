// Deterministic staged states for the four screenshots (?shot=1..4).
// Each shot builds a real world through createWorld, then routes the
// chip along the true solution path and sets the counters to a
// consistent mid-run moment, so every number on screen agrees with
// the maze, the schematic ink and the score formula. Charge reads
// 64 -> 47 -> 31 -> 24 across the sheet: it only ever drains.

import { DIR, cellIndex, neighbours, shortestPath } from './maze.js';
import { createWorld } from './world.js';
import { fireProbe } from './probe.js';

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

// Ink the schematic along the travelled route: cells nearest the path
// up to `upto` first, until exactly `percent` of the board is mapped.
// The walked trail is recorded too, for the cyan thread on the map.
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
  world.routeTrail = route.map((c) => ({ x: c.x, y: c.y }));
  // The chip's own cell is always mapped.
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

// Park static on a corridor cell a few cells from the player, clear
// of the signal glow, where its glitch silhouette reads as danger.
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

// Shot 1 (cover): board 3 mid-run, gold fuse in hand, dashed route
// preview running to the locked relay just ahead, silkscreen trail
// behind, static 3-4 cells off, red exit LED lit. No probe ring here.
function shotCover() {
  const world = createWorld(2);
  const path = solutionPath(world);
  const gate = world.maze.gates[0];
  const gateAt = path.findIndex((c) => c.x === gate.x && c.y === gate.y);
  const at = Math.max(2, gateAt - 4); // four cells short of the relay
  placePlayer(world, path[at], path[at + 1]);
  takePickup(world, 'key', gate.colourIndex);
  world.keysHeld = [gate.colourIndex];
  world.time = 107;      // 01:47
  world.steps = 132;
  world.oil = 64;
  world.chalk = 4;
  inkAtlas(world, path, at, 62);
  // The real hover/click route preview, aimed through the relay.
  world.routePreview = path.slice(at, Math.min(path.length, gateAt + 3));
  // Silkscreen arrows left along the way in.
  for (const back of [Math.round(at * 0.45), Math.round(at * 0.75)]) {
    const cell = path[back];
    const next = path[Math.min(path.length - 1, back + 1)];
    world.chalkMarks.push({
      x: cell.x, y: cell.y,
      dx: Math.sign(next.x - cell.x), dy: Math.sign(next.y - cell.y),
    });
  }
  if (world.shades[0]) placeShade(world, world.shades[0], 3.2, 4.4);
  world.message = 'Fuse in hand — the relay is ahead!';
  world.messageTime = 3;
  return { world, screen: 'play' };
}

// Shot 2: board 1, probe mid-pulse — the cyan ring expanding, a fresh
// schematic patch inked through walls, charge just spent 59 -> 47.
function shotStart() {
  const world = createWorld(0);
  const path = solutionPath(world);
  const at = Math.min(path.length - 2, Math.round(path.length * 0.34));
  placePlayer(world, path[at], path[at + 1]);
  world.time = 41;       // 00:41
  world.steps = 47;
  world.chalk = 3;
  inkAtlas(world, path, at, 19);
  for (const back of [Math.round(at * 0.35), Math.round(at * 0.7)]) {
    const cell = path[back];
    const next = path[Math.min(path.length - 1, back + 1)];
    world.chalkMarks.push({
      x: cell.x, y: cell.y,
      dx: Math.sign(next.x - cell.x), dy: Math.sign(next.y - cell.y),
    });
  }
  // Fire the real probe, then freeze the ring mid-expansion.
  world.oil = 59;
  fireProbe(world);
  if (world.probe) world.probe.age = 0.27;
  world.message = 'Probe -12% — schematic updated through walls';
  world.messageTime = 3;
  return { world, screen: 'play' };
}

// Shot 3: board 4 late run, both relays open, charge low at 31%, two
// statics hunting, afterimage trail behind the chip.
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
  world.message = 'Charge low — dash for the exit LED!';
  world.messageTime = 3;
  return { world, screen: 'play' };
}

// Shot 4: board 4 clear — chip standing on the green exit LED,
// compact translucent panel, three stars, schematic almost full.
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
  if (world.shades[0]) placeShade(world, world.shades[0], 6, 9);
  return { world, screen: 'clear' };
}

const SHOTS = { 1: shotCover, 2: shotStart, 3: shotLate, 4: shotClear };

// Returns {world, screen, hint?} for ?shot=1..4, or null for live play.
export function stageShot(params) {
  const shot = SHOTS[params.get('shot')];
  return shot ? shot() : null;
}
