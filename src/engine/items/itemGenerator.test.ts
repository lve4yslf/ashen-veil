import { describe, expect, it } from 'vitest';
import { SeededRng } from '../../core/rng';
import { AFFIXES, BASE_ITEMS } from '../../data/items';
import { rollItem, rollRoomRewards } from './itemGenerator';

describe('item generation', () => {
  it('rolls rarity affix counts independently from curse state', () => {
    const rng = new SeededRng(123456);
    const item = rollItem(rng, 1, 'rare', 1);
    expect(item.rarity).toBe('rare');
    expect(item.affixIds).toHaveLength(2);
    expect(new Set(item.affixIds).size).toBe(item.affixIds.length);
    expect(item.curseId).toBeTruthy();
  });

  it('does not add affixes to common items', () => {
    const item = rollItem(new SeededRng(42), 1, 'common', 0);
    expect(item.affixIds).toHaveLength(0);
    expect(item.curseId).toBeUndefined();
  });

  it('keeps rarity weights and affix constraints stable over a seeded sample', () => {
    const rng = new SeededRng(987654);
    const counts = { common: 0, uncommon: 0, rare: 0 };
    for (let index = 0; index < 2_000; index += 1) {
      const item = rollItem(rng, 1, undefined, 0.035);
      counts[item.rarity as keyof typeof counts] += 1;
      const base = BASE_ITEMS[item.baseId]!;
      expect(new Set(item.affixIds).size).toBe(item.affixIds.length);
      for (const id of item.affixIds) {
        const affix = AFFIXES.find((candidate) => candidate.id === id)!;
        expect(affix.allowedSlots).toContain(base.slot);
        expect(affix.minItemLevel).toBeLessThanOrEqual(item.itemLevel);
      }
    }
    expect(counts.common / 2_000).toBeGreaterThan(0.55);
    expect(counts.common / 2_000).toBeLessThan(0.65);
    expect(counts.uncommon / 2_000).toBeGreaterThan(0.25);
    expect(counts.uncommon / 2_000).toBeLessThan(0.35);
    expect(counts.rare / 2_000).toBeGreaterThan(0.05);
    expect(counts.rare / 2_000).toBeLessThan(0.15);
  });

  it('guarantees boss rewards at item level 2 so Tier 2 affixes can drop', () => {
    const rewards = rollRoomRewards(new SeededRng(9), 'boss', 'boss', 2, 1);
    expect(rewards.length).toBeGreaterThanOrEqual(1);
    expect(rewards[0]).toMatchObject({ rarity: 'rare', itemLevel: 2 });
    expect(AFFIXES.some((affix) => affix.tier === 2 && affix.minItemLevel <= rewards[0]!.itemLevel)).toBe(true);
  });

  it('raises elite item level while keeping the drop optional', () => {
    const samples = Array.from({ length: 40 }, (_, seed) => rollRoomRewards(new SeededRng(seed + 1), 'elite', 'elite', 2, 1)).flat();
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every((item) => item.itemLevel >= 2)).toBe(true);
  });
});


describe('biome item pools', () => {
  it('rolls equipment from the selected biome pool and respects Tier 3 affix levels', () => {
    for (const biomeIndex of [2, 3]) {
      const level = biomeIndex === 2 ? 2 : 4;
      const rng = new SeededRng(8100 + biomeIndex);
      for (let index = 0; index < 80; index += 1) {
        const item = rollItem(rng, level, 'epic', 0, biomeIndex);
        const base = BASE_ITEMS[item.baseId]!;
        expect(base.minBiome).toBeLessThanOrEqual(biomeIndex);
        expect(base.maxBiome).toBeGreaterThanOrEqual(biomeIndex);
        for (const affixId of item.affixIds) {
          const affix = AFFIXES.find((candidate) => candidate.id === affixId)!;
          expect(affix.minItemLevel).toBeLessThanOrEqual(item.itemLevel);
          expect(affix.allowedSlots).toContain(base.slot);
        }
      }
    }
  });

  it('offers Tier 3 affixes on high-level Drowned Hollows boss loot', () => {
    const drops = Array.from({ length: 80 }, (_, seed) => rollRoomRewards(new SeededRng(seed + 900), 'boss', 'boss', 4, 3)).flat();
    expect(drops.every((item) => item.itemLevel >= 4)).toBe(true);
    expect(drops.some((item) => item.affixIds.some((id) => AFFIXES.find((affix) => affix.id === id)?.tier === 3))).toBe(true);
  });
});


describe('final frontier item pools', () => {
  it('rolls biome-appropriate bases and permits Tier 4/5 affixes at the required item levels', () => {
    for (const biomeIndex of [4, 5, 6]) {
      const level = biomeIndex;
      const rng = new SeededRng(9100 + biomeIndex);
      const seen = new Set<string>();
      for (let index = 0; index < 180; index += 1) {
        const item = rollItem(rng, level, 'legendary', 0, biomeIndex);
        const base = BASE_ITEMS[item.baseId]!;
        expect(base.minBiome).toBeLessThanOrEqual(biomeIndex);
        expect(base.maxBiome).toBeGreaterThanOrEqual(biomeIndex);
        expect(item.itemLevel).toBe(level);
        seen.add(item.baseId);
      }
      expect(seen.size).toBeGreaterThan(1);
    }
    expect(AFFIXES.some((affix) => affix.tier === 4 && affix.minItemLevel === 5)).toBe(true);
    expect(AFFIXES.some((affix) => affix.tier === 5 && affix.minItemLevel === 6)).toBe(true);
    expect(AFFIXES.some((affix) => affix.tier === 6 && affix.minItemLevel === 8)).toBe(true);
    expect(AFFIXES.some((affix) => affix.tier === 7 && affix.minItemLevel === 10)).toBe(true);
  });
});
