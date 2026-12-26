# Changelog

## 0.3.0 — Phase 2: Biome I Vertical Slice

### Added
- Seeded 7–8 node expedition route graph with validated forward paths to the boss.
- Combat, treasure, optional event, rest, elite and boss rooms.
- Thornback Mauler elite and The Hollow Warden boss.
- Data-driven base equipment, rarity weights, affixes and independent curse rolls.
- 12-slot inventory, eight equipment slots, two ring slots, item comparison, equip/unequip and discard.
- Ground-loot decisions for a full inventory, including leaving unclaimed relics behind.
- IndexedDB autosave, localStorage fallback, Continue Run, JSON import/export and checkpoint reset.
- Original dark-fantasy UI atlas, parchment/stone panels and action/room icons.

### Changed
- Reworked the main menu, map, inventory, loot, room-choice and combat presentation.
- Expanded the Canvas renderer with more detailed player/enemy silhouettes and floor/environment accents.
- Kept HUD elements hidden by default; each element can still be enabled separately in Settings.
- Removed runtime dependency on remote font downloads.

### Preserved
- Seeded random generator and saveable RNG state.
- Turn-based combat, AI weighted moves, damage/armor/critical calculations, status effects and poison spread.
- Existing movement, camera, collision and fullscreen-first layout.

### Verification limits
- Application source and tests were strict-typechecked locally.
- Deterministic logic harnesses passed for route generation, item generation, room progression, checkpoint reset and save validation.
- Vite build and Vitest CLI remain unverified in the build environment because npm dependency installation did not complete.
