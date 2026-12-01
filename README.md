[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/TvvT0712-nb/best-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/TvvT0712-nb/best-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Lanternfall — an arcade game

You are the **last keeper of the lantern**. Dusk wisps drift in from the dark
to swallow its light: shoot them down with bolts of light, grab the golden
embers they drop, and chain kills to raise your score multiplier. A touch
costs a life — you have three. Hold the light as long as you can.

## How to play

- **WASD / arrows** — move
- **Mouse** — aim; **click / hold** — shoot light bolts
- **SPACE** — dash through danger (brief invulnerability, short cooldown)
- **P** — pause, **M** — mute, **R** — restart after the run ends

## The arcade loop

Wisps drift toward you from the edges; darters zigzag in from wave 2,
splitters burst into two minis from wave 3, armoured bulwarks lumber in from
wave 4. Every kill drops embers worth points — but embers fade, so collecting
them means risking the crowd. Eight straight kills raise the multiplier, up
to x5; taking a hit resets it. Clear a wave for a bonus and face a faster,
thicker next one.

## What is in this repo

- `game/` — the whole game as static files: `index.html` plus one module per
  job (`config.js` tuning, `random.js` seeded RNG, `engine.js` rules and
  scoring, `entities.js` enemies/bolts/embers, `waves.js` wave composition,
  `render.js` canvas art and HUD, `audio.js` synthesised sound, `input.js`,
  `shots.js` screenshot staging). No libraries, no network requests, no
  assets — every pixel and sound is drawn or synthesised by this code.
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `screenshots/` — three real renders of the game running in a browser.
- `tests/` — `node --test` suite for the rules (waves, scoring, combo,
  embers, lives, dash, splitting, firing, pause).

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node --test tests/engine.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built for the make.fun competition
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
("Make the best arcade game"). Original idea, art, sounds and names — no
commercial game was copied. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kwj3kjn3&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
