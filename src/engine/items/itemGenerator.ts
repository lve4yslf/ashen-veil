import type { ItemInstance, Rarity, RoomType } from '../../core/types';
import { SeededRng } from '../../core/rng';
import { AFFIXES, BASE_ITEMS, CURSES, type AffixDef } from '../../data/items';
import { getBiomeDefinition } from '../../data/biomes';

export const BIOME_ONE_RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
  common: 60, uncommon: 30, rare: 10, epic: 0, legendary: 0,
};
const AFFIX_COUNT: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
const ITEM_IDS = Object.keys(BASE_ITEMS);

export function rollRarity(rng: SeededRng, biomeIndex = 1, magicFind = 0): Rarity {
  const base = getBiomeDefinition(biomeIndex).rarityWeights;
  const boost = Math.max(0, Math.min(0.5, magicFind));
  const weights = {
    common: Math.max(5, base.common * (1 - boost * 2)),
    uncommon: base.uncommon * (1 + boost * 0.7),
    rare: base.rare * (1 + boost * 1.6),
    epic: base.epic * (1 + boost * 2.2),
    legendary: base.legendary * (1 + boost * 3),
  };
  const total = Object.values(weights).reduce((sum, value) => sum + value, 0);
  const roll = rng.next() * total;
  let cursor = 0;
  for (const rarity of Object.keys(weights) as Rarity[]) {
    cursor += weights[rarity];
    if (roll < cursor) return rarity;
  }
  return 'common';
}

export function rollItem(rng: SeededRng, itemLevel = 1, forceRarity?: Rarity, curseChance = 0.035, biomeIndex = 1, magicFind = 0): ItemInstance {
  const validBases = ITEM_IDS.map((id) => BASE_ITEMS[id]).filter((item): item is NonNullable<typeof item> => Boolean(item && item.minBiome <= biomeIndex && item.maxBiome >= biomeIndex));
  const base = rng.pick(validBases);
  const rarity = forceRarity ?? rollRarity(rng, biomeIndex, magicFind);
  const allowed = AFFIXES.filter((affix) => affix.allowedSlots.includes(base.slot) && affix.minItemLevel <= itemLevel);
  const affixIds = chooseAffixes(rng, allowed, AFFIX_COUNT[rarity]);
  const curse = rng.next() < curseChance ? rng.pick(CURSES) : undefined;
  return {
    uid: `item-${rng.getState().toString(16)}-${rng.int(1000, 9999)}`,
    baseId: base.id,
    rarity,
    itemLevel,
    affixIds,
    ...(curse ? { curseId: curse.id } : {}),
  };
}

function chooseAffixes(rng: SeededRng, pool: readonly AffixDef[], count: number): string[] {
  const remaining = [...pool];
  const selected: string[] = [];
  while (selected.length < count && remaining.length > 0) {
    const totalWeight = remaining.reduce((sum, affix) => sum + affix.weight, 0);
    let roll = rng.next() * totalWeight;
    let index = 0;
    for (; index < remaining.length - 1; index += 1) {
      roll -= remaining[index]!.weight;
      if (roll < 0) break;
    }
    selected.push(remaining[index]!.id);
    remaining.splice(index, 1);
  }
  return selected;
}

export function rollRoomRewards(rng: SeededRng, roomType: RoomType, enemyTier?: 'normal' | 'elite' | 'boss', minimumItemLevel = 1, biomeIndex = 1, magicFind = 0): ItemInstance[] {
  if (roomType === 'treasure') return [rollItem(rng, Math.max(1, minimumItemLevel), undefined, 0.08, biomeIndex, magicFind), rollItem(rng, Math.max(1, minimumItemLevel), undefined, 0.08, biomeIndex, magicFind)];
  if (roomType === 'boss') { const level = Math.max(2, minimumItemLevel); return [rollItem(rng, level, 'rare', 0.12, biomeIndex, magicFind), rollItem(rng, level, undefined, 0.12, biomeIndex, magicFind)]; }
  if (roomType === 'elite' || enemyTier === 'elite') return rng.next() < 0.7 ? [rollItem(rng, Math.max(2, minimumItemLevel), undefined, 0.08, biomeIndex, magicFind)] : [];
  if (enemyTier === 'normal' && rng.next() < 0.15) return [rollItem(rng, Math.max(1, minimumItemLevel), undefined, 0.035, biomeIndex, magicFind)];
  return [];
}
