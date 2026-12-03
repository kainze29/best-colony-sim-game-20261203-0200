# Dusun Harapan — Colony Sim

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/kainze29/best-colony-sim-game-20261203-0200/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/kainze29/best-colony-sim-game-20261203-0200/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

A complete, original top-down colony sim for [make.fun's "Make the best colony sim game" bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
(best-colony-sim-game-20261203-0200). Build Dusun Harapan from a single hall
into a living village: named Indonesian colonists walk to work, carry harvests
home, build, and sleep at night, while you balance wood, stone, food, water
and gold against drought, pests, fire, and a wandering trader.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). Click a building card in the dock, then click a tile
to build. Click a colonist or a building for details. Space pauses, `+`/`-`
change speed (1x/2x/4x), `1`-`8` pick a building, `Esc` cancels, `M` mutes.

## The goal

Reach **12 colonists and 200 food before Day 30**. You lose if every
colonist leaves (starve them 3 days running) or every building is destroyed.
The forecast panel always shows what is coming: drought, pests, fire risk,
and the trader, days ahead, so a failure is one you could see coming.

## Needs that pull against each other

- **Food vs wood**: fields need cleared land; clearing forest costs the wood
  the lumber hut would have cut.
- **Water in the dry season**: fields far from a well or river wither; wells
  protect fields and wooden buildings from fire.
- **Houses vs growth**: newcomers only arrive when a bed is free and food
  is above 30, so growth costs houses and a food surplus.
- **Storage**: each good caps at the warehouse limit; production stops when
  its store is full, so a full barn means idle farmers.

## Production chains

Wood → houses and fields. Wood + stone → mine, workshop, market. The market
turns 4 wood + 2 stone into 6 gold a day; gold is your crisis reserve. The
workshop makes every worker 25% faster. Fields next to fertile soil, a well,
or the river yield more; lumber huts next to forest and mines next to rock
do the same.

## Layout

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes the
  dossier with `vendor/makefun-game.ts`).
- `game/index.html` — the page and HUD; `game/src/` holds one job per file:
  `config.js` (tuning, costs, names), `random.js` (seeded RNG),
  `world.js` (terrain, placement), `buildings.js` (definitions, chains),
  `colonists.js` (AI, jobs, pathing), `economy.js` (resources, seasons,
  events, trader), `render.js` (canvas drawing), `input.js` (mouse +
  keyboard), `audio.js` (synthesised WebAudio sounds), `shots.js`
  (deterministic `?shot=` staging), `main.js` (game loop, HUD, objectives).
- Screenshots are real browser renders of the game's own code via `?shot=`
  (see `shots.json`); `?selftest=1` runs a 30-day autopilot playtest.
