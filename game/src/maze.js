// Maze generation and pathfinding.
//
// Cells carry a wall bitmask (N=1, E=2, S=4, W=8). A recursive
// backtracker carves a perfect maze, then braiding knocks out extra
// walls at dead ends so routes loop. Locked gates are then sealed onto
// the shortest start-to-exit path: every other opening across the cut
// is walled up, so the gate genuinely blocks the way and its key —
// hidden in a dead end on the reachable side — genuinely matters.

import { makeRng, shuffle } from './random.js';

export const DIR = [
  { dx: 0, dy: -1, bit: 1, opposite: 4, name: 'N' },
  { dx: 1, dy: 0, bit: 2, opposite: 8, name: 'E' },
  { dx: 0, dy: 1, bit: 4, opposite: 1, name: 'S' },
  { dx: -1, dy: 0, bit: 8, opposite: 2, name: 'W' },
];

export const cellIndex = (maze, x, y) => y * maze.w + x;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.w && y < maze.h;

// Open neighbours of a cell. `blockedEdges` is an optional Set of edge
// keys ("x,y,dirIndex" with dirIndex 1=E or 2=S) treated as walls, used
// to model closed gates during placement and pathfinding.
export function neighbours(maze, x, y, blockedEdges = null) {
  const out = [];
  const walls = maze.cells[cellIndex(maze, x, y)];
  for (let d = 0; d < 4; d++) {
    if (walls & DIR[d].bit) continue;
    const nx = x + DIR[d].dx;
    const ny = y + DIR[d].dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, d))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Canonical key for the edge leaving (x,y) in direction d. East and
// south edges are stored from their west/north cell so both sides of a
// passage agree on one key.
export function edgeKey(x, y, d) {
  if (d === 1) return `${x},${y},E`;
  if (d === 3) return `${x - 1},${y},E`;
  if (d === 2) return `${x},${y},S`;
  return `${x},${y - 1},S`;
}

function carve(maze, x, y, d) {
  const nx = x + DIR[d].dx;
  const ny = y + DIR[d].dy;
  maze.cells[cellIndex(maze, x, y)] &= ~DIR[d].bit;
  maze.cells[cellIndex(maze, nx, ny)] &= ~DIR[d].opposite;
}

// Breadth-first distances from (sx,sy); -1 where unreachable.
export function bfsDistances(maze, sx, sy, blockedEdges = null) {
  const dist = new Int32Array(maze.w * maze.h).fill(-1);
  const queue = [[sx, sy]];
  dist[cellIndex(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of neighbours(maze, x, y, blockedEdges)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) {
        dist[i] = dist[cellIndex(maze, x, y)] + 1;
        queue.push([n.x, n.y]);
      }
    }
  }
  return dist;
}

// Shortest cell path from start to goal (inclusive), or null.
export function shortestPath(maze, sx, sy, gx, gy, blockedEdges = null) {
  const prev = new Int32Array(maze.w * maze.h).fill(-2);
  const queue = [[sx, sy]];
  prev[cellIndex(maze, sx, sy)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    if (x === gx && y === gy) break;
    for (const n of neighbours(maze, x, y, blockedEdges)) {
      const i = cellIndex(maze, n.x, n.y);
      if (prev[i] === -2) {
        prev[i] = cellIndex(maze, x, y);
        queue.push([n.x, n.y]);
      }
    }
  }
  const goal = cellIndex(maze, gx, gy);
  if (prev[goal] === -2) return null;
  const path = [];
  for (let i = goal; i !== -1; i = prev[i]) {
    path.push({ x: i % maze.w, y: Math.floor(i / maze.w) });
  }
  return path.reverse();
}

