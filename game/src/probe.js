// The probe pulse: spend 12% charge to fire an expanding signal ring
// that maps the schematic through walls out to 4.5 cells. It trades
// the run's scarcest resource for information — a wrong turn found by
// probe is cheaper than one walked, but the charge is gone either way.

import { TUNING } from './config.js';
import { cellIndex } from './maze.js';

export function probeReady(world) {
  return !world.cleared
    && world.probeCooldown <= 0
    && world.oil >= TUNING.probeCost;
}

// Fire a probe. Returns true when the pulse went out (charge spent,
// schematic inked, ring animating); false when it cannot fire, with
// the reason toasted so the player learns the cost rule.
export function fireProbe(world) {
  if (world.cleared) return false;
  if (world.probeCooldown > 0) return false;
  if (world.oil < TUNING.probeCost) {
    world.message = `Probe needs ${TUNING.probeCost}% charge!`;
    world.messageTime = 2.2;
    return false;
  }
  world.oil = Math.max(0, world.oil - TUNING.probeCost);
  world.probeCooldown = TUNING.probeCooldown;
  world.probe = {
    x: world.player.x,
    y: world.player.y,
    age: 0,
  };
  // Ink every cell inside the radius, walls or no walls: the pulse
  // hears the traces through the substrate.
  const { maze } = world;
  const r = TUNING.probeRadius;
  const x0 = Math.max(0, Math.floor(world.player.x - r));
  const x1 = Math.min(maze.w - 1, Math.floor(world.player.x + r));
  const y0 = Math.max(0, Math.floor(world.player.y - r));
  const y1 = Math.min(maze.h - 1, Math.floor(world.player.y + r));
  let fresh = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - world.player.x;
      const dy = y + 0.5 - world.player.y;
      if (dx * dx + dy * dy > r * r) continue;
      const index = cellIndex(maze, x, y);
      if (!world.explored.has(index)) fresh++;
      world.explored.add(index);
    }
  }
  world.message = `Probe -${TUNING.probeCost}% — ${fresh} new cells mapped`;
  world.messageTime = 2.6;
  return true;
}

// Advance the ring animation and the cooldown. The ring lives a
// little past full expansion so the fresh schematic patch lands
// while the pulse is still visible.
export function updateProbe(world, dt) {
  if (world.probeCooldown > 0) world.probeCooldown -= dt;
  if (world.probe) {
    world.probe.age += dt;
    if (world.probe.age > TUNING.probeSeconds + 0.35) world.probe = null;
  }
}

// Current ring radius in cells (0 when no pulse is in flight).
export function probeRingRadius(world) {
  if (!world.probe) return 0;
  const t = Math.min(1, world.probe.age / TUNING.probeSeconds);
  return TUNING.probeRadius * (1 - (1 - t) * (1 - t));
}
