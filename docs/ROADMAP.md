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
- [ ] Phase 8 — Release polish, optimization, accessibility and packaging

## Phase 7 status

The Ember Crucible, The Shattered Firmament and The Veil’s Heart are playable campaign biomes. Each has a data-driven enemy roster, Elite, Boss, themed map, terrain behavior, reward curve and item pool. The campaign now contains six sequential Boss-gated biomes.

Defeating The Unwritten King unlocks the Endless Rift. Rift floors reuse the final biome's content with seeded maps, steadily scaled enemies, increasing rewards and a refreshed checkpoint after each Boss clear. The highest depth reached persists in meta progression.

Biome configuration is centralized in `src/data/biomes.ts`; enemy combat definitions live in `src/data/enemies.ts`; terrain generation and collision rules live in `src/engine/map.ts`; item bases, affixes and curses live in `src/data/items.ts`; Rift progression and campaign rewards are managed by `src/store/gameStore.ts`.

## Phase 8 focus

- Run the full Vitest and Vite build toolchain from a clean install.
- Browser playthrough and regression pass across all six campaign biomes and Rift checkpoint transitions.
- Balance boss telegraphs, hazards, XP/Gold/Shards and late-tier item drop rates.
- Performance profiling for older integrated-GPU hardware and long Rift sessions.
- Accessibility pass for skill buttons, focus states, input remapping and reduced screen shake.
- Final release packaging, versioned saves, export/import validation and deployment notes.
