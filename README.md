# ASHEN VEIL — 2D Action Roguelike

**Phase 4: Character System**  
Version: `0.5.0`  
Stack: TypeScript · Vite · HTML5 Canvas 2D · IndexedDB · Vitest

Ashen Veil is a standalone browser game. It does not depend on or modify the WILDLANDS project.

## Phase 4 overview

Phase 4 adds four selectable vessels with different base stats, passives and real-time skill kits. Select a character from the main menu before beginning a new expedition. Existing Phase 2/3 progress remains intact, and older saves that do not contain a character identity are migrated to Ashen Vanguard.

### Playable roster

<details>
<summary>Ashen Vanguard — Frontline / Balanced</summary>

- **Stats:** 124 HP · 4 Armor · 12 Attack · 158 Move Speed.
- **Passive — Ironbound:** takes 12% less incoming damage.
- **Q — Breakthrough:** forward dash that hits enemies along its path and inflicts Bleed.
- **E — Iron Vow:** raises guard and reduces incoming damage for a short duration.
- **R — Cinder Sweep:** broad frontal sweep that applies Burn.
</details>

<details>
<summary>Veilstrider — Assassin / Mobility</summary>

- **Stats:** 90 HP · 1 Armor · 14 Attack · 194 Move Speed.
- **Passive — Keen Edge:** +5 percentage points of critical chance.
- **Q — Shadowstep:** long dash through enemies, applying Bleed.
- **E — Marked Cut:** precise strike; deals extra damage to a target below 40% health.
- **R — Crescent Reversal:** circular counter that hits nearby enemies.
</details>

<details>
<summary>Thornweaver — Ranged / Control</summary>

- **Stats:** 100 HP · 1 Armor · 13 Attack · 170 Move Speed.
- **Passive — Briar's Gift:** Poison and Stun applied by skills last one additional second.
- **Q — Vine Needle:** pierces a line of enemies and applies Poison.
- **E — Briar Snare:** bursts roots around the player and briefly Stuns nearby foes.
- **R — Verdant Rupture:** raises an area of thorns and applies stacked Poison.
</details>

<details>
<summary>The Hollow Heir — Hybrid / High Complexity</summary>

- **Stats:** 96 HP · 2 Armor · 13 Attack · 178 Move Speed.
- **Passive — Veil Resonance:** successful hits build a special resource.
- **Q — Fracture:** long spectral line attack that applies Corrosion.
- **E — Echo Step:** blink-dash with brief invulnerability.
- **R — Hollow Grasp:** disrupts nearby enemies with a burst of hollow force.
- **T — Veil Collapse:** requires 100 Resonance, consumes the gauge, deals area damage and applies Corrosion. Can be used once per room.
</details>

Character portraits are located in `public/assets/characters/`. The roster, passives, stats and ability descriptions are data-driven in `src/data/characters.ts`.

## Hollow Heir Resonance rules

- Basic attacks grant 10 Resonance per successful hit.
- Q, E and R hits grant 15, 12 and 22 Resonance per successful hit.
- Hitting an already afflicted target adds a small bonus.
- Resonance is capped at 100.
- T requires a full gauge and sets it to 0 after use.
- T can only be activated once per room. The used flag is part of the saved player state and resets on room entry.

## Real-time combat

Phase 3's turn-based combat was replaced by a continuous action controller. Player movement, attack timing, cooldowns, dodge invulnerability, enemy movement and enemy telegraphs all update in real time.

| Input | Action |
|---|---|
| `W A S D` / Arrow keys | Move |
| Left mouse (hold) | Basic attack |
| `Q` / `E` / `R` | Character-specific active skills |
| `T` | Hollow Heir's special skill only |
| `Space` | Dodge |
| `Tab` | Cycle target (Advanced) |
| Right mouse | Select target (Advanced) |
| `E` outside combat | Interact with Event/Rest room |
| `M` | Open/close route map |
| `I` | Open/close inventory |
| `R` outside combat | Reset to room spawn (debug convenience) |
| `Esc` | Open/close Settings |

### Combat modes

Choose a mode in **Settings → Combat**. Changing mode is restricted to between encounters.

| Mode | Aiming | Damage output |
|---|---|---:|
| Beginner | Automatically aims at the nearest living enemy in assistance range. The player still chooses when to attack or cast a skill. | 95% |
| Advanced | Free mouse aim; use `Tab` to cycle targets or right-click an enemy to select it. | 100% |

The 5% Beginner penalty affects player attack/skill damage only. It does not reduce movement, defense, dodge distance or cooldown recovery.

## Character selection and saves

- The main menu contains four selectable character portraits.
- The selected character is saved in localStorage for the next new expedition.
- Continue Expedition always restores the hero embedded in the saved run; changing the menu selection only affects the next new run.
- Character identity is recorded in the biome checkpoint, so retrying after defeat keeps the same character.
- Legacy saves without `characterId`, `resonance` or `specialUsedThisRoom` are migrated to Ashen Vanguard, 0 Resonance and an unused special.
- Equipment affixes are applied on top of each character's base stats.

