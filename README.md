# best-soccer-game-20261207-entry

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bangfadli121-arch/best-soccer-game-20261207-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bangfadli121-arch/best-soccer-game-20261207-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

RIMBA CUP — a complete, original 2D soccer game that runs offline in a desktop browser from static files. Merapi FC (red) vs Samudra FC (blue), 5-a-side, 2-minute match: kickoff, dribbling, passing, shooting, goalkeeper saves, goal celebrations with a cheering crowd and confetti, and a full-time screen with the winner and match stats (shots, possession, goal times). Built for the make.fun "best-soccer-game-20261207-1600" competition.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser.

## The game

- The human controls the red outfielder nearest the ball (gold ring, with a stamina bar). Teammates make support runs; opponents press the carrier and shoot when they get close; both goalkeepers track the ball.
- Sprinting (Shift) drains stamina; stamina recovers when you ease off.
- The match clock counts down from 02:00 to 00:00, then the full-time screen appears. Press R to play again.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player |
| Shift | Sprint (uses stamina) |
| Space | Shoot at the opponent goal |
| X | Pass to the best-placed teammate |
| Mouse click | Shoot toward the cursor (click near a teammate to pass) |
| Enter / click | Kick off from the menu |
| R | Restart after full-time |
| M | Mute / unmute |

No network request is made: every script is a file under `game/`, and all sounds are synthesised with the Web Audio API.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html` — the page: a 1280x720 canvas, no external resources.
- `game/src/config.js` — pitch, teams, formations and match constants.
- `game/src/ball.js` — ball physics, friction, bounces and goal detection.
- `game/src/players.js` — players, dribbling, passing, shooting and the AI.
- `game/src/match.js` — match phases, the clock, goals and stats.
- `game/src/render.js` — pitch, players, ball, crowd, scoreboard, screens.
- `game/src/audio.js` — synthesised kicks, whistles and crowd cheers.
- `game/src/main.js` — boot, game loop, keyboard + mouse input.
- `screenshots/` — real renders of the game's own code, taken headless.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8y9pksda&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
