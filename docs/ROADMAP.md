# Roadmap — Ashen Veil

- [x] Phase 0 — Foundation and movement prototype
- [x] Phase 1 — Core game systems and HUD settings
- [x] Phase 2 — Biome I vertical slice, items, inventory and save
- [x] Phase 3 — Real-time action combat and targeting modes
- [x] Phase 4 — Character roster and skill kits
- [x] Phase 5 — Meta progression and Veil Sanctum
- [x] Phase 5.5 — Stabilization, progression loop and game-feel polish
- [x] Phase 6 — World expansion: Biomes II–III
- [ ] Phase 7 — Biomes IV–VI, additional bosses and endgame
- [ ] Phase 8 — Release polish, optimization and packaging

## Phase 6 status

The Iron Highlands and The Drowned Hollows are playable expedition biomes. Each has its own enemy roster, Elite and Boss, map theme, terrain rules, reward curve, item pool, item-level floor and biome-specific room flavor. Biomes unlock sequentially after the previous biome's Boss is defeated.

Biome configuration is centralized in `src/data/biomes.ts`; enemy profiles live in `src/data/enemies.ts`; biome map generation and traversability live in `src/engine/map.ts`; item bases and Tier 3 affixes live in `src/data/items.ts`.
