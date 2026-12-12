// World state for one board run: the chip, its charge, fuses and
// relay gates, silkscreen marks, pickups, patrolling static, and the
// live TIME / STEPS / MAPPED counters the schematic panel reports.

import { LEVELS, TUNING } from './config.js';
import { makeRng, shuffle } from './random.js';
import {
  DIR, astar, bfsDistances, cellIndex, deadEnds, generateMaze,
  neighbours, shortestPath, wallSegments,
} from './maze.js';
import { updateProbe } from './probe.js';

export function createWorld(levelIndex) {
  const level = LEVELS[levelIndex];
  const maze = generateMaze(level);
  const rng = makeRng(level.seed * 7 + 13);

  // Pickups hide in dead ends away from the start, keys and exit.
  const reserved = new Set([
    cellIndex(maze, maze.start.x, maze.start.y),
    cellIndex(maze, maze.exit.x, maze.exit.y),
    ...maze.gates.map((g) => cellIndex(maze, g.keyX, g.keyY)),
  ]);
  const dist = bfsDistances(maze, maze.start.x, maze.start.y);
  const spots = shuffle(rng, deadEnds(maze).filter(
    (c) => !reserved.has(cellIndex(maze, c.x, c.y)) && dist[cellIndex(maze, c.x, c.y)] > 5,
  ));
  const pickups = [];
  const flaskCount = 2 + levelIndex;
  for (let i = 0; i < Math.min(flaskCount, spots.length); i++) {
    pickups.push({ kind: 'oil', x: spots[i].x, y: spots[i].y, taken: false });
  }
  for (let i = flaskCount; i < Math.min(flaskCount + 2, spots.length); i++) {
    pickups.push({ kind: 'chalk', x: spots[i].x, y: spots[i].y, taken: false });
  }
  for (const gate of maze.gates) {
    pickups.push({
      kind: 'key', x: gate.keyX, y: gate.keyY, taken: false,
      colourIndex: gate.colourIndex,
    });
  }

  // Shades start far from the cartographer, spread over the deep maze.
  const far = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (dist[cellIndex(maze, x, y)] > (maze.w + maze.h) * 0.55) far.push({ x, y });
    }
  }
  shuffle(rng, far);
  const shades = [];
  for (let i = 0; i < level.shades && far.length; i++) {
    const cell = far.splice(Math.floor((i + 0.5) * far.length / Math.max(1, level.shades)), 1)[0]
      || far.pop();
    shades.push({
      x: cell.x + 0.5, y: cell.y + 0.5,
      targetX: cell.x, targetY: cell.y,
      repath: 0, stun: 0, phase: rng() * Math.PI * 2,
    });
  }

  const world = {
    levelIndex,
    level,
    maze,
    segments: wallSegments(maze),
    player: {
      x: maze.start.x + 0.5, y: maze.start.y + 0.5,
      faceX: 1, faceY: 0, moving: false, walkPhase: 0,
      knockX: 0, knockY: 0, invulnerable: 0,
    },
    shades,
    pickups,
    chalkMarks: [],          // {x, y, dx, dy} silkscreen arrows on the board
    routeTrail: [{ x: maze.start.x, y: maze.start.y }], // cells actually walked
    routePreview: null,      // dashed A* preview cells (hover / click-walk)
    probe: null,             // in-flight probe pulse {x, y, age}
    probeCooldown: 0,
    floaters: [],            // rising pickup text {x, y, text, life, colour}
    explored: new Set(),     // cell indices inked into the atlas
    keysHeld: [],            // colour indices of keys in hand
    chalk: TUNING.chalkStart,
    oil: TUNING.oilStart,
    time: 0,
    steps: 0,
    lastCell: cellIndex(maze, maze.start.x, maze.start.y),
    walkPath: null,          // click-to-walk waypoints (cell centres)
    trail: [],               // recent positions, for the dash streak
    dashing: false,
    cleared: false,
    message: '',
    messageTime: 0,
    rng,
  };
  markExplored(world);
  return world;
}

export const playerCell = (world) => ({
  x: Math.floor(world.player.x),
  y: Math.floor(world.player.y),
});

export function exploredPercent(world) {
  return Math.round((world.explored.size / (world.maze.w * world.maze.h)) * 100);
}

