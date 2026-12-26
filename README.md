# ASHEN VEIL — 2D Action Roguelike

**Phase 3: Real-time Action Combat**  
Version: `0.4.0`  
Stack: TypeScript · Vite · HTML5 Canvas 2D · IndexedDB · Vitest

Ashen Veil is a standalone browser game. It does not depend on or modify the WILDLANDS project.

## Phase 3 overview

Phase 3 replaces the previous turn-based encounter loop with real-time, top-down action combat. The player can move during a fight, aim, attack, dodge, use abilities and respond to enemy attack telegraphs. The playable vertical slice remains in **The Verdant Verge**.

### Real-time combat

- Movement is continuous and collision-aware. Enemies pursue the player and stop to prepare attacks when in range.
- Enemy attacks use a readable telegraph phase, a directional hit check and a recovery window. A player can move out of the attack sector or use dodge invulnerability to avoid a hit.
- Player attacks use range/arc checks and dash-segment checks as their hitbox rules. Enemy radius is used as the hurtbox allowance.
- Status effects tick in real time (once per second): Poison, Bleed and Burn deal damage over time; Corrosion reduces effective armor without changing base armor; Stun interrupts player movement/actions and enemy behavior.
- Killing enemies in combat or through a damage-over-time effect grants XP and rolls the room's item rewards. Poison-kill spread remains supported.

### Combat modes

Choose a mode in **Settings → Combat**. A mode change is applied between encounters, not while enemies are actively engaged.

| Mode | Aiming | Damage output |
|---|---|---:|
| Beginner | Automatically aims at the nearest living enemy in assistance range. The player still chooses when to attack or cast a skill. | 95% |
| Advanced | Free mouse aim; use `Tab` to cycle targets or right-click an enemy to select it. | 100% |

The 5% Beginner penalty affects player attack/skill damage only. It does not reduce movement, defense, dodge distance or cooldown recovery.

### Current playable skill kit

The current Phase 3 prototype uses one starter character, **The Wanderer**. Phase 4 will introduce the four distinct character archetypes and their own skill kits.

| Input | Skill | Function | Cooldown |
|---|---|---|---:|
| Left mouse | Ironwood Slash | Repeatable directional melee attack | 0.38 s attack interval |
| `Q` | Ashen Lunge | Dash forward, damage enemies along the path and apply Bleed | 4.5 s |
| `E` | Iron Vow | Brief guard; incoming damage is reduced | 7.5 s |
| `R` | Cinder Sweep | Wide frontal strike that applies Burn | 10 s |
| `Space` | Evade | Short movement burst with brief invulnerability | 1.15 s |
| `Tab` | Cycle target | Select the next nearby living enemy (Advanced) | — |
| Right mouse | Select target | Select an enemy under the cursor (Advanced) | — |

The skill timings and damage multipliers are prototype balance values and may change after playtesting.

### HUD, fonts and controls

- A compact action dock appears only during an encounter and shows the current target, its vitality, skill slots and cooldowns. Bosses also display a dedicated health bar.
- The Settings control is a small floating cog and does not reserve a right-side layout column. The game itself fills the browser viewport; browser fullscreen remains optional in Settings.
- Display headings use **Cinzel**, body copy uses **Inter**, and combat telemetry uses **IBM Plex Mono**. These fonts are requested from Google Fonts, with local fallback stacks so the game remains usable offline. Remote fonts require an internet connection to load.
- The optional Health, Character, FPS and Position HUD toggles remain hidden by default.

### Preserved from Phase 2

- Seeded 7–8 node route graph and Biome I rooms: Start, Combat, Treasure, Event, Rest, Elite and Boss.
- The Thornback Mauler elite and The Hollow Warden boss.
- Item rarities, affixes, independent curses, inventory, equipment, stat comparisons and loot decisions.
- IndexedDB autosave with localStorage fallback, Continue Run, JSON import/export and checkpoint reset.
- Original dark-fantasy UI assets in `public/assets/ui/`.
- Poison spread, status effects, armor calculation, seeded random state and room progression.

