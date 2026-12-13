// Logic tests for Lantern Atlas, runnable with plain node:
//   node tests/logic.test.mjs
// Pins the promises the game makes: every seeded level is solvable,
// each locked gate truly blocks the shortest path until its key is
// fetched from a reachable dead end, and the score/star maths is sane.

import assert from 'node:assert/strict';
import { LEVELS } from '../game/src/config.js';
import {
  bfsDistances, cellIndex, deadEnds, edgeKey, generateMaze,
  neighbours, shortestPath,
} from '../game/src/maze.js';
import {
  createWorld, exitHint, exploredPercent, ghostPosition, scoreBreakdown,
  starsFor, updateWorld, useCompass, useFlare, useFreeze, useThread,
} from '../game/src/world.js';

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log(`ok - ${name}`);
}

for (const [index, level] of LEVELS.entries()) {
  check(`level ${index + 1} (${level.w}x${level.h}) maze is fully reachable`, () => {
    const maze = generateMaze(level);
    const dist = bfsDistances(maze, maze.start.x, maze.start.y);
    for (let i = 0; i < maze.w * maze.h; i++) {
      assert.notEqual(dist[i], -1, `cell ${i} unreachable`);
    }
    const path = shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
    assert.ok(path && path.length > level.w, 'solution path exists');
  });

  check(`level ${index + 1} gates block until keyed, keys reachable in dead ends`, () => {
    const maze = generateMaze(level);
    assert.equal(maze.gates.length, level.gates);
    const ends = new Set(deadEnds(maze).map((c) => cellIndex(maze, c.x, c.y)));
    maze.gates.forEach((gate, gateIndex) => {
      // With this gate (and any later gate) closed but earlier gates
      // open, the exit must be unreachable: the gate truly blocks.
      const closed = new Set(maze.gates.slice(gateIndex).map((g) => g.edge));
      const blockedPath = shortestPath(
        maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y, closed,
      );
      assert.equal(blockedPath, null, `gate ${gateIndex} must block the exit`);
      // The gate edge lies on the shortest route when all gates open.
      const openPath = shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
      assert.ok(openPath, 'route exists with this gate open');
      const onPath = openPath.some((cell, i) => {
        if (i === openPath.length - 1) return false;
        const next = openPath[i + 1];
        const dir = next.x > cell.x ? 1 : next.x < cell.x ? 3 : next.y > cell.y ? 2 : 0;
        return edgeKey(cell.x, cell.y, dir) === gate.edge;
      });
      assert.ok(onPath, `gate ${gateIndex} sits on the shortest path`);
      // Key: in a dead end, reachable while this gate stays closed
      // (earlier gates may be opened first).
      assert.ok(
        ends.has(cellIndex(maze, gate.keyX, gate.keyY)),
        `key ${gateIndex} hides in a dead end`,
      );
      const reach = bfsDistances(maze, maze.start.x, maze.start.y, closed);
      assert.ok(
        reach[cellIndex(maze, gate.keyX, gate.keyY)] > 0,
        `key ${gateIndex} reachable before its gate opens`,
      );
      // The gate passage itself is a real opening in the walls.
      const options = neighbours(maze, gate.x, gate.y);
      assert.ok(options.some((n) => n.dir === gate.dir), 'gate edge is an opening');
    });
  });

  check(`level ${index + 1} world starts consistent`, () => {
    const world = createWorld(index);
    assert.equal(world.shades.length, level.shades);
    assert.equal(world.oil, 100);
    assert.ok(exploredPercent(world) > 0 && exploredPercent(world) < 40);
    const keys = world.pickups.filter((p) => p.kind === 'key');
    assert.equal(keys.length, level.gates);
  });
}

check('score breakdown adds up and rewards exploration and saved oil', () => {
  const world = createWorld(3);
  world.time = 238;
  world.steps = 341;
  world.oil = 31;
  const totalCells = world.maze.w * world.maze.h;
  world.explored = new Set(Array.from({ length: Math.round(totalCells * 0.92) }, (_, i) => i));
  assert.equal(exploredPercent(world), 92);
  const score = scoreBreakdown(world);
  assert.equal(
    score.total,
    Math.max(100, score.base + score.exploreBonus + score.oilBonus
      - score.timePenalty - score.stepPenalty),
  );
  assert.ok(score.total > 1500, `staged clear scores well (${score.total})`);

  const slow = createWorld(3);
  slow.time = 500;
  slow.steps = 700;
  slow.oil = 0;
  assert.ok(scoreBreakdown(slow).total < score.total, 'slow empty run scores less');
  assert.ok(scoreBreakdown(slow).total >= 100, 'score floor holds');
});

check('stars follow par time', () => {
  const world = createWorld(3); // par 270s
  world.time = 238;
  assert.equal(starsFor(world), 3);
  world.time = 270;
  assert.equal(starsFor(world), 3);
  world.time = 400;
  assert.equal(starsFor(world), 2);
  world.time = 600;
  assert.equal(starsFor(world), 1);
});

check('walked route is recorded for the atlas trail', () => {
  const world = createWorld(0);
  assert.equal(world.route.length, 1);
  const next = neighbours(world.maze, world.maze.start.x, world.maze.start.y)[0];
  world.player.x = next.x + 0.5;
  world.player.y = next.y + 0.5;
  updateWorld(world, 0.016, { moveX: 0, moveY: 0, dash: false });
  assert.equal(world.steps, 1);
  assert.deepEqual(world.route[1], { x: next.x, y: next.y });
});

