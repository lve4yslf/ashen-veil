# ASHEN VEIL — 2D Roguelike

**Phase 2: Biome I Vertical Slice**  
Version: `0.3.0`  
Stack: TypeScript · Vite · HTML5 Canvas 2D · IndexedDB · Vitest

Ashen Veil is a standalone browser game. It does not depend on or modify the WILDLANDS project.

## Phase 2 overview

Phase 2 turns the Phase 1 combat prototype into a playable expedition through the first biome, **The Verdant Verge**. Existing movement, seeded combat, damage calculations, status effects and poison spread remain in place.

### Playable expedition loop

- Start a new expedition or continue a valid saved run.
- Explore a 7–8 node directed route graph. There are two opening combat routes, then a treasure chamber, an optional event route or a rest room, an elite encounter and the biome boss.
- The map generator validates node count, reachability, forward-only edges, required room types and a path from every node to the boss.
- Rooms receive deterministic seeds. Their map layout and contents do not depend on render frame rate.
- Combat rooms have multiple enemies. Elite and boss rooms use their own enemy definitions and move sets.
- Clearing rooms opens the connected routes. Treasure and combat rewards are collected before continuing.

### Rooms

| Room | Function in Biome I |
|---|---|
| Start | Biome checkpoint and route origin |
| Combat | Two normal enemies; each kill independently rolls its equipment-drop chance |
| Treasure | Two generated item choices |
| Event | A trade-off: lose vitality for gold, trade gold for healing, or claim an uncommon relic |
| Rest | Recover 38 vitality and clear active status effects, or leave without resting |
| Elite | Thornback Mauler; improved drop chance and gold reward |
| Boss | The Hollow Warden; guaranteed reward choices and biome victory on defeat |

### Item generation and equipment

- Static base item definitions are separate from generated item instances.
- Seven item categories map to eight equipment slots, including two ring slots.
- Biome I rarity weights: Common 60%, Uncommon 30%, Rare 10%, Epic 0%, Legendary 0%.
- Affix counts: Common 0, Uncommon 1, Rare 2, Epic 3, Legendary 4. Affixes are weighted, filtered by item slot and item level, and never duplicated on one item.
- Curse is rolled independently of rarity. A Rare item can therefore also be Cursed.
- Curses include a tangible benefit and drawback.
- Inventory capacity is 12 items. Equipment does not consume inventory slots.
- The inventory panel provides equip, unequip and discard actions, ring-slot selection, affix/curse details and stat comparison against the currently equipped slot.
- When the inventory is full, rewards remain unclaimed. The game does not silently discard or replace an item; the player can open the pack to discard an item or leave the remaining relics behind.

### Save, continue and checkpoint

- Run state is autosaved to IndexedDB after committed gameplay actions such as combat actions, room changes, equipment changes and room decisions.
- A localStorage fallback is attempted if IndexedDB cannot be used.
- Continue Run appears only when a valid active run is available.
- Save files can be exported and imported as JSON from the menu or Settings.
- Defeat resets the current biome to its checkpoint using a new deterministic seed. Unsecured inventory and biome progress are lost; checkpoint equipment and player progression are restored.
- Phase 2 contains the Biome I checkpoint loop. Meta currency, persistent stash and multi-biome checkpoints are reserved for Phase 3.

### UI art direction

- The UI uses a hand-painted dark-fantasy atlas: aged bronze/wood frames, mossy stone, parchment panels, metallic item-slot frames and symbolic glyphs.
- The original atlas and cropped panel assets are in `public/assets/ui/`, with cropped action/room glyphs in `public/assets/ui/icons/`.
- The game uses local system font stacks rather than depending on remote font downloads.
- Exploration remains fullscreen-first. Health, character, FPS and position HUD elements are hidden by default and can be enabled independently in Settings.
- Map and inventory are accessible by buttons and keyboard shortcuts.

## Requirements

