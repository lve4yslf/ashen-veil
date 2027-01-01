# Roadmap — Ashen Veil

- [x] Phase 0 — Foundation and movement prototype
- [x] Phase 1 — Core game systems and HUD settings
- [x] Phase 2 — Biome I vertical slice, items, inventory and save
- [x] Phase 3 — Real-time action combat and targeting modes
- [x] Phase 4 — Character roster and skill kits
- [x] Phase 5 — Meta progression and Veil Sanctum
- [x] Phase 5.5 — Stabilization, progression loop and game-feel polish
- [x] Phase 6 — World expansion: Biomes II–III
- [x] Phase 7 — Biomes IV–VI and Endless Rift endgame
- [x] Phase 8 — Visual & Combat UX, Dark Fantasy UI redesign
- [x] Persistent Inventory & Story-based Party System (v0.11.0)
- [ ] Phase 9 — Release polish, optimization, accessibility and packaging

## Phase 7 status

The Ember Crucible, The Shattered Firmament and The Veil’s Heart are playable campaign biomes. Each has a data-driven enemy roster, Elite, Boss, themed map, terrain behavior, reward curve and item pool. The campaign now contains six sequential Boss-gated biomes.

Defeating The Unwritten King unlocks the Endless Rift. Rift floors reuse the final biome's content with seeded maps, steadily scaled enemies, increasing rewards and a refreshed checkpoint after each Boss clear. The highest depth reached persists in meta progression.

Biome configuration is centralized in `src/data/biomes.ts`; enemy combat definitions live in `src/data/enemies.ts`; terrain generation and collision rules live in `src/engine/map.ts`; item bases, affixes and curses live in `src/data/items.ts`; Rift progression and campaign rewards are managed by `src/store/gameStore.ts`.

## Phase 9 focus

- Run the full Vitest and Vite build toolchain from a clean install.
- Browser playthrough and regression pass across all six campaign biomes, party swaps and Rift checkpoint transitions.
- Balance boss telegraphs, hazards, XP/Gold/Shards and late-tier item drop rates.
- Performance profiling for older integrated-GPU hardware and long Rift sessions.
- Accessibility pass for skill buttons, focus states, input remapping and reduced screen shake.
- Final release packaging, versioned saves, MetaProgression v1→v2 export/import validation and deployment notes.

## v0.11.0 status

Persistent inventory, account Gold, per-character equipment and progression, v1-to-v2 profile migration, story recruits and tag-team party swapping are implemented. See `PERSISTENT_INVENTORY_AND_PARTY.md` for data rules, migration behavior and intentionally deferred features.
