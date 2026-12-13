[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/eager-otter-56/best-maze-game-20261212-1200/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/eager-otter-56/best-maze-game-20261212-1200/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

# Lantern Atlas

A maze game about charting the dusk. You are a cartographer with a
lantern, surveying twelve seeded campaign mazes. Every corridor you walk is
inked into the parchment atlas on the right of the screen, so the map
fills in as you go. The way out is a coral beacon you can always see —
reaching it is the hard part: keys hide in dead ends and open their
colour-matched gates, lantern oil drains and the light shrinks, chalk
arrows mark your trail, and from level 3 shades patrol the corridors
and snuff 15% of your oil on touch.

Each run is timed and counted: TIME, STEPS and EXPLORED % sit in large
type on the atlas panel, next to the oil bar, your keys and chalk, and
a compass needle that points at the beacon as the crow flies (a locked
gate may still bar the straight way). Beat par time for three stars;
exploring more of the maze and saving oil both raise your score, so a
wrong turn costs more than pride.

## How to play

Open `game/index.html` in a desktop browser — no build step, no
network. Pick any of the 12 levels on the title screen.

- **WASD / arrow keys** — move (continuous, slides along walls)
- **Shift** — dash, at extra oil cost
- **Mouse click** on charted floor — walk there along your atlas
- **1–5** — chalk / flare / thread / compass / freeze (limited charges; C/F/T/N/X also work)
- **Right-click** — drop a chalk arrow
- **P / Esc** — pause · **R** — restart the level

Levels grow from 13×9 to 39×23 (6,290 corridor cells, 20 locked gates,
29 shades, 36 stars in all), gain a second locked gate, then shades
and the ghost. Oil flasks and chalk refills hide in dead ends alongside the
keys. An empty lantern never kills you — the light shrinks to a stub
and you slow down, which is punishment enough with shades about.

## Screenshots

![Level 3 mid-run: brass key in hand, gate ahead, a shade closing in](screenshots/1-cover.jpg)
![Level 1 early survey with chalk arrows](screenshots/2-start.jpg)
![Level 4 late run: low oil, two shades, dashing for the beacon](screenshots/3-late.jpg)
![Level 4 clear: three stars against par, atlas inked](screenshots/4-clear.jpg)

The screenshots are deterministic staged states of the real game code,
reachable at `game/index.html?shot=1` through `?shot=4` (see
`shots.json` and `game/src/shots.js`).

## Files

- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — layout, level table, palette, tuning
- `game/src/random.js` — seeded RNG and coordinate hashing
- `game/src/maze.js` — generation, braiding, BFS/A*, gate sealing
- `game/src/world.js` — run state, oil, pickups, shade AI, scoring
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio-synthesised sounds, no audio files
- `game/src/render.js` — maze, lantern light, beacon, characters
- `game/src/atlas.js` — parchment panel, inked map, HUD, compass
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