Player movement is also autosaved approximately every 2.5 seconds so a browser close does not require waiting for the next combat or room transition to persist the latest position.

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
| Left mouse (hold) | Basic attack |
| `Q` / `E` / `R` | Use three active skills during combat |
| `Space` | Dodge |
| `Tab` | Cycle target in Advanced mode |
| Right mouse | Select target in Advanced mode |
| `E` outside combat | Interact with Event/Rest room |
| `M` | Open/close route map |
| `I` | Open/close inventory |
| `R` outside combat | Reset to the room's spawn point (debug convenience) |
| `Esc` | Open/close Settings |
| Settings → Display mode | Request/exit browser fullscreen |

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
public/assets/ui/         Original dark-fantasy UI atlas and cropped art assets
src/
  core/                   Shared types and deterministic RNG
  data/                   Enemy, status, base item, affix and curse catalogs
  engine/
    combat/               Action controller, hit checks, damage, statuses and poison spread
    items/                Item rarity, affix and curse generation
    rooms/                Seeded room graph and graph validator
  input/                  Keyboard and mouse interaction
  render/                 Camera and Canvas renderer with combat telegraphs/effects
  save/                   IndexedDB + localStorage fallback + JSON backup
  store/                  Game state, real-time combat resolution, rooms, loot and equipment
  GameApp.ts              DOM UI and application orchestration
  main.ts                 Application entry point
  styles.css              Fullscreen, font stacks and dark-fantasy action HUD
```

## Architecture notes

1. The Canvas render loop calls `ActionCombatController.step()` to advance continuous player/enemy movement, cooldowns and enemy behavior.
2. `GameStore` remains the authority for health, status effects, loot, XP, equipment and run progression. Frame-level positions are applied without notifying UI subscribers every frame.
3. Attack hits are resolved through directional arcs and dash-segment geometry; walls remain handled by the existing tile collision system.
4. Enemy AI has Chase, Telegraph and Recover states. Red attack sectors communicate the incoming attack direction/range before damage resolves.
5. All combat randomness still uses the persisted seeded RNG. Enemy action timing is deterministic from the frame delta and their current state.
6. Status effects tick once per second in real time. Newly spread poison does not deal its first tick until the next status interval.
7. Autosave is performed on committed state transitions and at a throttled 2.5-second interval for continuous movement; saves are not written on every frame.

## Current prototype boundaries

- Only Biome I is playable.
- Phase 3 provides a single starter character and a prototype skill kit. Character selection, the four proposed archetypes, individual passives, weapon-specific skill modifications and the Hollow Heir's fourth Resonance skill belong to Phase 4.
- Enemy families currently share a readable chase/telegraph/recover behavior profile with tier-specific timing/range/damage. Distinct multi-pattern boss phases and ranged enemy archetypes are planned for later combat/content work.
- Sound design, full sprite-sheet animation, advanced hit-stop, damage popups, controller support and expanded accessibility options are not yet implemented.
- IndexedDB is browser-local storage, not cloud sync. Export the JSON backup before clearing site data or changing browser/device.
- Browser Fullscreen API can be declined by the browser or exited by the player.

## Verification performed for this handoff

- Strict TypeScript check of application source passed with `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`.
- All 11 TypeScript test files also passed strict type-checking using a temporary Vitest type declaration shim because the Vitest package itself could not be installed here.
- A compiled, local Node.js assertion harness executed 45 checks across the 11 test files; all 45 passed. This is a local compatibility harness, not the official Vitest runner.
- Static integration audit found 78 unique HTML IDs, no duplicate IDs, all 72 statically referenced GameApp element IDs present, and all six referenced UI icon assets present.
- A full `npm install` attempt timed out because the package registry could not be reached in this environment. Therefore, the official Vitest CLI and Vite production build were not run here. After `npm install` on your machine, run `npm run verify` for the official project checks.
- The browser UI was not exercised in a live browser session in this environment; please verify controls and layout locally after installation.

## Next phase

**Phase 4 — Character System** will add the four proposed playable archetypes (Ashen Vanguard, Veilstrider, Thornweaver and The Hollow Heir), their active skills/passives, character selection, and a first pass of weapon/skill synergies.