## HUD, fonts and interface

- A compact action dock appears only during an encounter, showing the current target, vitality, cooldowns and character-specific skill symbols. Hollow Heir has a sixth T slot with a Resonance gauge.
- The Settings control remains a small floating cog. It does not reserve a right-side layout column.
- Display headings use **Cinzel**, body copy uses **Inter**, and combat telemetry uses **IBM Plex Mono**. Fonts are loaded from Google Fonts with local fallback stacks; remote fonts require an internet connection.
- Optional Health, Character, FPS and Position HUD toggles remain hidden by default.
- Character-specific Canvas silhouettes and colors reinforce the selected archetype in the playfield.

## Preserved from earlier phases

- Seeded 7–8 node route graph and Biome I rooms: Start, Combat, Treasure, Event, Rest, Elite and Boss.
- Thornback Mauler elite and The Hollow Warden boss.
- Item rarity, affixes, independent curses, inventory, equipment, stat comparisons and loot decisions.
- IndexedDB autosave with localStorage fallback, Continue Run, JSON import/export and checkpoint reset.
- Real-time statuses: Poison, Bleed, Corrosion, Burn and Stun; poison spread on poison kills.
- Beginner/Advanced combat modes, target selection, attack telegraphs, hit geometry, dodge and guard.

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
public/assets/characters/  Four character portrait WebP files
public/assets/ui/          Dark-fantasy frames, panels and icon assets
src/
  core/                    Shared types and deterministic RNG
  data/                    Character, enemy, status, item, affix and curse catalogs
  engine/combat/           Real-time action controller, hit checks, damage and statuses
  engine/items/            Item rarity, affix and curse generation
  engine/rooms/            Seeded room graph and validator
  input/                   Keyboard and mouse interaction
  render/                  Camera and Canvas renderer with character silhouettes
  save/                    IndexedDB, localStorage fallback and JSON backup
  store/                   Game state, rooms, loot, equipment and checkpoints
  GameApp.ts               DOM UI and app orchestration
  main.ts                  Application entry point
  styles.css               Fullscreen UI, font stacks, character selection and action HUD
```

## Architecture notes

1. The Canvas render loop calls `ActionCombatController.step()` to advance continuous movement, cooldowns and enemy behavior.
2. `GameStore` remains authoritative for health, statuses, loot, XP, equipment and run progression.
3. Character definitions are data-driven. `GameStore` calculates equipment stats from the selected character's base stat profile.
4. Q/E/R behavior branches on `Player.characterId`; the Hollow Heir T skill also checks the saved Resonance gauge and per-room usage flag.
5. The player identity, current Resonance and special-used state are serialized with the run. Checkpoint snapshots preserve the character identity.
6. Legacy saves without character fields are normalized when restored; the save format remains backward-compatible with Phase 0–3 version-2 envelopes.
7. Status effects tick once per second. Newly spread poison does not deal its first tick until the next status interval.
8. Autosave occurs on committed state transitions and on a throttled 2.5-second movement interval.

## Current prototype boundaries

- Only Biome I is playable.
- Character skill and stat balancing is a first-pass prototype and still needs playtesting.
- Equipment currently modifies shared combat stats; weapon-specific skill variants and talent trees are future work.
- Character silhouettes are drawn with Canvas primitives; full frame-by-frame character sprite sheets and advanced animation are not implemented yet.
- Enemy families share a readable chase/telegraph/recover behavior profile with tier-specific timing/range/damage. Distinct multi-pattern boss phases and ranged enemy archetypes are planned for later content work.
- Sound design, hit-stop, damage popups, controller support and expanded accessibility options remain future work.
- IndexedDB is browser-local storage, not cloud sync. Export a JSON backup before clearing site data or changing browser/device.
- Browser Fullscreen API can be declined by the browser or exited by the player.

## Verification performed for this handoff

- Strict TypeScript checking passed for application and test sources with `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters`.
- A compiled local Node.js compatibility harness executed 54 assertions across the test files; all passed. This is a local compatibility harness, not the official Vitest runner.
- Static HTML audit found no duplicate IDs and no missing statically referenced GameApp elements.
- All character portrait and CSS/UI asset references were checked; no missing paths were found.
- npm packages could not be installed in this environment. Therefore, official Vitest CLI and Vite production build were not run here. After `npm install` on your machine, run `npm run verify` for the official checks.
- The UI was not exercised in a live browser session in this environment; verify roster selection, mouse targeting and the six-slot Hollow Heir HUD locally.

## Next phase

**Phase 5 — Meta Progression** will add a persistent stash, meta currency, permanent upgrades, secure-item rules, death/biome persistence and the hub progression layer.
