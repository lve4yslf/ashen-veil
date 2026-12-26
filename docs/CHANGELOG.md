# Changelog

## 0.5.0 — Phase 4: Character System

### Added
- Four playable characters: Ashen Vanguard, Veilstrider, Thornweaver and The Hollow Heir.
- Main-menu character selection with four original portrait assets and selected-character details.
- Distinct base stat profiles and passives for every character.
- Character-specific Q/E/R kits: Breakthrough/Iron Vow/Cinder Sweep; Shadowstep/Marked Cut/Crescent Reversal; Vine Needle/Briar Snare/Verdant Rupture; Fracture/Echo Step/Hollow Grasp.
- Hollow Heir's T skill, Veil Collapse, requiring 100 Resonance and limited to once per room.
- Resonance persistence and a live gauge on Hollow Heir's T HUD slot.
- Character overview, passive and skill descriptions in the inventory panel.
- Character-specific Canvas silhouettes, palettes and combat effects.
- Legacy-save migration to Ashen Vanguard when no character identity exists.
- Character catalog, creation, controller behavior and save migration tests.

### Changed
- New expeditions use the character selected in the main menu; Continue always restores the character embedded in the saved run.
- Equipment stat calculations now add to character-specific base stats.
- Checkpoint retries restore the same character.
- Character selection art and menu layout were expanded while retaining the previous world/map panels.

### Preserved
- Real-time combat, Beginner/Advanced aiming, movement, dodge, hit checks and enemy telegraphs.
- Biome I graph, all rooms, item rarity/affix/curse systems, inventory, equipment, loot, save/continue/import/export and checkpoint handling.

### Verification limits
- Strict TypeScript check passed for application and test sources.
- A compiled local Node.js compatibility harness executed 54 checks across the test files; all passed. This is not the official Vitest runner.
- Static HTML ID and asset-reference audit passed.
- npm dependencies are not installed in this environment; official Vitest and Vite production build remain unverified.