// A* over cells, optionally restricted to an allowed set (the explored
// atlas) so click-to-walk never routes through uncharted passages.
export function astar(maze, sx, sy, gx, gy, blockedEdges = null, allowed = null) {
  if (allowed && !allowed.has(cellIndex(maze, gx, gy))) return null;
  const open = [{ x: sx, y: sy, g: 0, f: 0 }];
  const cameFrom = new Map();
  const gScore = new Map([[cellIndex(maze, sx, sy), 0]]);
  const heuristic = (x, y) => Math.abs(x - gx) + Math.abs(y - gy);
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
    const cur = open.splice(best, 1)[0];
    if (cur.x === gx && cur.y === gy) {
      const path = [{ x: gx, y: gy }];
      let key = cellIndex(maze, gx, gy);
      while (cameFrom.has(key)) {
        key = cameFrom.get(key);
        path.push({ x: key % maze.w, y: Math.floor(key / maze.w) });
      }
      return path.reverse();
    }
    for (const n of neighbours(maze, cur.x, cur.y, blockedEdges)) {
      const ni = cellIndex(maze, n.x, n.y);
      if (allowed && !allowed.has(ni)) continue;
      const g = cur.g + 1;
      if (g < (gScore.get(ni) ?? Infinity)) {
        gScore.set(ni, g);
        cameFrom.set(ni, cellIndex(maze, cur.x, cur.y));
        open.push({ x: n.x, y: n.y, g, f: g + heuristic(n.x, n.y) });
      }
    }
  }
  return null;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      if (neighbours(maze, x, y).length === 1) out.push({ x, y });
    }
  }
  return out;
}

// Choose a gate edge on the shortest path of the still-perfect maze,
// where every passage is a bridge, so the gate genuinely blocks. The
// region reachable without crossing it is recorded; braiding later
// must never carve across that cut, or a loop would bypass the lock.
function chooseGate(maze, fraction, earlierGates, colourIndex) {
  const blocked = new Set(earlierGates.map((g) => g.edge));
  // Earlier gates count as passable here — the route runs through them.
  const path = shortestPath(maze, maze.start.x, maze.start.y, maze.exit.x, maze.exit.y);
  if (!path || path.length < 6) return null;
  // First path index that is past every earlier gate.
  let firstFree = 1;
  for (let i = 1; i < path.length; i++) {
    const d = DIR.findIndex(
      (dir) => path[i - 1].x + dir.dx === path[i].x && path[i - 1].y + dir.dy === path[i].y,
    );
    if (blocked.has(edgeKey(path[i - 1].x, path[i - 1].y, d))) firstFree = i;
  }
  const span = path.length - 1 - firstFree;
  const at = Math.min(path.length - 2, firstFree + Math.max(1, Math.round(span * fraction)));
  const a = path[at];
  const b = path[at + 1];
  const dir = DIR.findIndex((d) => a.x + d.dx === b.x && a.y + d.dy === b.y);
  const gate = {
    x: a.x, y: a.y, dir, edge: edgeKey(a.x, a.y, dir),
    colourIndex, open: false, keyX: -1, keyY: -1,
  };
  gate.region = bfsDistances(maze, maze.start.x, maze.start.y, new Set([gate.edge]));
  return gate;
}

// Hide a gate's key in a dead end on the reachable side, far from the
// start so fetching it is a real detour. Runs after braiding, when the
// dead ends are final.
function hideKey(maze, rng, gate, laterGates) {
  // Earlier gates may already be open; this gate and later ones shut.
  const closed = new Set([...laterGates.map((g) => g.edge), gate.edge]);
  const reach = bfsDistances(maze, maze.start.x, maze.start.y, closed);
  const reachable = deadEnds(maze)
    .filter((c) => reach[cellIndex(maze, c.x, c.y)] > 0)
    .filter((c) => !(c.x === maze.start.x && c.y === maze.start.y))
    .sort((p, q) => reach[cellIndex(maze, q.x, q.y)] - reach[cellIndex(maze, p.x, p.y)]);
  const candidates = reachable.filter((c) => reach[cellIndex(maze, c.x, c.y)] > 4);
  if (!candidates.length) candidates.push(...reachable);
  const pickFrom = candidates.slice(0, 4);
  const key = pickFrom.length
    ? pickFrom[Math.floor(rng() * pickFrom.length)]
    : { x: gate.x, y: gate.y };
  gate.keyX = key.x;
  gate.keyY = key.y;
}

