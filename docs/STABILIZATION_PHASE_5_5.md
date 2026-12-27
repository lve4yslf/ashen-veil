# Phase 5.5 — Stabilization & Polish

This update is a hardening pass before any Biome II–III content work. It preserves the Phase 5 save format and adds a few gameplay rewards so the existing Verdant Verge slice has a more complete loop.

## P0 — architecture and data safety

- `SerializedSaveQueue` serializes both active-run snapshots and meta-profile writes. A rejected write no longer blocks later saves.
- `finishRunToMenu()` is only used after victory and clears only the active expedition. `pauseToMenu()` preserves the active run so it can be continued.
- `isValidItemInstance()` is the shared validator for run inventory, equipment, prepared items and the persistent stash.
- Item stat aggregation is shared by combat calculations and inventory comparisons (`engine/items/itemStats.ts`).
- Removed the unused turn-based combat system and enemy AI path. `ActionCombatController` is the single combat controller.
- Enemy speed, range, attack arc, windup, recovery, damage multiplier and attack status now live in `data/enemies.ts`.
- Biome identity, room rewards, item-level ranges and enemy roster are configured in `data/biomes.ts`. The first biome is playable; Biomes II–III have reward/item-level scaffolding but their combat content is intentionally not enabled yet.
- `GameApp.ts` delegates inventory, Sanctum and HUD rendering to `InventoryView`, `SanctumView` and `HudView`.

## P1 — gameplay loop and balance

- Expedition XP now levels the current-run character. Level cap is 20; each level increases base vitality, and some levels also increase attack or armor. XP and levels reset when the player returns to the biome checkpoint after defeat.
- A Rest-room merchant sells one guaranteed Rare relic (item level 2 or higher in Biome I) for 55 Gold. Gold remains temporary and is lost on defeat.
- Elite and Boss rewards roll at item level 2 or higher in Biome I, so Tier 2 affixes can appear.
- Rare-capable Tier 2 affixes can modify combat: cooldown reduction (capped at 20%), additional status stacks (capped at +2), and Resonance gain (capped at 1.5×).
- The combined cost of maxing all five Sanctum rites is reduced from 875 to 743 Veil Shards. Current Biome I room shard rewards remain data-driven.
- Defeat feedback reports the persistent Veil Shard balance and Relic Vault count retained after failure.
- Relic Vault supports rarity filters and sorting by newest, rarity or item level. Cards display stat modifiers, affixes and curse details.

## Game feel and assets

- Hit feedback: floating damage text, critical styling, DoT labels, enemy hit flash, particles on dodge and enemy defeat.
- Critical hits against bosses trigger a short 55 ms hit-stop; impacts add a small camera shake.
- Procedural Web Audio SFX: slash, critical, hit, dodge, enemy telegraph, chest and rite upgrade. Audio starts only after a user gesture and does not require downloaded sound files.
- New local SVG VFX assets live in `public/assets/effects/`; skill icons live in `public/assets/ui/skills/`.
- The character silhouettes are still Canvas-drawn. This update adds skill/VFX overlays, not full frame-by-frame character sprite animations.

## Verification

- Production source strict TypeScript check: passed using the installed global TypeScript compiler with tests excluded.
- Project test cases: 81/81 passed in a local compatibility harness that executes the existing Vitest-style test functions and assertions.
- Targeted runtime integration checks exercised level-up/checkpoint reset, item validation/effects, Elite/Boss item levels, merchant purchase, persistent shard curve and save-queue ordering/failure recovery.
- HTML ID and public asset-path scan: passed.
- ZIP integrity: passed.
- The Vitest CLI and Vite production build were not run because `npm install` timed out in this environment. Run `npm install`, `npm test` and `npm run build` locally before pushing.
