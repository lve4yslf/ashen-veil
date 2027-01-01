# ASHEN VEIL — v0.10.0: Dark Fantasy UI Redesign

A 2D top-down dark-fantasy action roguelike built with TypeScript, Vite and Canvas 2D.

This build completes the six-biome campaign and adds the Endless Rift endgame loop. It is based on the user-provided v0.7.0 source, carrying forward the Phase 5.5 hardening, Phase 6 world expansion and v0.7.0 Complete Basic Game Polish.

## v0.10.0 — UI Redesign

This build implements the independent parts of the second supplied specification first, while preserving the existing v0.9.5 gameplay/save model:

- Full-screen Title Screen separated from the two-column Expedition Setup.
- Dark-fantasy design tokens and reused stone, parchment, header-ribbon, health-frame and rarity-slot assets.
- Anchored gameplay HUD with always-visible Vitality, optional Character details, optional FPS/Position, top-centre Boss health and bottom-centre skill dock.
- Three-column Inventory: character overview, equipment and the existing run-scoped carried pack.
- Tabbed Veil Sanctum and Settings, with keyboard-accessible tab switching.
- Higher-contrast map states and improved icons for route nodes and top-right tools.
- Delayed HP trail, clearer rarity presentation and reduced-motion support for selected UI animations.

**Important scope boundary:** this is a UI release, not the Persistent Loot & Party release. Inventory is still run-scoped; Sanctum still uses its existing Stash and Prepared Relics. The four existing characters remain selectable. Story-based unlocks, party swapping and the permanent shared inventory are reserved for implementation of Specification 1 so the UI does not imply gameplay rules that do not exist yet.

### Run locally

```powershell
npm install
npm run verify
npm run dev
```

The project currently imports Cinzel, Inter and IBM Plex Mono through the existing Google Fonts CSS URL, with local system fallbacks. The font binaries are not bundled, so the fallback fonts are used without an internet connection.


## Phase 7 highlights

- Playable **The Ember Crucible**, **The Shattered Firmament**, and **The Veil’s Heart**.
- Each final frontier has a unique biome map theme, terrain vocabulary, hazard/movement behavior, three normal enemies, one Elite and one Boss.
- Boss-gated progression now runs sequentially through all six biomes. Defeating The Unwritten King opens the Endless Rift.
- New biome terrain textures are stored locally in `public/assets/biomes/`; the Canvas renderer retains procedural fallbacks.
- Added 18 biome-specific item bases, Tier 4/Tier 5 affixes, and three final-frontier curses.
- New starter weapons, item-level floors, rarity distributions and Shard/Gold/XP reward curves are configured by biome.
- Room labels, Rest-room copy, event flavor text, treasure titles and boss reward titles are now data-driven for all six biomes.
- Added the Endless Rift: each final Boss clear advances the depth, generates a new deterministic route, increases enemy health/attack/armor, scales rewards and records the best depth reached.
- Rift checkpoints are refreshed at each depth. Defeat returns the player to that depth’s checkpoint and drops unsecured run items as usual.
- Existing characters, Beginner/Advanced controls, real-time combat, Sanctum, Vault, Secure/Prepare, save migration, merchant, XP and all previous VFX/SFX remain supported.

## Campaign progression

1. **The Verdant Verge** — available on a fresh profile.
2. **The Iron Highlands** — unlocked by defeating The Hollow Warden.
3. **The Drowned Hollows** — unlocked by defeating The Iron Colossus.
4. **The Ember Crucible** — unlocked by defeating The Bell Below.
5. **The Shattered Firmament** — unlocked by defeating The Pyreheart Monarch.
6. **The Veil’s Heart** — unlocked by defeating The Astral Regent.

Defeating **The Unwritten King** after clearing The Veil’s Heart unlocks **The Endless Rift** from the title screen.

## Endless Rift

- Rift runs begin at depth 1 in The Veil’s Heart and use the selected character.
- Defeating the floor Boss advances the run to a newly seeded route at the next depth.
- Enemies gain +16% maximum health and +7.5% attack per depth after depth 1, with a gradual armor increase.
- Rift item level rises by one every two depths, up to item level 12; Tier 6 and Tier 7 affixes enter the drop pool at item levels 8 and 10.
- XP increases by 5% per depth, capped at 3×. Veil Shards and Gold rewards increase by 6% per depth, capped at 2.5×.
- Boss clears restore 30% maximum health, clear status effects and establish a new depth checkpoint.
- The best depth reached is stored in the persistent meta profile. The Rift can continue indefinitely; no fourth campaign biome is implied.

## Persistent progression

