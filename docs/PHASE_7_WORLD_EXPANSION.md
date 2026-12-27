# Phase 7 — The Last Frontiers and Endless Rift

## Release scope

- Version: `0.9.0`
- Base: user-provided Ashen Veil `0.7.0` source, after Phase 6 `0.8.0` world expansion was applied.
- Scope: playable Biomes IV–VI, six-biome campaign unlock chain, new item tiers and the Endless Rift endgame mode.

## Biome IV — The Ember Crucible

- Theme: volcanic foundry, black glass, ash fall, basalt shelves and rivers of fire.
- Terrain: `basalt` and `obsidian` are walkable; `ash` slows movement; `ember-crack` deals periodic damage during an encounter; `lava` is blocked.
- Normal enemies: Ashwrought Reaver, Cinder Hound, Ember Oracle.
- Elite: Furnace Marshal.
- Boss: The Pyreheart Monarch, with a large circular fire telegraph and Burn application.
- New equipment includes Cinderfang, Crucible Plate, Ashen Crown, Kiln-Grip Gauntlets, Slagwalkers and Pyreheart Signet.

## Biome V — The Shattered Firmament

- Theme: fractured celestial ruins, floating starstone, prism growths and unstable rifts.
- Terrain: `starstone` is walkable with a small movement penalty; `crystal` and `void` block movement; `rift` deals periodic damage during an encounter.
- Normal enemies: Starbound Lancer, Prism Mimic, Void Moth.
- Elite: Astral Harvester.
- Boss: The Astral Regent, whose circular rift pulse applies Corrosion.
- New equipment includes Starforged Lance, Prism Mail, Astral Cowl, Voidbound Grips, Starglass Boots and Constellation Charm.

## Biome VI — The Veil’s Heart

- Theme: the wound behind creation, with null stone, corrupted paths, memory prisms and violet Veil sigils.
- Terrain: `veilstone` is walkable; `corrupt` slows and damages the player during an encounter; `prism` and `null` block movement.
- Normal enemies: Veil Sentinel, Echo Wraith, Null Devourer.
- Elite: Fractured Herald.
- Final campaign Boss: The Unwritten King, with a heavy circular Corrosion telegraph.
- New equipment includes Unmaking Edge, Veilweave Aegis, Null Crown, Echo Grips, Heartstep Boots and Unspoken Sigil.

## New item content

- Added 18 final-frontier base items with biome-specific drop eligibility.
- Added Tier 4 affixes for item level 5 and Tier 5 affixes for item level 6.
- Added Tier 6 affixes at item level 8 and Tier 7 affixes at item level 10 for the Endless Rift item-level climb.
- Added three curses: Starved Galaxy, Null Oath and Unending Echo.
- Biome rarity curves and item-level floors are defined in `src/data/biomes.ts`; item bases, affixes and curses remain in `src/data/items.ts`.

## Campaign unlock chain

- Fresh profile: Biome I only.
- The Hollow Warden unlocks Biome II.
- The Iron Colossus unlocks Biome III.
- The Bell Below unlocks Biome IV.
- The Pyreheart Monarch unlocks Biome V.
- The Astral Regent unlocks Biome VI.
- The Unwritten King unlocks `endgameUnlocked` in the meta profile and reveals the title-screen Endless Rift button.

The meta profile remains schema version 1. New fields `endgameUnlocked` and `bestRiftDepth` are optional during validation and default to `false` and `0`, respectively, so older v1 profiles continue to load without losing shards, rites, stash or prepared items.

## Endless Rift rules

- A Rift run starts in The Veil’s Heart at depth 1 and uses the selected playable character.
- Each depth is a fresh deterministic room graph and map generated from the evolving run seed.
- The final Boss clear advances the run instead of setting `run.status` to `victory`.
- Enemy max HP scales by 16% and attack by 7.5% for every depth after depth 1. Armor increases by one point for roughly every two depths.
- Room Veil Shard and Gold rewards increase by 6% per depth after depth 1, capped at a 2.5× multiplier.
- On a depth transition the player recovers 30% maximum health, active statuses are removed, Resonance is reset, and a new checkpoint is written at the next depth.
- On defeat the player returns to the current depth checkpoint. Unsecured backpack items, temporary Gold and run XP are lost according to the existing defeat rules; Vault items and meta progression remain.
- `bestRiftDepth` tracks the highest depth reached and persists in the meta profile.

## Save compatibility

- `RunState.mode` and `RunState.riftDepth` are optional so Phase 0–6 and v0.7.0 campaign saves remain valid.
- Campaign runs with no `mode` field are interpreted as legacy campaign runs.
- `WorldMap.biomeId` remains the canonical map-to-biome identity. All newly generated maps use their biome ID; restored legacy maps continue to normalize from `run.biomeIndex`.
- The six-biome meta unlock list is bounded by `FINAL_BIOME_INDEX` and no longer assumes a three-biome campaign.

## Verification

- Strict TypeScript application-source check: passed using the global TypeScript compiler with a minimal config that disables automatic type-package discovery.
- Strict TypeScript test-source check: passed with a temporary local declaration shim for Vitest's `describe`, `it` and `expect` functions. This is type checking only.
- Runtime integration harness: 1,706 assertions passed, including final-biome item pools, deterministic map generation, 150 map seed samples across Biomes IV–VI, staging zones and route connectivity, sequential unlocks, final boss endgame unlock, Rift depth progression, scaled enemy stats and Rift checkpoint retry.
- Official Vitest CLI, Vite production build and browser playthrough were not run because `npm ci` timed out in the build environment. Run `npm install` and `npm run verify` locally to confirm the full toolchain.
