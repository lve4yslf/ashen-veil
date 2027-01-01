# Persistent Inventory & Story-based Party — v0.11.0

## Decisions and source of truth

- `MetaProgression` version 2 is authoritative for account assets and character progression. `RunState.inventory`, `RunState.equipment`, `RunState.gold` and `RunState.xp` remain compatibility mirrors so the existing UI/combat code does not need a risky one-shot rewrite.
- Inventory is shared account-wide (60 base slots; +15 per Pack rank; maximum 120). Every item UID is unique across the shared inventory and every character's equipment.
- Equipment belongs to a character. Replacing an equipped item returns the old item to the shared inventory; unequipping is blocked when the shared inventory is full.
- Claiming loot immediately makes it persistent. When the shared inventory is full, loot remains in `pendingLoot` and the player receives a capacity warning. Explicitly discarded items are removed permanently.
- Gold and all character XP/levels persist on defeat. Defeat only resets the expedition map to its biome/Rift checkpoint, clears the pending room loot and restores all active party members.
- New campaign and Rift expeditions carry the full shared inventory and each character's equipped gear; the old Prepared Relics flow is no longer used. A saved Boss victory remains Continue-able so an interrupted story-unlock dialogue can be completed after reload.

## Upgrade conversion

- `Veilbound Cache` (Secure slots) is replaced by `Fortune's Gaze`, providing +3% magic find per rank.
- Existing Secure ranks refund the exact old purchase costs: rank 1 = 20 Shards, rank 2 = 52 total, rank 3 = 100 total.
- `Wayfarer's Harness` adds 15 shared slots per rank: 60 / 75 / 90 / 105 / 120.

## Save migration v1 → v2

- The fallback profile key changes from `ashen-veil.meta.v1` to `ashen-veil.meta.v2`, while the v1 key remains readable for migration. IndexedDB `meta-profile` version 1 is also migrated.
- Migration merges old `stash`, `preparedItems` and the active run's `inventory`, de-duplicating by UID. The active run's equipment, level, XP, HP, statuses and Resonance move to the saved active character. Account Gold comes from the active run.
- Empty active-character weapon slots receive the character's basic starter weapon. If at least three Bosses were recorded, all four legacy characters remain unlocked and their unlock-story events are marked as seen. If an old run had a previously selected non-Vanguard character, that character is preserved as unlocked and its unlock event is marked seen.
- The existing save envelope/run schema remains version 2; the nested meta profile has its own `version: 2`. This avoids needlessly invalidating the existing active-run structure.

## Story unlocks

| Boss defeated | Story event | Character recruited |
|---|---|---|
| The Hollow Warden (Biome I) | `meet-veilstrider-b1` | Veilstrider |
| The Iron Colossus (Biome II) | `rescue-thornweaver-b2` | Thornweaver |
| The Bell Below (Biome III) | `awaken-hollow-heir-b3` | The Hollow Heir |

Story events are data-driven in `src/data/storyEvents.ts`. Completing the dialogue records the event as seen, grants its configured reward and adds the character to the party when a slot is available. New profiles begin with only Ashen Vanguard.

## Party and combat rules

- Tag/swap is used instead of simultaneous AI companions. Keys `1`–`4` and Party Dock buttons select the corresponding active-party slot.
- Manual swaps require an active, unpaused expedition, no pending story event, a living target, and no active swap cooldown. Cooldown is 1.2 seconds. Manual swaps preserve the world position.
- Automatic tag-out happens when the controlled character reaches 0 HP and another party member is alive. The incoming character gets a 1-second safety window. Defeat is only triggered when all active party members are down.
- Skill cooldowns are not reset by a tag swap; only transient target/guard/input state is cleared. Existing controller cooldowns remain shared during this first tag-team iteration (per-character cooldown persistence is a possible follow-up, not part of this specification).
- Active character XP gain is 100%; reserve members gain 50%. Rest rooms restore living members to full HP and fallen members to 50%, and clear statuses. Checkpoint reset restores all active members to full HP and clears statuses.

## Intentionally deferred

- No AI companions or simultaneous party combat.
- No per-character skill cooldown save model; cooldown timers remain in the current combat controller.
- No sale-for-Gold feature; inventory discard remains the existing removal action.
- No new character for Biomes IV–VI.

## Verification

- `tsc` strict application + test-source check was run with a temporary declaration shim for the missing Vitest type package.
- Runtime integration harness passed 17 checks covering default profile, v1 migration, Shard refund, starter gear migration, Rift flags, persistent loot, defeat retention, story unlock queue, tag swap, cooldown, equipment uniqueness, HP restore, XP split, Rest recovery and auto-defeat rules, Boss unlock sequencing and SaveManager JSON-import migration.
- Official Vitest and Vite build were not run in this environment because npm installation timed out. Run `npm install` then `npm run verify` on the development machine.