- **Veil Shards:** awarded once when each room is cleared; persist after defeat.
- **Permanent rites:** Rootbound Vitality, Tempered Force, Ancient Ward, Veilbound Cache and Wayfarer's Harness.
- **Relic Vault:** holds up to 36 secured items across expeditions.
- **Prepared Relics:** prepare up to three Vault items for the next run.
- **Secure:** protect limited backpack items after an encounter is over.
- **Gold:** temporary run currency, spent at the Rest-room merchant.
- **XP:** current-run levels reset on defeat; permanent Sanctum upgrades remain.

## Run locally

Requirements: Node.js 20.19 or newer and npm.

```powershell
npm install
npm run dev
```

## Verify and build

```powershell
npm run typecheck
npm test
npm run build
```

Or run all three with:

```powershell
npm run verify
```

## Validation status for this delivered snapshot

- Strict TypeScript check for application source: passed with the globally installed TypeScript compiler, excluding test files and the Vite entry that requires Vite's `import.meta` transform.
- Strict TypeScript check for project test sources: passed with a temporary Vitest declaration shim; this checks test types, not test execution.
- Targeted Node runtime integration harness: **1,706 assertions passed**, including 150 deterministic map samples across the final biomes, spawn-area walkability, path connectivity, final-frontier item generation/validation, sequential boss unlocks, final-boss endgame unlock, Endless Rift depth transition, scaled enemy stats and checkpoint retry.
- Static HTML ID integrity: 102 unique IDs; no missing fixed DOM references.
- Biome menu: all six biome selection buttons and the locked-until-unlocked state are present; Endless Rift control is present and hidden until unlocked.
- Static local asset references: verified; one dynamic skill-icon template resolves to the existing skill icon catalog.
- `npm ci` timed out in this environment, so official Vitest, Vite production build and browser gameplay checks could not be run. Run `npm install` then `npm run verify` locally before pushing to GitHub.

## Controls

- WASD / arrow keys — move
- Left mouse — basic attack
- Q / E / R — character skills
- T — Hollow Heir's special skill
- Space — dodge
- Tab — cycle target
- I — inventory
- M — map
- Esc — Settings

## Project structure

```text
public/assets/       Character portraits, biome textures, VFX and skill icons
src/audio/           Procedural Web Audio SFX
src/core/            Shared types and seeded RNG
src/data/            Character, enemy, item, status and biome definitions
src/engine/          Movement, action combat, effects, items, maps and room generation
src/meta/            Persistent Sanctum profile and endgame unlocks
src/progression/     Run XP and level progression
src/render/          Canvas renderer and camera
src/save/            IndexedDB/localStorage save and serialized save queue
src/store/           Game state, campaign and Endless Rift actions
src/ui/views/        Inventory, Sanctum and HUD view modules
docs/                Design notes, changelog, asset notes and roadmap
```


## Phase 8 Preview — Visual & Combat UX

- Added four authored 4×4 transparent sprite atlases for Ashen Vanguard, Veilstrider, Thornweaver and Hollow Heir, driven by a reusable `SpriteAnimator` with idle, walk, attack, skill, dodge and hurt timing.
- Hollow Heir uses a hand-authored vector atlas for its pale mask, spectral cloak and violet core.
- Skills now support per-character target placement defaults plus global Smart, Cursor, Directional and Lock modes. Ground and entity casts are range-clamped in the combat controller.
- Added Quick Cast and Confirm Cast. Confirm Cast shows a world-space range/impact preview; left-click confirms and Escape cancels.
- Added character-specific skill impact motifs and VFX palettes, with placed impact effects rendered at the selected ground/entity target.
- Re-anchored HUD: Vitality is always visible at upper-left, optional character details sit below it, FPS and position use a fixed upper-right anchor, Boss health is top-center, and the skill dock remains bottom-center.
- Reworked map node contrast for Current, Available, Cleared and Locked states with matching symbols.

### Phase 8 controls

- Quick Cast: press Q/E/R/T to cast immediately using the current cursor/skill placement mode.
- Confirm Cast: press Q/E/R/T, move the cursor to preview the target, left-click to confirm, or Escape to cancel.
- Target placement modes: Per-skill default, Cursor placement, Directional aim and Lock selected target.
- Health HUD cannot be disabled; Character details, FPS and Position remain optional.
- Character sprites use three hand-painted raster atlases and one custom vector atlas; each has state timing and a Canvas fallback if the image fails to load.

### Art note

The four included atlases are original artwork prepared for this project (three generated/raster sheets and one hand-authored vector sheet), not copied from an unverified free asset pack. See [Phase 8 Visual & Combat UX](docs/PHASE_8_VISUAL_COMBAT_UX.md) and [Phase 8 Asset Notes](docs/ASSET_CREDITS_PHASE_8.md).