check('wrong turn counts once per dead-end visit and costs oil', () => {
  const world = createWorld(2);
  const keyCells = new Set(world.pickups.filter((p) => p.kind === 'key')
    .map((p) => cellIndex(world.maze, p.x, p.y)));
  const dead = deadEnds(world.maze).find((c) => !keyCells.has(cellIndex(world.maze, c.x, c.y))
    && !(c.x === world.maze.start.x && c.y === world.maze.start.y)
    && !(c.x === world.maze.exit.x && c.y === world.maze.exit.y));
  assert.ok(dead, 'a plain dead end exists');
  world.pickups.forEach((p) => { p.taken = true; }); // no oil flask masking the cost
  const oilBefore = world.oil;
  world.player.x = dead.x + 0.5;
  world.player.y = dead.y + 0.5;
  updateWorld(world, 0.016, { moveX: 0, moveY: 0, dash: false });
  assert.equal(world.wrongTurns, 1);
  assert.ok(world.oil <= oilBefore - 2, 'dead end burns 2 oil');
  // Staying put does not recount; leaving and returning does.
  updateWorld(world, 0.016, { moveX: 0, moveY: 0, dash: false });
  assert.equal(world.wrongTurns, 1);
  const out = neighbours(world.maze, dead.x, dead.y)[0];
  world.player.x = out.x + 0.5;
  world.player.y = out.y + 0.5;
  updateWorld(world, 0.016, { moveX: 0, moveY: 0, dash: false });
  world.player.x = dead.x + 0.5;
  world.player.y = dead.y + 0.5;
  updateWorld(world, 0.016, { moveX: 0, moveY: 0, dash: false });
  assert.equal(world.wrongTurns, 2);
});

check('flare inks the atlas radius and spends a charge', () => {
  const world = createWorld(3);
  const before = world.explored.size;
  assert.equal(useFlare(world), true);
  assert.equal(world.flares, 1);
  assert.ok(world.explored.size > before, 'flare inks new cells');
  assert.ok(world.flareTime > 0, 'lantern brightened');
  world.flares = 0;
  assert.equal(useFlare(world), false);
});

check('thread lays a route back to the start; exit hint is sane', () => {
  const world = createWorld(2);
  const path = shortestPath(
    world.maze, world.maze.start.x, world.maze.start.y,
    world.maze.exit.x, world.maze.exit.y,
  );
  const mid = path[Math.floor(path.length / 2)];
  world.player.x = mid.x + 0.5;
  world.player.y = mid.y + 0.5;
  assert.equal(useThread(world), true);
  assert.equal(world.threads, 1);
  assert.ok(world.threadPath.length > 2, 'thread path exists');
  const end = world.threadPath[world.threadPath.length - 1];
  assert.deepEqual(end, { x: world.maze.start.x, y: world.maze.start.y });
  const hint = exitHint(world);
  assert.ok(hint.steps === null || hint.steps > 0, 'exit steps positive or barred');
  assert.ok(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].includes(hint.direction));
  assert.ok(world.parSteps > 100, 'par steps scaled to maze');
});


check('campaign table: 12 levels, honest footer counts', () => {
  assert.equal(LEVELS.length, 12);
  const cells = LEVELS.reduce((sum, l) => sum + l.w * l.h, 0);
  const gates = LEVELS.reduce((sum, l) => sum + l.gates, 0);
  const shades = LEVELS.reduce((sum, l) => sum + l.shades, 0);
  assert.ok(cells > 5000, `corridor cells ${cells}`);
  assert.equal(gates, 20);
  assert.equal(shades, 29);
  for (let i = 1; i < LEVELS.length; i++) {
    assert.ok(LEVELS[i].par > LEVELS[i - 1].par, 'par ramps up');
  }
});

check('compass spends a charge and holds the exit arrow', () => {
  const world = createWorld(2);
  assert.equal(useCompass(world), true);
  assert.equal(world.compasses, 1);
  assert.ok(world.compassTime > 0);
  world.compasses = 0;
  assert.equal(useCompass(world), false);
});

check('freeze holds shades still and blocks their touch', () => {
  const world = createWorld(3);
  assert.ok(world.shades.length >= 2);
  const shade = world.shades[0];
  shade.x = world.player.x + 0.3;
  shade.y = world.player.y;
  assert.equal(useFreeze(world), true);
  assert.equal(world.freezes, 1);
  const oilBefore = world.oil;
  const sx = shade.x;
  updateWorld(world, 0.5, { moveX: 0, moveY: 0, dash: false });
  assert.equal(shade.x, sx, 'frozen shade does not move');
  assert.ok(world.oil > oilBefore - 1, 'no shade touch while frozen');
  const calm = createWorld(0); // no shades on level 1
  assert.equal(useFreeze(calm), false);
  assert.equal(calm.freezes, 2, 'charge not spent with nothing to freeze');
});

check('ghost races the solution path at par pace from level 3', () => {
  assert.equal(ghostPosition(createWorld(0)), null);
  assert.equal(ghostPosition(createWorld(1)), null);
  const world = createWorld(2);
  const atStart = ghostPosition(world);
  assert.deepEqual(
    { x: Math.floor(atStart.x), y: Math.floor(atStart.y) },
    { x: world.maze.start.x, y: world.maze.start.y },
  );
  world.time = world.level.par / 2;
  const halfway = ghostPosition(world);
  assert.ok(
    Math.hypot(halfway.x - atStart.x, halfway.y - atStart.y) > 3,
    'ghost has advanced by half par',
  );
  assert.equal(halfway.finished, false);
  world.time = world.level.par;
  const done = ghostPosition(world);
  assert.equal(done.finished, true);
  assert.deepEqual(
    { x: Math.floor(done.x), y: Math.floor(done.y) },
    { x: world.maze.exit.x, y: world.maze.exit.y },
  );
});

console.log(`\n${checks} checks passed`);