// Build one level's maze: backtracker + braid + sealed gates with keys.
export function generateMaze(level) {
  const rng = makeRng(level.seed);
  const maze = {
    w: level.w,
    h: level.h,
    cells: new Uint8Array(level.w * level.h).fill(15),
    start: { x: 0, y: level.h - 1 },
    exit: { x: level.w - 1, y: 0 },
    gates: [],
  };

  // Recursive backtracker (iterative).
  const visited = new Uint8Array(level.w * level.h);
  const stack = [{ x: maze.start.x, y: maze.start.y }];
  visited[cellIndex(maze, maze.start.x, maze.start.y)] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (let d = 0; d < 4; d++) {
      const nx = cur.x + DIR[d].dx;
      const ny = cur.y + DIR[d].dy;
      if (inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)]) options.push(d);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    carve(maze, cur.x, cur.y, d);
    const next = { x: cur.x + DIR[d].dx, y: cur.y + DIR[d].dy };
    visited[cellIndex(maze, next.x, next.y)] = 1;
    stack.push(next);
  }

  // Gates first, while the maze is still perfect and every passage is
  // a bridge the lock can truly seal.
  const fractions = level.gates === 2 ? [0.32, 0.68] : [0.55];
  for (let i = 0; i < level.gates; i++) {
    const gate = chooseGate(maze, fractions[i], maze.gates, i);
    if (gate) maze.gates.push(gate);
  }
  // An edge crosses a gate's cut when exactly one side is in the
  // gate's reachable region. Braiding must never open such an edge.
  const crossesCut = (x, y, nx, ny) => maze.gates.some((gate) => {
    const inside = gate.region[cellIndex(maze, x, y)] >= 0;
    const nInside = gate.region[cellIndex(maze, nx, ny)] >= 0;
    return inside !== nInside;
  });

  // Reserve a couple of dead ends per gate region as key hiding spots;
  // braiding must leave them dead, or the key would have nowhere to go.
  const reserved = new Set();
  for (const gate of maze.gates) {
    const spots = deadEnds(maze)
      .filter((c) => gate.region[cellIndex(maze, c.x, c.y)] > 3)
      .sort((p, q) => gate.region[cellIndex(maze, q.x, q.y)]
        - gate.region[cellIndex(maze, p.x, p.y)]);
    for (const spot of spots.slice(0, 2)) reserved.add(cellIndex(maze, spot.x, spot.y));
  }

  // Braid: open extra walls at most dead ends so the maze loops and a
  // wrong turn costs oil and time instead of being a pure dead stop.
  for (const end of shuffle(rng, deadEnds(maze))) {
    if (reserved.has(cellIndex(maze, end.x, end.y))) continue;
    if (rng() > 0.72) continue;
    if (neighbours(maze, end.x, end.y).length !== 1) continue;
    const closed = [];
    for (let d = 0; d < 4; d++) {
      const nx = end.x + DIR[d].dx;
      const ny = end.y + DIR[d].dy;
      if (!inBounds(maze, nx, ny)) continue;
      if (!(maze.cells[cellIndex(maze, end.x, end.y)] & DIR[d].bit)) continue;
      if (crossesCut(end.x, end.y, nx, ny)) continue;
      if (reserved.has(cellIndex(maze, nx, ny))) continue;
      closed.push(d);
    }
    if (closed.length) carve(maze, end.x, end.y, closed[Math.floor(rng() * closed.length)]);
  }

  maze.gates.forEach((gate, i) => {
    hideKey(maze, rng, gate, maze.gates.slice(i + 1));
    delete gate.region;
  });
  return maze;
}

// Wall segments in cell coordinates, for circle collision. Each segment
// is stored once (north and west edges of every cell, plus the far
// border), tagged with its cell so collision only checks nearby ones.
export function wallSegments(maze) {
  const segments = [];
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const walls = maze.cells[cellIndex(maze, x, y)];
      if (walls & 1) segments.push({ x1: x, y1: y, x2: x + 1, y2: y, cx: x, cy: y });
      if (walls & 8) segments.push({ x1: x, y1: y, x2: x, y2: y + 1, cx: x, cy: y });
      if (y === maze.h - 1 && (walls & 4)) {
        segments.push({ x1: x, y1: y + 1, x2: x + 1, y2: y + 1, cx: x, cy: y });
      }
      if (x === maze.w - 1 && (walls & 2)) {
        segments.push({ x1: x + 1, y1: y, x2: x + 1, y2: y + 1, cx: x, cy: y });
      }
    }
  }
  return segments;
}