- Node.js 20.19+ or 22.12+ recommended.
- npm 10+.
- A modern browser with Canvas 2D, IndexedDB and Fullscreen API support.

## Install and run

Run these commands in PowerShell from the project folder:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Controls

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Move |
| `E` | Engage a nearby enemy; interact with an event/rest room if close enough |
| `1`–`4` | Strike, Heavy Strike, Venom Strike, Guard |
| `M` | Open/close route map |
| `I` | Open/close inventory |
| `R` | Reset position in the current room (outside combat) |
| `Esc` | Open/close Settings |
| Settings button | Open Settings and request browser fullscreen |

## Quality checks

After installing dependencies:

```powershell
npm run typecheck
npm test
npm run build
```

Or run the full sequence:

```powershell
npm run verify
```

## Project structure

```text
public/assets/ui/         Original UI atlas and cropped art assets
src/
  core/                   Shared types and deterministic RNG
  data/                   Enemy, status, base item, affix and curse catalogs
  engine/
    combat/               Combat, damage, AI, status and poison spread
    items/                Item rarity, affix and curse generation
    rooms/                Seeded room graph and graph validator
  input/                  Keyboard input
  render/                 Camera and Canvas renderer
  save/                   IndexedDB + localStorage fallback + JSON backup
  store/                  Game state, room progression, loot and equipment
  GameApp.ts              DOM UI and application orchestration
  main.ts                 Application entry point
  styles.css              Fullscreen and dark-fantasy UI styling
```

## Architecture notes

1. Combat calculations, item generation and room graph validation are TypeScript systems separate from DOM rendering.
2. `GameStore` is the single authority for run state and progression.
3. Static catalog data lives in `src/data`; item instances only store base/affix/curse IDs and roll results.
4. Random gameplay decisions use `SeededRng`; room and run seeds are persisted.
5. Equipment bonuses are recalculated from the base player stats and current equipment. Corrosion continues to modify effective armor without mutating base armor.
6. `CanvasRenderer` only draws the current state. Combat remains turn-based and never advances inside the render loop.
7. Saves are made at safe state transitions, not on every animation frame.

## Current prototype boundaries

- Only Biome I is playable. Biomes II–VI, meta currency, long-term stash, class selection, skills, recipes, consumables, and full XP/level-up choices are future phases.
- The room graph uses two bounded route layouts (7 or 8 nodes) for this vertical slice; a seeded optional event branch and room seeds vary between runs.
- Combat encounters resolve one enemy at a time. A multi-enemy room is cleared after every enemy in that room has been defeated.
- IndexedDB is browser-local storage, not cloud sync. Export the JSON backup before clearing site data or changing browser/device.
- Browser Fullscreen API can be declined by the browser or exited by the player.

## Verification performed for this handoff

- Strict TypeScript 5.8.3 check of all application source files passed, including `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`.
- A separate deterministic logic harness passed 774 tracked assertions, including validation of 250 generated room graphs, rarity/affix/curse rules and combat progression through the boss. Additional checks passed for event-room reward handling, abandoned ground loot, save-state validation and checkpoint reset after defeat.
- A 10,000-item deterministic roll sample produced 59.79% Common, 30.38% Uncommon and 9.83% Rare; 3.23% of items were Cursed. No affix slot/item-level violations were found.
- A 100-seed route sample produced both 7-node and 8-node graphs, each retaining Treasure, Rest, Elite and a reachable Boss.
- HTML IDs referenced by the application were cross-checked against `index.html`; no required IDs were missing.
- `npm install` could not complete in this environment (offline cache miss and registry request timeout), so the actual Vitest CLI and Vite production build were not run here. After `npm install` on your machine, run `npm run verify` for the full project checks.

## Next phase

**Phase 3 — Meta Progression and Biomes II–III** will add persistent meta currency/stash, secure-item rules, upgrade tracks, multi-biome checkpoint/death handling, new status effects and additional biome bosses.
