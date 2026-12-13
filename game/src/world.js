// World state for one level run: the cartographer, lantern oil, keys
// and gates, chalk marks, pickups, patrolling shades, and the live
// TIME / STEPS / EXPLORED counters the atlas panel reports.

import { LEVELS, TUNING } from './config.js';
import { makeRng, shuffle } from './random.js';
import {
  DIR, astar, bfsDistances, cellIndex, deadEnds, generateMaze,
  neighbours, shortestPath, wallSegments,
} from './maze.js';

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
    chalkMarks: [],          // {x, y, dx, dy} arrows left on the floor
    explored: new Set(),     // cell indices inked into the atlas
    route: [{ x: maze.start.x, y: maze.start.y }], // cells walked, drawn on the atlas
    keysHeld: [],            // colour indices of keys in hand
    chalk: TUNING.chalkStart,
    flares: TUNING.flareStart,
    flareTime: 0,            // seconds of flare-brightened lantern left
    threads: TUNING.threadStart,
    threadTime: 0,           // seconds the thread route stays drawn
    threadPath: null,        // cells from player back to the start
    compasses: TUNING.compassStart,
    compassTime: 0,          // seconds the exit arrow stays drawn
    freezes: TUNING.freezeStart,
    freezeTime: 0,           // seconds shades stay frozen
    // Ghost rival (level 3+): walks the true solution path, gates
    // treated as passable, arriving exactly at par time.
    ghostPath: levelIndex >= 2
      ? shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y)
      : null,
    wrongTurns: 0,           // dead ends entered; each costs oil
    deadEndCell: -1,         // dead end currently occupied, if any
    // Par steps for a thorough charting run, scaled to maze size.
    parSteps: Math.round(level.w * level.h * 0.85),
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

export function lanternRadius(world) {
  const t = Math.max(0, Math.min(1, world.oil / 100));
  const base = TUNING.lanternMin + (TUNING.lanternMax - TUNING.lanternMin) * t;
  return world.flareTime > 0 ? base + 1.2 : base;
}

// Compass point of the exit from the player, for the panel hint.
const COMPASS = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
export function exitHint(world) {
  const { maze } = world;
  const from = playerCell(world);
  // Gates block unless open or their key is in hand; if the way is
  // barred, the honest hint routes via the key that opens it.
  const blocked = new Set(maze.gates
    .filter((g) => !g.open && !world.keysHeld.includes(g.colourIndex))
    .map((g) => g.edge));
  let path = shortestPath(maze, from.x, from.y, maze.exit.x, maze.exit.y, blocked);
  let viaKey = false;
  if (!path) {
    const gate = maze.gates.find((g) => !g.open && !world.keysHeld.includes(g.colourIndex));
    if (gate) {
      path = shortestPath(maze, from.x, from.y, gate.keyX, gate.keyY, blocked);
      viaKey = true;
    }
  }
  const dx = maze.exit.x - from.x;
  const dy = maze.exit.y - from.y;
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return {
    steps: path ? path.length - 1 : null,
    direction: COMPASS[((octant % 8) + 8) % 8],
    viaKey,
  };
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

// Score breakdown shown on the clear panel. Exploring and saving oil
// pay; time and steps cost. Pure function so tests can pin the maths.
export function scoreBreakdown(world) {
  const base = 2000;
  const exploreBonus = exploredPercent(world) * 12;
  const oilBonus = Math.round(world.oil) * 8;
  const timePenalty = Math.round(world.time) * 4;
  const stepPenalty = world.steps * 2;
  const wrongPenalty = (world.wrongTurns || 0) * 25;
  const total = Math.max(
    100, base + exploreBonus + oilBonus - timePenalty - stepPenalty - wrongPenalty,
  );
  return { base, exploreBonus, oilBonus, timePenalty, stepPenalty, wrongPenalty, total };
}

export function starsFor(world) {
  if (world.time <= world.level.par) return 3;
  if (world.time <= world.level.par * 1.6) return 2;
  return 1;
}

function say(world, text) {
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

// Click-to-walk: A* through explored cells only, so the atlas is the
// limit of what the cartographer can plan.
export function planWalk(world, cellX, cellY) {
  const from = playerCell(world);
  const path = astar(
    world.maze, from.x, from.y, cellX, cellY,
    closedGateEdges(world), world.explored,
  );
  if (path && path.length > 1) {
    world.walkPath = path.slice(1).map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 }));
    return true;
  }
  return false;
}

