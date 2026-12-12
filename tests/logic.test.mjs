// Logic tests for TRACEROUTE, runnable with plain node:
//   node tests/logic.test.mjs
// Pins the promises the game makes: every seeded board is solvable,
// each locked relay truly blocks the shortest path until its fuse is
// fetched from a reachable dead end, the probe maps through walls at
// exactly its charge cost, and the score/star maths is sane.

import assert from 'node:assert/strict';
import { LEVELS, TUNING } from '../game/src/config.js';
import {
  bfsDistances, cellIndex, deadEnds, edgeKey, generateMaze,
  neighbours, shortestPath,
} from '../game/src/maze.js';
import {
  createWorld, exploredPercent, previewRoute, scoreBreakdown, starsFor,
} from '../game/src/world.js';
import { fireProbe, probeReady, probeRingRadius, updateProbe } from '../game/src/probe.js';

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

check('score breakdown adds up and rewards mapping and saved charge', () => {
  const world = createWorld(3);
  world.time = 238;
  world.steps = 341;
  world.oil = 24;
  const totalCells = world.maze.w * world.maze.h;
  world.explored = new Set(Array.from({ length: Math.round(totalCells * 0.92) }, (_, i) => i));
  assert.equal(exploredPercent(world), 92);
  const score = scoreBreakdown(world);
  assert.equal(
    score.total,
    Math.max(100, score.base + score.exploreBonus + score.chargeBonus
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

check('probe maps through walls and costs exactly 12% charge', () => {
  const world = createWorld(2);
  // Park the chip mid-board with a bare schematic, then pulse.
  world.player.x = Math.floor(world.maze.w / 2) + 0.5;
  world.player.y = Math.floor(world.maze.h / 2) + 0.5;
  world.explored = new Set();
  world.oil = 59;
  assert.ok(probeReady(world), 'probe ready at 59% charge');
  assert.equal(fireProbe(world), true, 'probe fires');
  assert.equal(world.oil, 59 - TUNING.probeCost, 'charge spent is the probe cost');
  assert.ok(world.probe, 'ring is in flight');
  // Every cell within the radius is mapped, walls notwithstanding,
  // and nothing beyond it is.
  const r = TUNING.probeRadius;
  for (let y = 0; y < world.maze.h; y++) {
    for (let x = 0; x < world.maze.w; x++) {
      const d = Math.hypot(x + 0.5 - world.player.x, y + 0.5 - world.player.y);
      assert.equal(
        world.explored.has(cellIndex(world.maze, x, y)), d <= r,
        `cell ${x},${y} mapped iff inside probe radius`,
      );
    }
  }
  assert.ok(exploredPercent(world) > 15, 'probe inks a real patch');
  // Cooldown blocks an immediate second pulse; ring grows then ends.
  assert.equal(fireProbe(world), false, 'cooldown blocks spam');
  assert.equal(world.oil, 47, 'blocked probe spends nothing');
  updateProbe(world, 0.25);
  assert.ok(probeRingRadius(world) > 2, 'ring expands');
  updateProbe(world, 1.0);
  assert.equal(world.probe, null, 'ring finishes');
  assert.ok(probeReady(world), 'probe ready again after cooldown');
  // Too little charge: no fire, no spend.
  world.oil = TUNING.probeCost - 1;
  assert.equal(probeReady(world), false);
  assert.equal(fireProbe(world), false);
  assert.equal(world.oil, TUNING.probeCost - 1);
});

check('route preview only routes through mapped cells', () => {
  const world = createWorld(0);
  const start = world.maze.start;
  // Unmapped far corner: no preview.
  assert.equal(previewRoute(world, world.maze.exit.x, world.maze.exit.y), false);
  assert.equal(world.routePreview, null);
  // Map the whole board: preview reaches the exit.
  for (let i = 0; i < world.maze.w * world.maze.h; i++) world.explored.add(i);
  assert.equal(previewRoute(world, world.maze.exit.x, world.maze.exit.y), true);
  assert.ok(world.routePreview.length > 5, 'preview path has length');
  assert.deepEqual(world.routePreview[0], { x: start.x, y: start.y });
  const end = world.routePreview[world.routePreview.length - 1];
  assert.deepEqual(end, { x: world.maze.exit.x, y: world.maze.exit.y });
});

console.log(`\n${checks} checks passed`);
