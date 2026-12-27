# ASHEN VEIL — v0.8.0: World Expansion

A 2D top-down dark-fantasy action roguelike built with TypeScript, Vite and Canvas 2D.

This build extends the Phase 5.5 foundation with two playable expedition biomes while preserving real-time combat, four character archetypes, the Veil Sanctum meta loop, and the save/checkpoint systems.

## Phase 6 highlights

- Playable Iron Highlands and Drowned Hollows with biome-specific maps, terrain, enemy rosters, Elites, Bosses and loot.
- New biome selection in the title screen; Boss victories unlock the next biome in order.
- New themed terrain art, SVG water/bog/reed tiles, water movement penalties and encounter terrain hazards.
- New enemy attack profiles, biome-specific Shard/Gold/XP rewards, rarity curves, item pools and Tier 3 affixes.
- Biome-matched starter weapons and item-level floors make the new expeditions immediately playable.
- Existing XP/Gold, Merchant, Sanctum, Relic Vault, Secure/Prepare and item combat modifiers carry forward across all biomes.
- Legacy saves without biome unlock data migrate safely to the Verdant Verge.
- New maps are deterministic per biome and preserve a traversable route between spawn and encounter staging areas.
- The previous Phase 5.5 persistence hardening, progression loop, inventory/Vault previews, game-feel effects and view-module split are retained.

## Current progression systems

- **Veil Shards:** awarded once when each room is cleared; persist after defeat.
- **Permanent rites:** Rootbound Vitality, Tempered Force, Ancient Ward, Veilbound Cache and Wayfarer's Harness.
- **Relic Vault:** holds up to 36 secured items across expeditions.
- **Prepared Relics:** prepare up to three Vault items for the next run.
- **Secure:** protect limited backpack items after an encounter is over.
- **Gold:** temporary run currency, now spent at the Rest-room merchant.
- **XP:** current-run levels reset on defeat; permanent Sanctum upgrades remain.

All three current biomes are playable. Iron Highlands unlocks after the Verdant Verge boss; Drowned Hollows unlocks after the Iron Highlands boss.

See [`docs/PHASE_6_WORLD_EXPANSION.md`](docs/PHASE_6_WORLD_EXPANSION.md), [`docs/STABILIZATION_PHASE_5_5.md`](docs/STABILIZATION_PHASE_5_5.md), [`docs/META_PROGRESSION.md`](docs/META_PROGRESSION.md), and [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Requirements

- Node.js 20.19 or newer
- npm

## Run locally

```powershell
npm install
npm run dev
```

## Verify and build

```powershell
npm run typecheck
npm test
npm run build
```

Or run all three with:

```powershell
npm run verify
```

## Validation status for this delivered snapshot

- Strict TypeScript check for application source: passed.
- Strict TypeScript check for the project test sources: passed using a temporary Vitest declaration shim; this checks types, not test execution.
- Targeted Node runtime integration harness: **1,520 assertions passed**, including deterministic maps and spawn-path connectivity for 100 seeds in each new biome, biome-specific item/affix constraints, live sequential Boss unlocks and terrain hazards.
- Static HTML ID integrity: 101 IDs, no duplicates; 95 fixed `GameApp` references resolve.
- Asset integrity: 37 static asset references resolve; the one interpolated skill-icon path resolves to the five-file skill-icon catalog.
- A full `npm run verify` could not complete: `npm ci` timed out and left an incomplete `node_modules`; the subsequent `typecheck` stopped with missing Chai/Node type packages (TS2688), so official Vitest, Vite production build and browser gameplay checks did not run. Run `npm install` then `npm run verify` locally before pushing to GitHub.

## Controls

- WASD / arrow keys — move
- Left mouse — basic attack
- Q / E / R — character skills
- T — Hollow Heir's special skill
- Space — dodge
- Tab — cycle target
- I — inventory
- M — map
- Esc — Settings

## Project structure

```text
public/assets/       Character portraits, VFX and skill icons
src/audio/           Procedural Web Audio SFX
src/core/            Shared types and seeded RNG
src/data/            Character, enemy, item, status and biome definitions
src/engine/          Movement, action combat, effects, items and room generation
src/meta/            Persistent Sanctum progression
src/progression/     Run XP and level progression
src/render/          Canvas renderer and camera
src/save/            IndexedDB/localStorage save and serialized save queue
src/store/           Game state and gameplay actions
src/ui/views/        Inventory, Sanctum and HUD view modules
docs/                Design notes, changelog, asset notes and roadmap
```
