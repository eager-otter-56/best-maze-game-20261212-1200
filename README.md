[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/eager-otter-56/best-maze-game-20261212-1200/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/eager-otter-56/best-maze-game-20261212-1200/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

# TRACEROUTE

A maze game on a blackout circuit board. You are a chip routing a
signal across five seeded boards of copper traces. Every corridor you
walk is drawn into the silkscreen schematic on the right of the
screen — dark mapped cells, copper wall lines, hatched unknown — so
the map fills in as you go. The way out is a red EXIT LED on a gold
pad, turning green when its relays open. Fuses hide in dead ends and
open their colour-matched relay gates, charge drains and your cyan
glow shrinks, silkscreen marks note your trail, and from board 3
magenta static patrols the traces and drains 15% of your charge on
touch.

The probe is the board's bargain: **SPACE** (or the PROBE button)
spends 12% charge on a pulse that maps the schematic through walls
out to 4.5 cells. Information or endurance — every wrong turn costs
one of them.

Each run is timed and counted: TIME, STEPS and MAPPED % sit in large
type on the schematic panel, next to the charge bar and your fuses.
Beat par time for three stars; mapping more of the board and saving
charge both raise your score.

## How to play

Open `game/index.html` in a desktop browser — no build step, no
network. Pick a board on the title screen (or press 1–5).

- **WASD / arrow keys** — move (continuous, slides along traces)
- **Shift** — dash, at extra charge cost
- **Mouse hover** on mapped board — dashed A* route preview
- **Mouse click** on mapped board — route there along the schematic
- **SPACE / PROBE button** — probe pulse, -12% charge, maps through walls
- **C / right-click** — drop a silkscreen mark (limited supply)
- **P / Esc** — pause · **R** — restart the board

Boards grow from 13×9 to 29×17, gain a second relay gate, then
static. Battery cells (+25% charge) and mark refills hide in dead
ends alongside the fuses. An empty charge never kills you — the glow
shrinks to a stub and you slow down, which is punishment enough with
static about.

## Screenshots

![Board 3 mid-run: fuse in hand, dashed route to the locked relay, static closing in](screenshots/1-cover.jpg)
![Board 1 probe pulse mapping the schematic through walls](screenshots/2-start.jpg)
![Board 4 late run: charge low, two statics, dashing for the exit LED](screenshots/3-late.jpg)
![Board 4 clear: three stars against par, schematic mapped](screenshots/4-clear.jpg)

The screenshots are deterministic staged states of the real game code,
reachable at `game/index.html?shot=1` through `?shot=4` (see
`shots.json` and `game/src/shots.js`). Charge reads 64 → 47 → 31 →
24 across the four: it only ever drains.

## Files

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — layout, board table, palette, tuning
- `game/src/random.js` — seeded RNG and coordinate hashing
- `game/src/maze.js` — generation, braiding, BFS/A*, relay sealing
- `game/src/world.js` — run state, charge, pickups, static AI, scoring
- `game/src/probe.js` — the probe pulse: cost, radius, schematic ink
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio-synthesised sounds, no audio files
- `game/src/render.js` — board, traces, exit LED, chip, static
- `game/src/atlas.js` — silkscreen schematic panel, line-art map, HUD
- `game/src/screens.js` — title, pause and clear screens
- `game/src/shots.js` — staged screenshot states
- `game/src/main.js` — state machine and animation loop
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `tests/logic.test.mjs` — node-runnable logic tests
  (`node tests/logic.test.mjs`)
- `screenshots/` — the four screenshots above

## Licence

MIT — see `LICENSE`.
