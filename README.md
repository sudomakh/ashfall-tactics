# ASHFALL COMMAND

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sudomakh/ashfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/sudomakh/ashfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**See every enemy move coming, then turn the terrain against them.**

A complete turn-based tactics campaign in the browser: **8 sequential missions**,
**4 hero classes** with signature abilities, **7 enemy types** including a boss,
**8-upgrade draft pool**, on 10x8 grids with cover, high ground, smoke forest
and lava. Pure canvas/JS — no libraries, no assets, no network; plays offline.
One flat field-manual art direction throughout: ink, bone paper and ember,
teal squad uniforms against rust cult uniforms, silhouettes carry the class.

![Cover — mid-battle with move/attack ranges and enemy intent](screenshots/1-cover.jpg)

## The campaign

1. **Ember Landing** — learn cover and height against a shore patrol.
2. **Smoke over Kestrel Yard** — a rooftop sniper and stingers in the smoke.
3. **The Lava Causeway** — lava vents and an armored Brute on the bridge.
4. **Beacon of the Hollow** — hold the central beacon, or rout its guard.
5. **The Sunken Causeway** — teal flood bridge; lancers strike from 2 tiles.
6. **Gardens of the Hex** — violet hex gardens, second beacon, hexer guard.
7. **The Twin Gates** — two armored Brutes, lancer flankers, lava moat.
8. **The Warden of Ashfall** — boss fight: 3x3 slam, enrage below half HP.

Between missions you pick **1 of 3 upgrades** (8 in the pool: squad HP, damage,
movement, armor, field hospital, faster cooldowns, +1 weapon range, +1 AP)
that permanently apply.

## Your squad (2 AP each: move / attack / ability, any order)

- **Kael, Vanguard** — armored melee; *Shield Bash* deals damage and stuns.
- **Sable, Ranger** — range-6 rifle; *Piercing Shot* ignores cover and armor.
- **Ignis, Pyro** — flame lance; *Ember Grenade* blasts a 3x3 and burns.
- **Wren, Medic** — fast feet; *Field Heal* restores 12 HP.

## Enemies (intent telegraphed with icons + red target lines)

Grunt (rifleman who seeks cover), Stinger (fast melee hunter), Sniper
(range 7), Brute (36 HP, armor 3), Lancer (fast, strikes from 2 tiles),
Hexer (fragile range-5 curse-slinger), and **THE WARDEN** (72 HP boss, 3x3
slam, enrages at half health). Enemy AI moves to cover/high ground, keeps
sniper distance, avoids lava, finishes wounded heroes and prioritises the medic.

## Tactics systems, all real

- Blue movement range (Dijkstra with terrain costs) + dotted path preview;
  red attack-range wash; valid-target crosshairs.
- Shot preview before confirming: hit %, damage range, cover/height/range
  modifiers, lethal flag. Misses explain themselves ("MISS — full cover!").
- Terrain: crates half cover −20%, ruined walls full cover −40%, smoke
  forest −25% and slow, high ground +10% hit / +2 damage, lava vents burn
  for 3, solid ruins block movement and line of sight. Melee ignores cover.
- Turn-order bar with HP arcs, objective panel, campaign progress pips,
  enemy-intent list, terrain legend, hover intel.
- Damage numbers, particles, tracers, screen shake, hit flash, floating
  status text; WebAudio synth SFX (M to mute), no audio files.
- Controls: click select/move/attack, Tab cycles heroes, 1-4 abilities,
  A attack, V move, Space end turn, Esc cancel.
- Title screen, how-to-play, mission briefings, upgrade draft, per-mission
  victory, defeat with retry, campaign victory with stats.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Screenshot scenes (deterministic): `?shot=cover`, `?shot=ability`,
`?shot=upgrade`, `?shot=boss`.

## Layout

- `game/index.html` + `game/src/*.js` — the game (config, maps, units,
  pathfinding, combat, enemy-ai, render-board, render-units, ui, audio, main).
- `game/fonts/` — Barlow + Barlow Condensed (SIL OFL 1.1, license files
  included), embedded as small local woff2 subsets; no network requests.
- `main.ts` — make.fun entry: copies `game/` + `screenshots/` to the output
  dir and writes `dossier.json` via the vendored library in `vendor/`.
- `serve.ts` — dependency-free static server for local play.
- `screenshots/` — 1-cover, 2-ability, 3-upgrade, 4-boss (1280x720).

MIT licensed. Built for the make.fun "best turn-based tactics game" bounty.
