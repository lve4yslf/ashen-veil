# Changelog — Ashen Veil

All notable changes to **Ashen Veil** are documented in this file.

## [0.9.0] — Phase 7: The Last Frontiers & Endless Rift

### World Content
- Added playable **The Ember Crucible**, **The Shattered Firmament**, and **The Veil’s Heart** to complete the six-biome campaign.
- Added sequential boss-gated unlocks through Biome VI; defeating The Unwritten King opens the Endless Rift.
- Added final-frontier-specific room labels, Rest-room names, event copy, treasure titles, boss reward titles and themed map headers.
- Added local terrain art for volcanic, astral and Veil environments with procedural Canvas fallbacks.

### Enemies and Environment
- Added 15 enemy definitions across the three final biomes: 9 normal enemies, 3 Elites and 3 Bosses.
- Added Ember terrain (`basalt`, `ash`, `ember-crack`, `lava`, `obsidian`); ash slows movement, ember cracks damage during encounters and lava blocks movement.
- Added Astral terrain (`crystal`, `void`, `starstone`, `rift`); crystal/void block movement, starstone slightly slows movement and rifts damage during encounters.
- Added Veil terrain (`veilstone`, `corrupt`, `null`, `prism`); corrupt ground slows and damages during encounters while null/prism structures block movement.
- Added biome-specific enemy palettes and final-boss telegraph profiles.

### Items and Progression
- Added 18 final-frontier item bases, six for each new biome.
- Added Tier 4 affixes at Item Level 5 and Tier 5 affixes at Item Level 6; Endless Rift depths unlock Tier 6/7 affixes at Item Levels 8/10.
- Added three curses: Starved Galaxy, Null Oath and Unending Echo.
- Added per-biome rarity distributions, item-level floors and scaled XP/Gold/Veil Shard rewards.
- Added biome-matched starter weapons for the final three biomes.

### Endless Rift
- Added `endgameUnlocked` and `bestRiftDepth` to the persistent meta profile, with backward-compatible defaults for existing v1 profiles.
- Added an Endless Rift title-screen entry after the sixth campaign Boss is defeated.
- Each Rift Boss clear generates a new deterministic route and advances the depth rather than ending the run.
- Rift enemies gain 16% max HP and 7.5% attack per depth after depth 1, with gradual armor scaling.
- Rift XP rises 5% per depth, capped at 3×; Shards and Gold rise 6% per depth, capped at 2.5×.
- Rift item level increases by one every two depths, up to Item Level 12.
- Each depth transition restores 30% maximum health, clears status effects, resets Resonance and establishes a fresh checkpoint.
- Rift defeat returns the player to the current depth checkpoint; the highest depth reached persists.

### Technical and Verification
- Expanded `TileType` and save validation for all new terrain values.
- Added optional `RunState.mode` and `RunState.riftDepth` fields so older campaign saves remain compatible.
- Replaced biome-index-specific menu and room flavor conditionals with data-driven biome configuration.
- Application source strict TypeScript check passed; test source typecheck passed with a temporary Vitest declaration shim.
- A targeted Node runtime integration harness passed 1,706 assertions, including map connectivity, item validation, sequential unlocks, final-boss unlock, Rift progression, enemy scaling and checkpoint retry.
- Official Vitest/Vite verification was not run because `npm ci` timed out in the build environment; run `npm install` and `npm run verify` locally.

## [0.8.0] — Phase 6: World Expansion (Playable Biomes II–III)
- Added The Iron Highlands and The Drowned Hollows with unique maps, enemies, Elite/Boss encounters, terrain and item pools.
- Added sequential Boss-gated biome unlocks, biome selection cards, and data-driven room/reward configuration.
- Added Tier 3 affixes and biome-scaled XP, Gold and Veil Shard rewards.

## [0.7.0] — Complete Basic Game Polish
- Fixed save import state, toast repetition, skill HUD DOM churn and moss-blessing Gold text.
- Enabled HP and character HUD defaults, added Gold readout, SFX settings and clickable skill slots.
- Added smarter Escape behavior, Enter shortcuts, Rest-room merchant disabled states and contextual prompts.
- Added level-up SFX/banner, Guard visual, enemy status indicators and improved boss/Elite telegraphs.

## [0.6.5] — Phase 5.5: Stabilization & Polish
- Serialized active-run and meta-profile persistence through one save queue; split victory cleanup from pause-to-title behavior.
- Consolidated item validation and stat aggregation; removed the unused turn-based combat/AI path.
- Moved enemy combat profiles and Biome I encounter/reward configuration into data catalogs.
- Added real XP level-ups, a Gold merchant in Rest rooms, Tier 2 Elite/Boss item rewards, and item affixes that modify cooldowns, status stacks and Resonance gain.
- Reduced max-rank Sanctum cost from 875 to 743 Veil Shards; added retained-progress information to Defeat.
- Added detailed Vault cards, rarity filters and sorting.
- Added hit-stop, camera shake, hit flash, floating damage numbers, VFX particles, local SVG skill/effect assets and procedural Web Audio SFX.
- Split inventory, Sanctum and HUD rendering into view modules.

## [0.6.0] — Phase 5: Meta Progression
- Added The Veil Sanctum, Veil Shards, permanent rites, Relic Vault, prepared items, and persistent meta-profile saves.

## [0.5.0] — Phase 4: Character System
- Added four characters with distinct combat roles, skill kits, passives, and Hollow Heir Resonance.

## [0.4.0] — Phase 3: Real-time Action Combat
- Replaced turn-based combat with real-time movement, targeting, dodge, cooldowns, and enemy telegraphs.

## [0.3.0] — Phase 2: Biome I Vertical Slice
- Added map graph, inventory, equipment, item affixes, curses, boss rewards, save and checkpoint flow.