export function glowRadius(world) {
  const t = Math.max(0, Math.min(1, world.oil / 100));
  return TUNING.lanternMin + (TUNING.lanternMax - TUNING.lanternMin) * t;
}

function markExplored(world) {
  const { maze, player } = world;
  const r = TUNING.exploreRadius;
  const x0 = Math.max(0, Math.floor(player.x - r));
  const x1 = Math.min(maze.w - 1, Math.floor(player.x + r));
  const y0 = Math.max(0, Math.floor(player.y - r));
  const y1 = Math.min(maze.h - 1, Math.floor(player.y + r));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - player.y;
      if (dx * dx + dy * dy <= r * r) world.explored.add(cellIndex(maze, x, y));
    }
  }
}

// Edges a closed gate currently blocks (open gates block nothing).
export function closedGateEdges(world) {
  return new Set(world.maze.gates.filter((g) => !g.open).map((g) => g.edge));
}

// Score breakdown shown on the clear panel. Mapping and saving charge
// pay; time and steps cost. Pure function so tests can pin the maths.
export function scoreBreakdown(world) {
  const base = 2000;
  const exploreBonus = exploredPercent(world) * 12;
  const chargeBonus = Math.round(world.oil) * 8;
  const timePenalty = Math.round(world.time) * 4;
  const stepPenalty = world.steps * 2;
  const total = Math.max(100, base + exploreBonus + chargeBonus - timePenalty - stepPenalty);
  return { base, exploreBonus, chargeBonus, timePenalty, stepPenalty, total };
}

export function starsFor(world) {
  if (world.time <= world.level.par) return 3;
  if (world.time <= world.level.par * 1.6) return 2;
  return 1;
}

export function sayMessage(world, text) {
  world.message = text;
  world.messageTime = 2.6;
}

