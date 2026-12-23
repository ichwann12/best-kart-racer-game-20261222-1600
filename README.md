# Pasar Malam Becak Kart — Nusantara Night GP

[![make.fun competition](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ichwann12/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ichwann12/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete pseudo-3D kart racer set in an Indonesian night market: drift a
lantern-lit becak-kart past sate stalls and a glowing bianglala (ferris wheel),
race 7 AI rivals over 3 laps, grab cabai turbo / kerupuk shield / banana peel /
gold coin pickups, hit boost pads, find the jalan tikus dirt shortcut, and
cross the finish first.

## Play

Serve `game/` with any static server and open `index.html` in a desktop browser:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Controls: W/↑ gas · A,D/←,→ steer · S/↓ brake · Shift drift (release for a
drift boost) · Space use item · P pause · M sound · R back on track.
Mouse: hold the left or right side of the track to steer.

## Structure

- `game/index.html` — page shell and menu
- `game/js/track.js` — circuit segments, curves, hills, scenery plan, minimap
- `game/js/karts.js` — the 8 racers and rival AI
- `game/js/items.js` — pickups and item use
- `game/js/render.js` — pseudo-3D renderer, stalls, karts, HUD
- `game/js/audio.js` — WebAudio engine and effects synth
- `game/js/main.js` — race loop, input, laps, checkpoints, collisions
- `main.ts` — hand-in program (copies `game/` + `screenshots/`, writes dossier)
- `vendor/makefun-game.ts` — kit library, unchanged

MIT licensed. Original art, names and sounds; no external assets or network.
