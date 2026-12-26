# Character System — Phase 4

Phase 4 introduces four selectable playable characters. The current character is selected before a new expedition and is stored in the save state. Continuing a run always restores the character recorded in that save.

## Roster

| Character | Role | Passive | Core identity |
|---|---|---|---|
| Ashen Vanguard | Frontline / Balanced | Ironbound: 12% less incoming damage | Dash, guard, broad burning sweep |
| Veilstrider | Assassin / Mobility | Keen Edge: +5 percentage points of critical chance | Shadowstep, focused low-health strike, circular counter |
| Thornweaver | Ranged / Control | Briar's Gift: Poison and Stun from skills last one extra second | Piercing poison, root burst, thorn field |
| The Hollow Heir | Hybrid / High Complexity | Veil Resonance: successful hits build a special resource | Spectral line attack, blink, control pulse, Resonance detonation |

Character base stats differ. Equipment affixes are added on top of each character's base profile and therefore remain compatible with the existing item and inventory systems.

## Input map

| Input | Ashen Vanguard | Veilstrider | Thornweaver | The Hollow Heir |
|---|---|---|---|---|
| LMB | Ironwood Slash | Twin Edge | Thorn Bolt | Rift Tap |
| Q | Breakthrough | Shadowstep | Vine Needle | Fracture |
| E | Iron Vow | Marked Cut | Briar Snare | Echo Step |
| R | Cinder Sweep | Crescent Reversal | Verdant Rupture | Hollow Grasp |
| T | — | — | — | Veil Collapse |
| Space | Evade | Evade | Evade | Evade |

The three Q/E/R slots keep their position across the roster, but their symbols, tooltips and behavior change with the chosen character. The extra T slot is displayed only for Hollow Heir.

## Hollow Heir: Resonance

- Successful basic attacks grant 10 Resonance per hit.
- Successful Q, E and R hits grant 15, 12 and 22 Resonance per hit respectively.
- Hitting an already afflicted target grants a small additional amount.
- Resonance is capped at 100.
- T requires 100 Resonance, consumes the gauge, deals area damage and applies Corrosion.
- T can be used once per room. The `specialUsedThisRoom` flag is saved, then reset when the next room is entered.

The gauge and once-per-room flag live in the player save state; closing or reloading the browser does not restore a spent T skill.

## Character selection and saves

- The main menu contains four portrait cards. Selecting a card updates the new-expedition selection stored in localStorage.
- Continue Expedition ignores the current menu selection and restores the saved character.
- Starting a new expedition uses the menu selection.
- Legacy Phase 0–3 saves without a `characterId` are migrated to Ashen Vanguard. Missing Resonance fields default to 0 and the special-used flag defaults to false.
- Character identity is also written into the biome checkpoint so a checkpoint retry does not change the playable character.

## Implementation boundaries

- Character portrait art is stored in `public/assets/characters/` as four WebP files.
- Character definitions, base stats, passive descriptions, skill names, icons and menu copy are data-driven in `src/data/characters.ts`.
- Character-specific combat behavior is resolved by `ActionCombatController`.
- `CanvasRenderer` draws distinct silhouettes and palettes for each character using the existing Canvas 2D renderer.
- Equipment changes the shared combat stats but does not yet replace individual skill behavior. Weapon-specific modifiers and expanded character progression are future work.
