[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/somanybaby/best-arcade-game-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/somanybaby/best-arcade-game-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# LUMEN DRIFT

You pilot the last lantern in a walled neon arena. Geometric hunters pour in wave after wave — shoot them before they touch your light. The one rule takes ten seconds to learn; surviving wave ten takes nerve, because **risk pays**: kills at point-blank range earn +50%, near-miss grazes pay bonus points, and chained kills build a combo multiplier up to x8 that decays if you play safe for too long.

## The hunters

| Hunter | Points | Behaviour |
| --- | --- | --- |
| Chaser | 100 | Steers straight at your lantern. The first thing you meet. |
| Dasher | 150 | Stalks, flashes a dashed aim line, then lunges along it. Sidestep the line. |
| Splitter | 200 | Slow hexagon that bursts into three fast Shards when destroyed. |
| Shard | 50 | Small, quick, wobbles as it closes in. |
| Orbiter | 175 | Circles you, tightening its ring, then strikes inward. |

Waves escalate in count, speed and mix: wave 1 is all Chasers, Dashers join at wave 2, Splitters at wave 3, Orbiters at wave 4. Clearing a wave pays a bonus of 250 × wave number.

## Powerups

Dropped by destroyed hunters: **Rapid Fire** (R, 8 seconds of double-rate cannon), **Shield** (S, absorbs one fatal touch), **Nova Bomb** (B, clears every hunter on screen), **Extra Ship** (+, one more life, up to six).

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| Mouse | Aim |
| Hold mouse button / Space | Fire |
| P / Esc | Pause |
| M | Mute |
| R / Click | Instant restart |

Score sits at the top of the screen, the wave number at the top-right, your remaining ships in the bottom-left corner, and the combo meter under the score. Every death names its cause — the game-over screen shows your final score, wave reached, kills, best combo, grazes and point-blank kills.

## Run it

Pure static files, no build step, no network, no libraries. Serve the `game/` folder with any static server, or use the bundled one:

```
node serve.ts --port 8902
```

Then open http://localhost:8902/. For the make.fun hand-in, `node main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.

## Source layout

- `game/src/config.js` — every tuning number and the hunter/powerup tables
- `game/src/random.js` — seeded RNG; a seed fully determines a run
- `game/src/world.js` — the whole game as pure logic (no DOM), testable in Node
- `game/src/render.js` — Canvas 2D drawing and the HUD/screens
- `game/src/input.js` — keyboard and mouse → plain input objects
- `game/src/sound.js` — synthesized WebAudio effects, no audio files
- `game/src/shots.js` — scripted pilots that stage the four screenshots through the real rules
- `game/src/main.js` — browser loop wiring input → world → render at 120 Hz
