import { describe, expect, it } from 'vitest';
import { createInitialState } from '../store/gameStore';
import {
  ACCOUNT_INVENTORY_CAPACITY, MAX_INVENTORY_CAPACITY, createDefaultMeta, getMetaInventoryCapacity,
  getMetaMagicFindBonus, getMetaStatBonuses, getMetaUpgradeCost, isValidMetaProgression,
  migrateMetaV1ToV2, normalizeMetaProgression, META_UPGRADES, isBiomeUnlocked, unlockNextBiome,
} from './metaProgression';

const testItem = (uid: string) => ({ uid, baseId: 'thornbite', rarity: 'rare' as const, itemLevel: 2, affixIds: ['of-ferocity'] });

describe('Persistent account profile v2', () => {
  it('creates a valid profile with only the Vanguard unlocked and 60 shared slots', () => {
    const meta = createDefaultMeta();
    expect(isValidMetaProgression(meta)).toBe(true);
    expect(meta.unlockedCharacterIds).toEqual(['ashen-vanguard']);
    expect(meta.activePartyIds).toEqual(['ashen-vanguard']);
    expect(getMetaInventoryCapacity(meta)).toBe(ACCOUNT_INVENTORY_CAPACITY);
  });

  it('unlocks six campaign biomes in sequence and opens endgame only after the final boss', () => {
    let meta = createDefaultMeta();
    expect(isBiomeUnlocked(meta, 1)).toBe(true);
    expect(isBiomeUnlocked(meta, 2)).toBe(false);
    for (let cleared = 1; cleared < 6; cleared += 1) {
      meta = unlockNextBiome(meta, cleared);
      expect(isBiomeUnlocked(meta, cleared + 1)).toBe(true);
      expect(meta.endgameUnlocked).not.toBe(true);
    }
    expect(meta.unlockedBiomeIndices).toEqual([1, 2, 3, 4, 5, 6]);
    expect(unlockNextBiome(meta, 6).endgameUnlocked).toBe(true);
    expect(isValidMetaProgression(unlockNextBiome(meta, 6))).toBe(true);
  });

  it('migrates v1 stash, prepared items and active-run inventory with UID de-duplication and secure refund', () => {
    const state = createInitialState(44001);
    const stashItem = testItem('legacy-stash-1');
    const preparedItem = testItem('legacy-prepared-1');
    const runItem = testItem('legacy-run-1');
    const legacyState = { ...state, run: { ...state.run, inventory: [stashItem, runItem], gold: 73, xp: 55 } };
    const legacy = {
      version: 1 as const,
      shards: 47,
      upgrades: { vitality: 1, force: 2, ward: 1, secure: 2, pack: 1 },
      stash: [stashItem],
      preparedItems: [stashItem, preparedItem],
      totalRuns: 8, totalRoomsCleared: 21, totalBossesDefeated: 2, totalDeaths: 3,
    };
    const migrated = migrateMetaV1ToV2(legacy, legacyState);
    expect(migrated.sharedInventory.map((item) => item.uid).sort()).toEqual(['legacy-prepared-1', 'legacy-run-1', 'legacy-stash-1'].sort());
    expect(new Set(migrated.sharedInventory.map((item) => item.uid)).size).toBe(3);
    expect(migrated.shards).toBe(99); // 47 + 20 + 32 refunded for two secure ranks.
    expect(migrated.gold).toBe(73);
    expect(migrated.characters['ashen-vanguard'].xp).toBe(55);
    expect(migrated.upgrades.fortune).toBe(0);
    expect(migrated.inventoryCapacity).toBe(75);
    expect(isValidMetaProgression(migrated)).toBe(true);
  });

  it('keeps the final biome unlocked when a legacy profile already has Rift depth', () => {
    const migrated = migrateMetaV1ToV2({
      version: 1, shards: 10, bestRiftDepth: 4, endgameUnlocked: false,
      upgrades: { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 },
      stash: [], preparedItems: [], totalRuns: 5, totalRoomsCleared: 20, totalBossesDefeated: 6, totalDeaths: 1,
    });
    expect(migrated.endgameUnlocked).toBe(true);
    expect(migrated.unlockedBiomeIndices).toContain(6);
    expect(isValidMetaProgression(migrated)).toBe(true);
  });

  it('preserves veteran unlocks and provides starter weapons when an old profile cleared three bosses', () => {
    const state = createInitialState(44002);
    const migrated = migrateMetaV1ToV2({ version: 1, shards: 0, upgrades: { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 }, stash: [], preparedItems: [], totalRuns: 6, totalRoomsCleared: 30, totalBossesDefeated: 3, totalDeaths: 1 }, state);
    expect(migrated.unlockedCharacterIds).toHaveLength(4);
    expect(migrated.activePartyIds).toHaveLength(4);
    expect(migrated.characters.veilstrider.equipment.weapon).not.toBeNull();
    expect(migrated.characters.thornweaver.equipment.weapon).not.toBeNull();
    expect(migrated.characters['hollow-heir'].equipment.weapon).not.toBeNull();
    expect(migrated.seenStoryEventIds).toHaveLength(3);
    expect(isValidMetaProgression(migrated)).toBe(true);
  });

  it('calculates permanent stats, fortune and pack capacity upgrades', () => {
    let meta = createDefaultMeta();
    meta = { ...meta, upgrades: { ...meta.upgrades, vitality: 2, force: 3, ward: 1, fortune: 2, pack: 4 }, inventoryCapacity: 120 };
    expect(getMetaStatBonuses(meta)).toEqual({ maxHp: 16, attack: 3, armor: 1 });
    expect(getMetaMagicFindBonus(meta)).toBeCloseTo(0.06);
    expect(getMetaInventoryCapacity(meta)).toBe(MAX_INVENTORY_CAPACITY);
    expect(META_UPGRADES.find((upgrade) => upgrade.id === 'pack')?.maxLevel).toBe(4);
  });

  it('keeps the full upgrade costs at the documented balance target', () => {
    expect(META_UPGRADES.reduce((total, upgrade) => total + upgrade.costs.reduce((sum, cost) => sum + cost, 0), 0)).toBe(743);
  });

  it('returns next rank costs and no cost at max rank', () => {
    expect(getMetaUpgradeCost('vitality', 0)).toBe(12);
    expect(getMetaUpgradeCost('fortune', 2)).toBe(48);
    expect(getMetaUpgradeCost('fortune', 3)).toBeNull();
  });

  it('validates shared inventory and rejects duplicate UIDs across inventory and equipment', () => {
    const item = testItem('global-uid');
    const valid = { ...createDefaultMeta(), sharedInventory: [item] };
    expect(isValidMetaProgression(valid)).toBe(true);
    const duplicate = {
      ...valid,
      characters: { ...valid.characters, 'ashen-vanguard': { ...valid.characters['ashen-vanguard'], equipment: { ...valid.characters['ashen-vanguard'].equipment, weapon: item } } },
    };
    expect(isValidMetaProgression(duplicate)).toBe(false);
  });

  it('rejects affixes above the item level in account storage', () => {
    const invalidItem = { ...testItem('invalid-tier-item'), itemLevel: 1, affixIds: ['of-havoc'] };
    expect(isValidMetaProgression({ ...createDefaultMeta(), sharedInventory: [invalidItem] })).toBe(false);
  });

  it('normalizes corrupted profile data to a safe new profile', () => {
    expect(normalizeMetaProgression({ version: 2, shards: -500 })).toEqual(createDefaultMeta());
  });
});
