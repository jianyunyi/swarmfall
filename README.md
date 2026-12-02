# SWARMFALL — hold the ember line

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![make.fun · rank](https://make.fun/badge/best-arcade-game-20261201-2000/jianyunyi/swarmfall/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![make.fun · reward](https://make.fun/badge/best-arcade-game-20261201-2000/jianyunyi/swarmfall/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

SWARMFALL is an original arcade defense game about keeping one small lantern lit.
Guide the Warden along its rail and turn a falling swarm into embers before
anything reaches the line. Drifters, diving moths, splitters, and armored
Bulwarks make each wave a new test of aim and nerve.

## Play

Play in a desktop browser. Press Enter or click to begin your watch.

- Move with the left/right arrows or the mouse.
- Fire with Space or a held click.
- Press P to pause or resume, M to mute, and R to restart. Pointer movement
  steers while the pointer is over the canvas; a captured click-drag can steer
  outside it.

Nothing may cross the lethal ember line. Each breach costs a lantern; lose all
three and the watch ends. Kills in the danger zone pay double and build a chain:
every three danger-zone kills within four seconds raise the score multiplier by
one, up to ×8. The four-second window refreshes with each danger-zone kill and
resets the chain when it expires or a moth breaches the line. The active
multiplier applies to all kills.
Waiting for a danger-zone shot can grow your score quickly, but gives the swarm
less room to stop before the lethal line.
Three consecutive danger-zone kills overheat the cannon for 1.5 seconds, during
which it cannot fire. A normal-zone kill or a breach resets the danger-zone kill
streak. The chain's four-second multiplier timer continues during overheat.
Catch falling sparks for eight seconds of triple shot. Every Bulwark drops a
white-gold overdrive spark; catching or shooting it grants five seconds of
rapid fire, doubling the fire rate. Triple shot and overdrive can run together
with independent timers.

After waves 2, 4, 6, and 8, choose one of three seeded upgrade cards with 1/2/3
or a click. Twin Lanterns adds up to two extra bolt streams, Quick Wick stacks
to 50% faster fire, Wide Beam bolts are wider and pierce one extra moth, and
Spare Lantern adds a life up to five. Ember Nova can be gained or refreshed
with a choice; press E to clear moths in the bottom fifth of the field, then
wait 20 seconds for it to recharge. Each cleared wave awards 100 points per
wave, with a 50% accuracy bonus at 80% or better. The clear summary shows
accuracy, max combo, bonus points, and resulting score. Waves continue endlessly.

## Run it

With a current Node.js that supports TypeScript directly, run:

```sh
node serve.ts
```

Open http://localhost:8080. Any static server serving `game/` also works.
The game uses plain HTML, CSS, and JavaScript ES modules, with no libraries,
build step, or runtime network requests; it works offline once served locally.

`main.ts` is the hand-in program: it copies the game and screenshots to the
output directory and uses `vendor/makefun-game.ts` to build `dossier.json`.
Run `node main.ts --verify` to rebuild the dossier and compare its exact bytes.
Set `MAKEFUN_OUTPUT_DIR` to choose an output directory (the default is `/output`).

## Tests

Run `node --test tests/` to exercise the danger-zone chain, splitter offspring,
breach reset, and Bulwark overdrive drop using Node's built-in test runner.

## Layout

- `game/` — the complete static browser game.
- `game/index.html` — canvas, page frame, and module entry point.
- `game/style.css` — responsive layout, ember border, and page typography.
- `game/src/main.js` — screens, fixed-step loop, audio, and simulated screenshot states.
- `game/src/world.js` — movement, combat, scoring, breaches, and game state.
- `game/src/config.js` — shared combat, enemy, and wave tuning values.
- `game/src/waves.js` — seeded wave composition and spawn schedules.
- `game/src/render.js` — canvas artwork, effects, HUD, and screen overlays.
- `game/src/input.js` — keyboard and pointer controls.
- `game/src/audio.js` — synthesized sound effects and ember ambience.
- `game/src/rng.js` — deterministic random numbers and seed hashing.
- `tests/` — dependency-free simulation mechanism tests.
- `serve.ts` — local static server for the game on port 8080.
- `shots.json` — reproducible screenshot queries and output names.
- `screenshots/` — the rendered images included in the hand-in dossier.
