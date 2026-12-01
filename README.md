# Emberfall Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/5337631/survival-game-01/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/5337631/survival-game-01/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A lone forager survives in a pine-forest valley. Gather wood, stone, berries
and fibre by daylight; craft a campfire, a torch, a lean-to shelter and log
walls; cook your berries. When night falls the wolves come out of the dark —
only firelight is safe ground. How many days can you last?

An original 2D top-down survival game: procedural canvas art, synthesized
WebAudio sound, no libraries, no network requests, no downloaded assets.

## How to play

- **WASD / arrow keys** — walk the valley
- **Mouse click** — chop trees, mine rocks, fight wolves with your axe
- **E** — gather berries and fibre by hand
- **C** — crafting menu (campfire, torch, shelter, wall, cooked berries)
- **1–4** — hotbar: axe, torch, eat berries, place campfire
- **P / Esc** — pause · **M** — mute · **R** — restart after game over

Survive the night: wolves will not enter a campfire's glow, and a lit torch
pushes them back. Hunger drains all the time — eat berries, or roast them at
a campfire for a real meal. Rest near a fire or inside your shelter to mend.

## How to run it

Serve `game/` with any static server and open `index.html`:

```sh
node serve.ts
# then open http://localhost:8080
```

Or: `python3 -m http.server --directory game 8080`.

## Files

- `game/index.html` — the page; `game/src/` — one module per job
  (`config`, `random`, `input`, `world`, `entities`, `gather`, `craft`,
  `audio`, `hud`, `render`, `shots`, `main`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun
  library (`vendor/makefun-game.ts`)
- `screenshots/` — four staged renders of the game's own code
  (`?shot=title|gather|build|night`)

---

<sub>Entered on [make.fun](https://make.fun/?ref=jp8xc64w&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
