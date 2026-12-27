# Phase 6 — World Expansion: Biomes II–III

## Release

- Version: `0.8.0`
- Base: user-provided `0.7.0` source
- Scope: playable Iron Highlands and Drowned Hollows

## Biome progression

- The Verdant Verge is available from a fresh profile.
- Defeating The Hollow Warden unlocks The Iron Highlands.
- Defeating The Iron Colossus unlocks The Drowned Hollows.
- Unlocks are stored in the persistent meta profile. Legacy v1 profiles without `unlockedBiomeIndices` migrate to `[1]` without losing Shards, upgrades, Vault items or prepared relics.
- The selected biome is remembered locally; the Continue button always resumes the saved run rather than applying the menu selection.

## The Iron Highlands

- Theme: rusted fortresses, basalt, iron plates, ore seams and scorched slag.
- Terrain: iron and scorched tiles are traversable; shale is blocked; scorched ground deals periodic damage while an encounter is active.
- Normal enemies: Slagbound Sentry, Shardwing Harrier, Giltvein Brute.
- Elite: Ferrum Ravager.
- Boss: The Iron Colossus, whose data-driven circular slam telegraph must be escaped before impact.
- New item bases include Basalt Breaker, Ferrum Plate, Slag Visor, Chainbound Grips, Cinder Treads and Slag Signet.

## The Drowned Hollows

- Theme: drowned stone, black water, pale reeds, silt and sunken chapels.
- Terrain: shallow water slows movement; bog slows movement and deals periodic damage during encounters; deep water blocks movement; reeds remain traversable.
- Normal enemies: Drowned Acolyte, Mireling, Wisp Eel.
- Elite: Chapel Dredger.
- Boss: The Bell Below, whose wide circular bell pulse punishes players who remain close during its windup.
- New item bases include Drowned Edge, Chapel Mantle, Silt Cowl, Mirebound Grips, Reedwalker Boots and Bell of the Drowned.

## Shared content and balance

- Biome-specific Shard, Gold and XP rewards.
- Biome-specific common-to-legendary rarity weights.
- Elite/Boss item-level floors rise by biome; Tier 3 affixes require item level 3–4.
- Starter weapon and item level are matched to the selected biome.
- Existing characters, real-time combat modes, Sanctum rites, Relic Vault, Secure/Prepare, checkpoint and save flows remain shared.

## Technical notes

- `WorldMap.biomeId` is optional to preserve older saves. Restored legacy maps are normalized from `run.biomeIndex`.
- New terrain tile types are accepted by run-save validation.
- New maps are deterministic for a given seed and biome. The original Verdant map seed behavior is preserved.
- Map staging tiles are reserved for player and enemy spawns; route connectivity is regression-tested over seeded maps.
- Old turn-based `combatSystem.ts`/`enemyAI.ts` modules and tests have been removed from the active source tree.
- Procedural Canvas fallback remains available if a biome texture fails to load.

## Verification

- Source TypeScript strict check: pass.
- Local runtime harness: 1,520 assertions passed, including 100-seed path connectivity for both new biomes, item-pool constraints, actual boss-clear unlock flow and terrain hazard ticks.
- Official Vitest and Vite build: not run in the build environment because npm dependency installation timed out. Run `npm install` then `npm run verify` locally.
