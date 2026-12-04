# HELIOWAKE

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/namduong-dev1809/heliowake/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/namduong-dev1809/heliowake/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A solar-sail space exploration game for the make.fun best space exploration game bounty.

Sail a brass schooner out from Haven Spire on the golden solar wind. Every planet casts an
indigo eclipse cone away from the western star: inside it the wind stops, flares do no harm and
umbra-only spores glow; outside it your sails charge and outward legs cost half the fuel.
Flares are telegraphed two cycles ahead. Survey worlds in sunlight, rove their surfaces for
parts, slingshot through ringed giants, light relay beacons to bank your data, refit the ship,
and finish the 36-cycle epoch with a voyage chronicle that prices every avoidable loss.

- Play: `node serve.ts`, then open http://localhost:8080 (desktop Chrome, keyboard and mouse).
- Controls: click a world to plot a route, click again or J to jump; S survey/spores, R rove,
  B beacon, K skim fuel, U sun/umbra, W wait, Tab codex, L chronicle, N new voyage.
- Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
- Tools (dev only): `node tools/simcheck.mjs` (exploit sim), `tools/playtest.mjs`, `tools/shoot.mjs`.

Code, art and sound are original and generated in code. MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