export function dropChalk(world) {
  if (world.chalk <= 0) {
    say(world, 'Out of chalk!');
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

// Route tool 2: a flare inks the atlas in a radius through walls and
// makes the lantern burn brighter for a few seconds.
export function useFlare(world) {
  if (world.flares <= 0) {
    say(world, 'Out of flares!');
    return false;
  }
  world.flares--;
  world.flareTime = TUNING.flareSeconds;
  const { maze, player } = world;
  const r = TUNING.flareRadius;
  for (let y = Math.max(0, Math.floor(player.y - r)); y <= Math.min(maze.h - 1, Math.floor(player.y + r)); y++) {
    for (let x = Math.max(0, Math.floor(player.x - r)); x <= Math.min(maze.w - 1, Math.floor(player.x + r)); x++) {
      const dx = x + 0.5 - player.x;
      const dy = y + 0.5 - player.y;
      if (dx * dx + dy * dy <= r * r) world.explored.add(cellIndex(maze, x, y));
    }
  }
  say(world, 'Flare lit — the atlas inks around you!');
  return true;
}

// Route tool 3: thread unspools the shortest way back to the start,
// drawn on maze and atlas until it fades.
export function useThread(world) {
  if (world.threads <= 0) {
    say(world, 'Out of thread!');
    return false;
  }
  const from = playerCell(world);
  const path = shortestPath(
    world.maze, from.x, from.y, world.maze.start.x, world.maze.start.y,
    closedGateEdges(world),
  ) || shortestPath(world.maze, from.x, from.y, world.maze.start.x, world.maze.start.y);
  if (!path || path.length < 2) {
    say(world, 'You are already at the start.');
    return false;
  }
  world.threads--;
  world.threadPath = path;
  world.threadTime = TUNING.threadSeconds;
  say(world, `Thread laid — ${path.length - 1} steps back to the start.`);
  return true;
}

// Ghost position in cell coordinates at the current run time, or
// null on levels without a ghost. Progress is linear in time: the
// ghost reaches the exit exactly when the clock hits par.
export function ghostPosition(world) {
  if (!world.ghostPath || world.ghostPath.length < 2) return null;
  const frac = Math.max(0, Math.min(1, world.time / world.level.par));
  const along = frac * (world.ghostPath.length - 1);
  const i = Math.min(world.ghostPath.length - 2, Math.floor(along));
  const f = along - i;
  const a = world.ghostPath[i];
  const b = world.ghostPath[i + 1];
  return {
    x: a.x + 0.5 + (b.x - a.x) * f,
    y: a.y + 0.5 + (b.y - a.y) * f,
    finished: frac >= 1,
  };
}

// Route tool 4: the compass needle swings to the exit and holds an
// arrow plus true step distance over the maze for a few seconds.
export function useCompass(world) {
  if (world.compasses <= 0) {
    say(world, 'Out of compass charges!');
    return false;
  }
  world.compasses--;
  world.compassTime = TUNING.compassSeconds;
  const hint = exitHint(world);
  say(world, hint.steps === null
    ? `Compass: exit ${hint.direction}, way barred by a gate.`
    : `Compass: exit ${hint.direction}, ~${hint.steps} steps${hint.viaKey ? ' via the key' : ''}.`);
  return true;
}

// Route tool 5: freeze stops every shade where it stands — no
// hunting, no touch — while the cartographer keeps moving.
export function useFreeze(world) {
  if (world.freezes <= 0) {
    say(world, 'Out of freeze charges!');
    return false;
  }
  if (!world.shades.length) {
    say(world, 'No shades here to freeze.');
    return false;
  }
  world.freezes--;
  world.freezeTime = TUNING.freezeSeconds;
  say(world, `Freeze! Shades held for ${TUNING.freezeSeconds}s.`);
  return true;
}

function updateShade(world, shade, dt, events) {
  if (world.freezeTime > 0) return; // frozen solid, touch included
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
    say(world, 'A shade snuffs your lantern! -15% oil');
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
  if (world.flareTime > 0) world.flareTime -= dt;
  if (world.threadTime > 0) world.threadTime -= dt;
  if (world.compassTime > 0) world.compassTime -= dt;
  if (world.freezeTime > 0) world.freezeTime -= dt;
  const { player } = world;
  if (player.invulnerable > 0) player.invulnerable -= dt;

  // Oil drains with time; dashing burns it faster, an empty lantern
  // shrinks to a stub and slows the cartographer instead of killing.
  const drain = (100 / (world.level.par * 1.9)) * (input.dash && (input.moveX || input.moveY) ? 2.3 : 1);
  world.oil = Math.max(0, world.oil - drain * dt);

  let moveX = input.moveX;
  let moveY = input.moveY;
  if (moveX || moveY) world.walkPath = null; // keys override click-walk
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
    world.route.push({ x: cell.x, y: cell.y });
    if (world.steps % 2 === 0) events.push('step');
    // Wrong turns: entering a dead end (start, exit and key cells
    // excused) counts once per visit and burns a little oil.
    const isDeadEnd = neighbours(world.maze, cell.x, cell.y).length === 1
      && !(cell.x === world.maze.start.x && cell.y === world.maze.start.y)
      && !(cell.x === world.maze.exit.x && cell.y === world.maze.exit.y)
      && !world.pickups.some((p) => p.kind === 'key' && p.x === cell.x && p.y === cell.y);
    if (isDeadEnd && world.deadEndCell !== cellIdx) {
      world.deadEndCell = cellIdx;
      world.wrongTurns++;
      world.oil = Math.max(0, world.oil - TUNING.wrongTurnOil);
      say(world, `Dead end — wrong turn ${world.wrongTurns} · −${TUNING.wrongTurnOil} oil`);
      events.push('wrong-turn');
    } else if (!isDeadEnd) {
      world.deadEndCell = -1;
    }
  }
  markExplored(world);

  // Pickups.
  for (const pickup of world.pickups) {
    if (pickup.taken) continue;
    if (Math.hypot(player.x - (pickup.x + 0.5), player.y - (pickup.y + 0.5)) > 0.55) continue;
    pickup.taken = true;
    if (pickup.kind === 'key') {
      world.keysHeld.push(pickup.colourIndex);
      say(world, 'Key found! Find the matching gate.');
      events.push('key');
    } else if (pickup.kind === 'oil') {
      world.oil = Math.min(100, world.oil + TUNING.oilFlask);
      say(world, `Oil +${TUNING.oilFlask}%`);
      events.push('oil');
    } else {
      world.chalk += TUNING.chalkPickup;
      say(world, `Chalk +${TUNING.chalkPickup}`);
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
      say(world, 'The gate swings open!');
      events.push('gate');
    } else if (world.messageTime <= 0) {
      say(world, 'Locked. The key hides in a dead end.');
    }
  }

  for (const shade of world.shades) updateShade(world, shade, dt, events);

  if (cell.x === world.maze.exit.x && cell.y === world.maze.exit.y) {
    world.cleared = true;
    events.push('clear');
  }
  return events;
}
