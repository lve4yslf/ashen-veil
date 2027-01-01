# ASHEN VEIL — v0.11.0: Persistent Inventory & Story Party

A 2D top-down dark-fantasy action RPG built with TypeScript, Vite and Canvas 2D.

## v0.11.0 highlights

- **Persistent shared inventory:** account-wide capacity starts at 60 slots and can be upgraded to 120. Claimed items remain after defeat, checkpoint recovery and new expeditions.
- **Per-character equipment and progression:** every recruited character has their own equipment, level, XP, HP, statuses, Resonance and room-special state.
- **Persistent currency and XP:** Gold, XP and character levels are retained after defeat. The active character receives 100% XP; active reserves receive 50%.
- **Story recruits:** new profiles start with Ashen Vanguard. Veilstrider, Thornweaver and The Hollow Heir join after the first three biome Boss story events.
- **Tag-team party:** use keys `1`–`4` or the Party Dock to switch to a living party member. Manual swaps have a 1.2-second cooldown; automatic tag-out occurs when the active character is downed.
- **Checkpoint recovery:** defeat resets the current expedition route but preserves account items, equipment, Gold, XP and levels. The party returns revived and status-free.
- **Save migration:** legacy MetaProgression v1 stash, prepared relics and active-run assets are merged into v2, with duplicate item UIDs removed and old Secure-rank costs refunded as Veil Shards.

**Before updating:** use Export Save to make a backup. The first load migrates the old v1 meta profile to v2. `MetaProgression` v2 is authoritative; legacy `RunState.inventory/equipment/gold/xp` fields remain compatibility mirrors for existing systems.

## Campaign and Endgame

The six campaign biomes and Endless Rift from v0.9.0 remain available:

1. The Verdant Verge
2. The Iron Highlands
3. The Drowned Hollows
4. The Ember Crucible
5. The Shattered Firmament
6. The Veil's Heart

Defeating The Unwritten King unlocks the Endless Rift. Rift depth, enemy scaling, rewards and checkpoints continue to use seeded generation and persistent best-depth tracking.

## Persistent inventory rules

- Claimed loot is immediately moved into the account-wide shared inventory. If the inventory is full, the item stays in the room's pending loot until there is room.
- Every item UID is unique across the shared inventory and all character equipment.
- Each character owns their equipment. Replacing an equipped item returns the previous item to the shared inventory; unequipping is blocked if the shared inventory has no free slot.
- Items explicitly discarded by the player are removed permanently.
- Gold, character XP and levels persist after defeat. Unclaimed pending room loot is not guaranteed to persist if the room/run is reset.
- `Fortune's Gaze` replaces the old Secure-slot upgrade and increases magic find by 3% per rank. `Wayfarer's Harness` adds 15 shared inventory slots per rank (60 / 75 / 90 / 105 / 120).
- The old Prepared Relics and Secure actions are no longer part of the active gameplay loop.

## Story unlocks and party controls

| Boss defeated | Story event | Recruited character |
|---|---|---|
| The Hollow Warden (Biome I) | `meet-veilstrider-b1` | Veilstrider |
| The Iron Colossus (Biome II) | `rescue-thornweaver-b2` | Thornweaver |
| The Bell Below (Biome III) | `awaken-hollow-heir-b3` | The Hollow Heir |

After the dialogue is completed, the character joins the active party if a slot is available. There are no AI-controlled simultaneous companions in this release; party play uses tag/swap.

- `1`–`4`: switch to the corresponding active-party slot.
- Manual swap requires an active, unpaused expedition, a living target, no story dialogue and no active swap cooldown.
- The incoming character appears at the outgoing character's position. Skill cooldowns are not reset by switching.
- When the active character reaches 0 HP, the next living party member tags in and receives a short safety window. Defeat occurs only when all active party members are down.
- Rest rooms fully heal living members and revive fallen members at 50% HP; statuses are cleared.

## Run locally (Windows PowerShell)

Requirements: Node.js 20.19 or newer and npm.

```powershell
npm install
npm run verify
npm run dev
```

Open the local URL printed by Vite. To make a production build:

```powershell
npm run build
```

## Update an existing project

1. Export a save backup from the game.
2. Extract this ZIP and copy the contents of `ashen-veil-v0.11.0` into the existing project, overwriting source files.
3. Keep the existing `.git` folder and any personal `.env` files. Do not copy `node_modules` or `dist` from a previous build.
4. Run `npm install`, then `npm run verify`, then `npm run dev`.
5. After confirming the game works, commit the update with Git.

## Project structure

```text
public/assets/       Character portraits, sprite atlases, biome textures, UI and VFX
src/audio/           Procedural Web Audio SFX
src/core/            Shared types and seeded RNG
src/data/            Character, enemy, item, status, biome and story-event definitions
src/engine/          Movement, real-time combat, targeting, effects, items and maps
src/meta/            Persistent account profile, shared inventory and character progression
src/progression/     Run XP and level progression
src/render/          Canvas renderer, camera and sprite animation
src/save/            IndexedDB/localStorage save and v1→v2 migration
src/store/           Game state, campaign, party and Endless Rift actions
src/ui/views/        Inventory, Sanctum, HUD, Party Dock and Story Modal views
docs/                Design decisions, changelog, roadmap and migration notes
```

## Verification status for this delivered snapshot

- TypeScript strict check for application and test source: passed using the globally installed TypeScript compiler and a temporary declaration shim for Vitest types (the Vitest package itself is incomplete in this environment).
- Runtime integration harness: **17 checks passed**, covering default profile, legacy migration, Secure Shard refunds, starter gear, Rift flags, shared inventory, defeat retention, story unlock, party swaps/cooldown, per-character equipment, upgraded HP restoration, XP split, Boss progression, Rest recovery and all-party defeat.
- Static HTML/DOM and local asset-reference checks: passed; ZIP integrity check: passed.
- **Not run:** official Vitest CLI, Vite production build and browser gameplay regression. npm dependency installation timed out in the build environment and left incomplete `node_modules`. Run `npm install` and `npm run verify` on your development machine before pushing to GitHub.
