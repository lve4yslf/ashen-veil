# Phase 5 — Meta Progression

## Veil Sanctum profile

The Sanctum profile is stored separately from the active expedition. Clearing or replacing a run does not remove Veil Shards, permanent upgrades, the persistent stash, prepared relics, or lifetime records.

- **Veil Shards:** persistent currency awarded once when a room is cleared. Biome-specific shard and Gold rewards are configured in `src/data/biomes.ts`.
- **Permanent rites:** Vitality, Force, Ward, Secure Slots, and Pack Capacity.
- **Relic Vault:** holds up to 36 items that survive a failed expedition. Rarity filter and sorting by newest, rarity or item level are available.
- **Prepared Relics:** move up to three stored items into the next expedition's backpack.
- **Secure Slots:** one item per run by default; Veilbound Cache adds one slot per rank, up to four total.

## Biome I room rewards

| Room | Veil Shards | Gold |
|---|---:|---:|
| Combat | 4 | 12 |
| Elite | 12 | 35 |
| Treasure | 7 | 0 |
| Event | 3 | 0 |
| Rest | 2 | 0 |
| Boss | 40 | 100 |

The first clear of a room grants its reward once. Gold is temporary and is lost on expedition defeat. The combined cost to max all five rites is now **743 Veil Shards** (previously 875).

## Permanent rites

| Upgrade | Maximum rank | Effect per rank |
|---|---:|---|
| Rootbound Vitality | 5 | +8 maximum health |
| Tempered Force | 5 | +1 base attack |
| Ancient Ward | 5 | +1 base armor |
| Veilbound Cache | 3 | +1 secure item slot per expedition |
| Wayfarer's Harness | 4 | +1 backpack slot |

Each rank has an increasing shard cost configured in `src/meta/metaProgression.ts`.

## Secure and prepare flow

1. Collect an item into the expedition backpack.
2. After the encounter is over, open the pack and use **SECURE**. The store rejects secure requests while an encounter is active.
3. The item moves to the persistent Relic Vault; each secure action consumes one slot for that expedition.
4. At the main menu, open **The Veil Sanctum** and prepare up to three items from the vault.
5. Starting a new expedition moves the prepared items into the backpack exactly once.
6. On defeat, unsecured backpack items and temporary run Gold are lost; vault items and permanent progress remain.

## Rest-room merchant

The wandering merchant sells one guaranteed Rare item for **55 Gold** per Rest room. In Biome I its item level is at least 2, enabling Tier 2 affixes. The purchase consumes the room visit, just like resting or leaving.

## Save behavior

The active expedition continues to use the `active-run` IndexedDB key. Meta progression uses `meta-profile`. Both writes run through one serialized queue, so an older run snapshot cannot race a newer meta-profile update. `finishRunToMenu()` clears only the active run after victory; `pauseToMenu()` saves and preserves it for Continue. Exported JSON contains both the run and meta profile.
