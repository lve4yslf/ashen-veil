# UI Redesign — Design Decisions (v0.10.0)

## Selection

Specification 2 (Dark Fantasy UI Redesign) was implemented before Specification 1 (Persistent Loot & Story/Party System). The UI work is comparatively isolated from the save schema and real-time combat rules, can be shipped in smaller increments, and has a lower risk of corrupting existing player data.

## Clarifications applied before implementation

| Ambiguous dependency | Decision in v0.10.0 | Reason |
|---|---|---|
| Shared permanent inventory vs current run inventory | Retain `RunState.inventory` and current `equipment`; retain Sanctum `stash` and `preparedItems`. | Shared account-wide ownership requires the MetaProgression V2 migration in Specification 1. The UI must not imply a permanent-inventory rule before that migration exists. |
| Character lock cards and Party Dock | Keep all four currently selectable characters; do not show false locks or a non-functional Party Dock. | Unlock requirements, CharacterProgress, party HP and swap mechanics do not exist in the current save model. |
| StoryModal and unlock dialogue | Restyle the current room-choice/event panel, but do not invent story triggers or unlock actions. | Story event IDs, trigger conditions and completion persistence belong to Specification 1. |
| Hub tabs | Use Permanent Rites / Relic Vault / Prepared Relics. | This matches existing `MetaProgression` fields and avoids prematurely deleting Prepared Relics. |
| Health HUD visibility | Health is always visible during an active expedition; only Character details, FPS and Position can be toggled. | Health is essential combat feedback and should not be hidden accidentally. |
| FPS/Position anchors | Both occupy the top-right diagnostic region; toolbar is placed beneath them. | Prevents collisions with the health and settings controls. |
| Typography minimum | Raise functional small text to 11px on gameplay panels/menus, with larger body and title scales. | A literal 11px minimum for every decorative glyph would distort keybind badges and frame labels; 11px is applied to readable UI text, not decorative artwork. |
| Font availability | Keep existing Google Fonts import and system fallbacks; do not package font binaries. | Avoid redistributing font files without adding a separate license audit. Offline mode uses fallback fonts. |

## Implemented modules and touch points

- `index.html`: Title / Setup split, tabbed Sanctum and Settings, three-column Inventory structure, anchored HUD markup.
- `src/GameApp.ts`: menu page switching, tab switching (including arrow/Home/End keys), anchored HUD visibility, dynamic portrait, HP trail, map title and node state rendering.
- `src/ui/views/InventoryView.ts`: rarity-aware equipment labels and existing run inventory rendering retained.
- `src/styles.css`: palette/font/z-index tokens, local 9-slice frame use, panel treatments, title/setup layout, HUD anchors, map-state contrast, responsive layout and reduced-motion rules.
- `public/assets/ui/frames/`: derived crops of existing UI art for stone, parchment, header ribbon and rarity frame slices.

## Deliberately not implemented yet

- MetaProgression V2 and save migration.
- Account-wide shared inventory, permanent gold/XP/equipment and revised defeat semantics.
- Story-event definitions, character-unlock dialogue, CharacterProgress and Party swap mechanics.
- Party Dock, character-specific equipment tabs and account-level inventory filters.

These are reserved for Specification 1. They must be implemented together with migration tests, not mocked in the UI layer.

## QA notes

- 115 unique DOM IDs; 104 static `getElement(...)` references resolve.
- 31 explicit static asset paths resolve; skill icons also use a dynamic path template backed by existing assets.
- App/source strict typecheck passed with a temporary config matching the project strict compiler flags and excluding test files.
- CSS parse passed via PostCSS.
- Full `npm run verify`, Vitest and Vite build remain unverified because npm installation in the build environment timed out and left incomplete dependencies.