// Push a circle out of nearby wall segments and closed gates.
function collide(world, p, radius) {
  const cx = Math.floor(p.x);
  const cy = Math.floor(p.y);
  const push = (x1, y1, x2, y2) => {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const len2 = vx * vx + vy * vy;
    let t = len2 ? ((p.x - x1) * vx + (p.y - y1) * vy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const nearX = x1 + vx * t;
    const nearY = y1 + vy * t;
    let dx = p.x - nearX;
    let dy = p.y - nearY;
    const d2 = dx * dx + dy * dy;
    if (d2 < radius * radius) {
      const d = Math.sqrt(d2) || 0.0001;
      if (d < 0.0002) { dx = -vy; dy = vx; }
      p.x = nearX + (dx / d) * radius;
      p.y = nearY + (dy / d) * radius;
    }
  };
  for (const seg of world.segments) {
    if (Math.abs(seg.cx - cx) > 1 || Math.abs(seg.cy - cy) > 1) continue;
    push(seg.x1, seg.y1, seg.x2, seg.y2);
  }
  for (const gate of world.maze.gates) {
    if (gate.open) continue;
    const d = DIR[gate.dir];
    const gx = gate.x + 0.5 + d.dx * 0.5;
    const gy = gate.y + 0.5 + d.dy * 0.5;
    if (Math.abs(gx - p.x) > 1.2 || Math.abs(gy - p.y) > 1.2) continue;
    if (d.dx !== 0) push(gx, gy - 0.5, gx, gy + 0.5);
    else push(gx - 0.5, gy, gx + 0.5, gy);
  }
  p.x = Math.max(radius, Math.min(world.maze.w - radius, p.x));
  p.y = Math.max(radius, Math.min(world.maze.h - radius, p.y));
}

// Click-to-walk: A* through mapped cells only, so the schematic is
// the limit of what the chip can plan. The dashed route preview shows
// the same path before and while it walks.
export function planWalk(world, cellX, cellY) {
  const from = playerCell(world);
  const path = astar(
    world.maze, from.x, from.y, cellX, cellY,
    closedGateEdges(world), world.explored,
  );
  if (path && path.length > 1) {
    world.walkPath = path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
    world.routePreview = path;
    return true;
  }
  return false;
}

// Hover preview: the dashed A* route to a mapped cell, without
// committing to walk it. Returns true when a route exists.
export function previewRoute(world, cellX, cellY) {
  const from = playerCell(world);
  if (from.x === cellX && from.y === cellY) {
    world.routePreview = null;
    return false;
  }
  const path = astar(
    world.maze, from.x, from.y, cellX, cellY,
    closedGateEdges(world), world.explored,
  );
  world.routePreview = path && path.length > 1 ? path : null;
  return Boolean(world.routePreview);
}

export function dropChalk(world) {
  if (world.chalk <= 0) {
    sayMessage(world, 'Out of silkscreen marks!');
    return false;
  }
  const cell = playerCell(world);
  const existing = world.chalkMarks.findIndex((m) => m.x === cell.x && m.y === cell.y);
  if (existing >= 0) world.chalkMarks.splice(existing, 1);
  world.chalkMarks.push({
    x: cell.x, y: cell.y,
    dx: Math.round(world.player.faceX), dy: Math.round(world.player.faceY),
  });
  world.chalk--;
  return true;
}

function updateShade(world, shade, dt, events) {
  if (shade.stun > 0) {
    shade.stun -= dt;
    return;
  }
  const { player, maze } = world;
  const dx = player.x - shade.x;
  const dy = player.y - shade.y;
  const distToPlayer = Math.hypot(dx, dy);
  shade.repath -= dt;
  const cell = { x: Math.floor(shade.x), y: Math.floor(shade.y) };
  const atTarget = Math.hypot(shade.x - (shade.targetX + 0.5), shade.y - (shade.targetY + 0.5)) < 0.08;

  if (shade.repath <= 0 || atTarget) {
    shade.repath = 0.45;
    let goal = null;
    if (distToPlayer < TUNING.shadeChaseRange) {
      goal = playerCell(world); // hunt: shortest path to the lantern
    } else if (atTarget || shade.repath <= 0) {
      const options = neighbours(maze, cell.x, cell.y, closedGateEdges(world));
      if (options.length) {
        const pick = options[Math.floor(world.rng() * options.length)];
        goal = { x: pick.x, y: pick.y };
      }
    }
    if (goal) {
      const path = shortestPath(maze, cell.x, cell.y, goal.x, goal.y, closedGateEdges(world));
      if (path && path.length > 1) {
        shade.targetX = path[1].x;
        shade.targetY = path[1].y;
      } else if (path) {
        shade.targetX = goal.x;
        shade.targetY = goal.y;
      }
    }
  }

  const tx = shade.targetX + 0.5 - shade.x;
  const ty = shade.targetY + 0.5 - shade.y;
  const len = Math.hypot(tx, ty);
  if (len > 0.02) {
    const speed = TUNING.shadeSpeed * (distToPlayer < TUNING.shadeChaseRange ? 1.12 : 0.72);
    shade.x += (tx / len) * speed * dt;
    shade.y += (ty / len) * speed * dt;
  }
  collide(world, shade, 0.30);

  if (distToPlayer < 0.55 && player.invulnerable <= 0 && !world.cleared) {
    world.oil = Math.max(0, world.oil - TUNING.shadeTouchOil);
    const pushLen = distToPlayer || 0.01;
    player.knockX = (dx / pushLen) * 7;
    player.knockY = (dy / pushLen) * 7;
    player.invulnerable = TUNING.invulnerableSeconds;
    shade.stun = 1.6;
    sayMessage(world, 'Static drains your charge! -15%');
    events.push('shade-hit');
  }
}

// Advance the world. `input` is {moveX, moveY, dash} from input.js.
// Returns event names ('key', 'gate', 'oil', 'chalk', 'shade-hit',
// 'clear') so main.js can play sounds without world knowing audio.
export function updateWorld(world, dt, input) {
  const events = [];
  if (world.cleared) return events;
  world.time += dt;
  if (world.messageTime > 0) world.messageTime -= dt;
  updateProbe(world, dt);
  for (const floater of world.floaters) {
    floater.life -= dt;
    floater.y -= dt * 0.55;
  }
  world.floaters = world.floaters.filter((floater) => floater.life > 0);
  const { player } = world;
  if (player.invulnerable > 0) player.invulnerable -= dt;

  // Oil drains with time; dashing burns it faster, an empty lantern
  // shrinks to a stub and slows the cartographer instead of killing.
  const drain = (100 / (world.level.par * 1.9)) * (input.dash && (input.moveX || input.moveY) ? 2.3 : 1);
  world.oil = Math.max(0, world.oil - drain * dt);

  let moveX = input.moveX;
  let moveY = input.moveY;
  if (moveX || moveY) {
    world.walkPath = null; // keys override click-walk
    world.routePreview = null;
  }
  if (!moveX && !moveY && world.walkPath && world.walkPath.length) {
    const target = world.walkPath[0];
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    if (Math.hypot(dx, dy) < 0.09) {
      world.walkPath.shift();
    } else {
      moveX = dx;
      moveY = dy;
    }
  }

  const moveLen = Math.hypot(moveX, moveY);
  player.moving = moveLen > 0.01;
  world.dashing = Boolean(input.dash && player.moving && world.oil > 0);
  if (player.moving) {
    const speed = TUNING.playerSpeed
      * (world.dashing ? TUNING.dashMultiplier : 1)
      * (world.oil <= 0 ? 0.55 : 1);
    player.faceX = moveX / moveLen;
    player.faceY = moveY / moveLen;
    player.x += (moveX / moveLen) * speed * dt;
    player.y += (moveY / moveLen) * speed * dt;
    player.walkPhase += dt * (world.dashing ? 15 : 10);
  }
  if (player.knockX || player.knockY) {
    player.x += player.knockX * dt;
    player.y += player.knockY * dt;
    const decay = Math.exp(-6 * dt);
    player.knockX *= decay;
    player.knockY *= decay;
    if (Math.hypot(player.knockX, player.knockY) < 0.05) {
      player.knockX = 0;
      player.knockY = 0;
    }
  }
  collide(world, player, TUNING.playerRadius);

  // Dash streak trail.
  world.trail.push({ x: player.x, y: player.y, life: world.dashing ? 0.45 : 0.18 });
  if (world.trail.length > 26) world.trail.shift();
  for (const point of world.trail) point.life -= dt;
  world.trail = world.trail.filter((point) => point.life > 0);

  const cell = playerCell(world);
  const cellIdx = cellIndex(world.maze, cell.x, cell.y);
  if (cellIdx !== world.lastCell) {
    world.steps++;
    world.lastCell = cellIdx;
    world.routeTrail.push({ x: cell.x, y: cell.y });
    if (world.routeTrail.length > 900) world.routeTrail.shift();
    if (world.steps % 2 === 0) events.push('step');
  }
  markExplored(world);

  // Pickups.
  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    if (Math.hypot(player.x - (pickup.x + 0.5), player.y - (pickup.y + 0.5)) > 0.55) continue;
    pickup.taken = true;
    if (pickup.kind === 'key') {
      world.keysHeld.push(pickup.colourIndex);
      sayMessage(world, 'Fuse found! Find the matching relay.');
      events.push('key');
    } else if (pickup.kind === 'oil') {
      world.oil = Math.min(100, world.oil + TUNING.oilFlask);
      sayMessage(world, `Battery +${TUNING.oilFlask}% charge`);
      world.floaters.push({
        x: pickup.x + 0.5, y: pickup.y + 0.2,
        text: `+${TUNING.oilFlask}%`, life: 1.4, colour: '#9be838',
      });
      events.push('oil');
    } else {
      world.chalk += TUNING.chalkPickup;
      sayMessage(world, `Silkscreen marks +${TUNING.chalkPickup}`);
      events.push('chalk');
    }
  }

  // Gates open when the matching key is carried up to them.
  for (const gate of world.maze.gates) {
    if (gate.open) continue;
    const d = DIR[gate.dir];
    const gx = gate.x + 0.5 + d.dx * 0.5;
    const gy = gate.y + 0.5 + d.dy * 0.5;
    if (Math.hypot(player.x - gx, player.y - gy) > 0.95) continue;
    const keyAt = world.keysHeld.indexOf(gate.colourIndex);
    if (keyAt >= 0) {
      gate.open = true;
      world.keysHeld.splice(keyAt, 1);
      sayMessage(world, 'Relay open — signal through!');
      events.push('gate');
    } else if (world.messageTime <= 0) {
      sayMessage(world, 'Relay locked. Its fuse hides in a dead end.');
    }
  }

  for (const shade of world.shades) updateShade(world, shade, dt, events);

  if (cell.x === world.maze.exit.x && cell.y === world.maze.exit.y) {
    world.cleared = true;
    events.push('clear');
  }
  return events;
}
