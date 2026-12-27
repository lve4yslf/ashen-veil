import { describe, expect, it } from 'vitest';
import { createDefaultMeta, getMetaInventoryCapacity, getMetaSecureSlots, getMetaStatBonuses, getMetaUpgradeCost, isValidMetaProgression, normalizeMetaProgression, META_UPGRADES, isBiomeUnlocked, unlockNextBiome } from './metaProgression';

const testItem = { uid: 'meta-test-relic', baseId: 'thornbite', rarity: 'rare' as const, itemLevel: 2, affixIds: ['of-ferocity'] };

describe('Veil Sanctum meta profile', () => {
  it('creates a valid profile with bounded default capacity', () => {
    const meta = createDefaultMeta();
    expect(isValidMetaProgression(meta)).toBe(true);
    expect(getMetaSecureSlots(meta)).toBe(1);
    expect(getMetaInventoryCapacity(meta)).toBe(12);
  });

  it('unlocks all six campaign biomes sequentially and opens endgame only after the final boss', () => {
    let meta = createDefaultMeta();
    expect(isBiomeUnlocked(meta, 1)).toBe(true);
    expect(isBiomeUnlocked(meta, 2)).toBe(false);
    for (let cleared = 1; cleared < 6; cleared += 1) {
      meta = unlockNextBiome(meta, cleared);
      expect(isBiomeUnlocked(meta, cleared + 1)).toBe(true);
      expect(meta.endgameUnlocked).not.toBe(true);
    }
    expect(meta.unlockedBiomeIndices).toEqual([1, 2, 3, 4, 5, 6]);
    expect(meta.endgameUnlocked).toBeFalsy();
    meta = unlockNextBiome(meta, 6);
    expect(meta.endgameUnlocked).toBe(true);
    expect(isValidMetaProgression(meta)).toBe(true);
    expect(unlockNextBiome(meta, 6).endgameUnlocked).toBe(true);
  });

  it('migrates legacy v1 profiles without losing Sanctum currency or relics', () => {
    const legacy = { ...createDefaultMeta(), shards: 47 } as Record<string, unknown>;
    delete legacy.unlockedBiomeIndices;
    const migrated = normalizeMetaProgression(legacy);
    expect(migrated.shards).toBe(47);
    expect(migrated.unlockedBiomeIndices).toEqual([1]);
  });

  it('calculates permanent stat, secure-slot and pack upgrades', () => {
    const meta = { ...createDefaultMeta(), upgrades: { vitality: 2, force: 3, ward: 1, secure: 2, pack: 4 } };
    expect(getMetaStatBonuses(meta)).toEqual({ maxHp: 16, attack: 3, armor: 1 });
    expect(getMetaSecureSlots(meta)).toBe(3);
    expect(getMetaInventoryCapacity(meta)).toBe(16);
  });

  it('keeps the complete rite cost within a more approachable full-clear target', () => {
    expect(META_UPGRADES.reduce((total, upgrade) => total + upgrade.costs.reduce((sum, cost) => sum + cost, 0), 0)).toBe(743);
  });

  it('returns the next rank cost and no cost at max rank', () => {
    expect(getMetaUpgradeCost('vitality', 0)).toBe(12);
    expect(getMetaUpgradeCost('secure', 2)).toBe(48);
    expect(getMetaUpgradeCost('secure', 3)).toBeNull();
  });

  it('validates stored and prepared items and rejects duplicate ids', () => {
    const valid = { ...createDefaultMeta(), stash: [testItem] };
    expect(isValidMetaProgression(valid)).toBe(true);
    expect(isValidMetaProgression({ ...valid, preparedItems: [testItem] })).toBe(false);
  });

  it('rejects affixes above an item level in persistent storage', () => {
    const invalidItem = { ...testItem, itemLevel: 1, affixIds: ['of-havoc'] };
    expect(isValidMetaProgression({ ...createDefaultMeta(), stash: [invalidItem] })).toBe(false);
  });

  it('normalizes corrupted profile data to a safe fresh profile', () => {
    expect(normalizeMetaProgression({ version: 1, shards: -500 })).toEqual(createDefaultMeta());
  });
});
