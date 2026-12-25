# ASHEN VEIL — 2D Roguelike

**Phase 1: Core Game Systems**  
Version: `0.2.0`  
Stack: TypeScript · Vite · HTML5 Canvas 2D · Vitest

Ashen Veil is a standalone browser game. It does not depend on or modify the WILDLANDS project.

## Phase 1 features

### Fullscreen-first interface

- The game world fills the complete browser viewport; no title bar, sidebars, footer, map legend or always-visible debug strip.
- Settings is the only persistent interface button.
- The Settings panel contains one **Game HUD** section with independent toggles for health bar, character name/level, FPS and map position.
- All HUD elements are hidden by default. Preferences are saved in `localStorage`.
- The game fills the browser viewport automatically. Browser fullscreen can be requested from Settings; browsers require a user gesture and may allow the player to exit fullscreen with `Esc`.

### Exploration

- Seeded demo chamber and Canvas 2D rendering.
- Keyboard movement: `WASD` or arrow keys.
- Camera follows the player and clamps to the room bounds.
- `R` resets the player position.
- `E` engages the nearest living enemy within interaction range.

### Turn-based combat

- Player actions: Strike, Heavy Strike, Venom Strike and Guard.
- Enemies choose moves from weighted, data-driven move definitions.
- Damage calculation includes variance, critical hits and armor mitigation.
- Guard reduces the next incoming direct hit.
- Combat stops exploration movement until the encounter is resolved.
- Victory returns to exploration. Defeat offers an encounter retry for this prototype.

### Status effects

| Status | Effect | Lifecycle |
|---|---|---|
| Poison | True damage | Deals damage, then loses one stack each affected turn |
| Bleed | True damage | Deals damage, then loses one stack each affected turn |
| Corrosion | Reduces effective armor | Does not mutate base armor; stacks decay and expire |
| Burn | True damage | Deals damage, then loses one stack each affected turn |
| Stun | Skips an action | Expires after its duration |

Resistance reduces the number of stacks applied. A resistance of `1` blocks the status entirely. Damage-over-time bypasses armor.

## Requirements

- Node.js 20.19+ or 22.12+ recommended.
- npm 10+.
- A modern browser with Canvas 2D and Fullscreen API support.

## Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Controls

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Move |
| `E` | Engage a nearby enemy |
| `1`–`4` | Choose the four combat actions in order |
| `R` | Reset player position outside combat |
| `Esc` | Open / close Settings |
| Settings button | Open Settings and request browser fullscreen |

Combat actions are selected from the encounter panel.

## Quality checks

```bash
npm run typecheck
npm test
npm run build
```

Or run all checks:

```bash
npm run verify
```

## Project structure

```text
src/
  core/
    rng.ts
    types.ts
  data/
    enemies.ts
    statuses.ts
  engine/
    map.ts
    playerMovement.ts
    combat/
      combatSystem.ts
      damageSystem.ts
      enemyAI.ts
      statusSystem.ts
      poisonSpread.ts
  input/
    InputManager.ts
  render/
    Camera.ts
    CanvasRenderer.ts
  store/
    gameStore.ts
  GameApp.ts
  main.ts
  styles.css
```

## Architecture notes

1. Combat calculations and status lifecycle are implemented as pure TypeScript systems.
2. Static enemy move definitions live in `src/data`; runtime combat state is held separately in `GameStore`.
3. `CanvasRenderer` only draws state. It does not decide combat outcomes.
4. Random combat rolls use the seeded RNG and store its state after each action.
5. Corrosion modifies effective armor through a derived calculation; it never permanently subtracts armor from the combatant.
6. Poison, bleed and burn deal true damage and are ticked at the end of the affected combatant's turn.
7. HUD display preferences are UI settings, not gameplay state.

## Current prototype boundaries

- Combat currently resolves one enemy encounter at a time.
- The demo room is still a fixed exploration room, not the final room-graph map generator.
- Inventory, loot, equipment, skill trees, biome progression, checkpoint saves and meta progression are not yet implemented.
- Enemy defeat/retry is a temporary Phase 1 loop; persistent run/death rules arrive with later progression and save phases.

## Next phase

**Phase 2 — Biome 1 Vertical Slice** will turn the systems prototype into a complete playable loop with room graph generation, room types, loot, item generation, inventory/equipment, a biome boss and local run saving.

## Verification performed for this handoff

- Strict TypeScript compilation of the application source passed with the locally available TypeScript compiler.
- All 21 source-level logic checks passed in a temporary Node test harness covering RNG, map generation, movement, damage, combat turns, status lifecycle and poison spread.
- The normal `npm test` (Vitest CLI) and `npm run build` (Vite production bundler) could not be run in this environment because npm dependency installation did not complete. Run `npm install` and then `npm run verify` on your machine to perform the full project checks.
