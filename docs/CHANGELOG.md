# Changelog

## 0.4.0 — Phase 3: Real-time Action Combat

### Added
- Real-time action combat controller with continuous movement, directional basic attacks and cooldown-driven abilities.
- Beginner aiming assistance with 95% player damage and Advanced free mouse aim with 100% player damage.
- Tab target cycling and right-click enemy selection in Advanced mode.
- Q Ashen Lunge (dash/bleed), E Iron Vow (temporary guard), R Cinder Sweep (cone/burn) and Space dodge with brief invulnerability.
- Enemy Chase, Telegraph and Recover states with visible attack sectors and tier-specific ranges/windups/recovery.
- Directional attack arcs, dash-segment hit checks, action swing effects, target health, skill cooldowns and boss health HUD.
- Cinzel, Inter and IBM Plex Mono font stacks with offline fallbacks.
- Throttled 2.5-second autosave for continuous player movement.
- Action combat controller tests for aiming, attacks, skills and enemy telegraphs.

### Changed
- Replaced the in-run turn-based combat presentation and number-key action controls with real-time mouse/keyboard combat.
- Reworked the Settings cog as a compact floating control that does not reserve a right-side layout column.
- Settings no longer requests browser fullscreen every time it opens; browser fullscreen is an explicit display option.
- Combat mode can only be changed between active encounters.
- Status effects now tick once per real-time second; poison newly spread on a kill waits until the next tick interval.
- Updated the main menu field record and Phase 3 documentation.

### Preserved
- Phase 2 Biome I route graph, rooms, enemy catalog, item generation, affixes/curses, inventory, equipment, loot choices, save/continue/import/export and checkpoint reset.
- Seeded RNG and poison spread.
- Existing dark-fantasy art assets and optional HUD controls.

### Verification limits
- Application source passed strict TypeScript checking; all 11 test files also passed type-checking with a temporary Vitest declaration shim.
- A local compiled Node.js compatibility harness executed 45 checks across the 11 test files; all passed. This is not the official Vitest runner.
- Static DOM/asset audit passed: no duplicate HTML IDs, no missing statically referenced GameApp IDs, and no missing referenced UI icons.
- npm install timed out; the official Vitest CLI and Vite production build remain unverified until dependencies are installed locally.

## 0.3.0 — Phase 2: Biome I Vertical Slice

- See Phase 2 tag/history for map, inventory, item-generation, save and checkpoint details.
