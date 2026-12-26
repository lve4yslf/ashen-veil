import type { ItemInstance, Rarity, RoomType } from '../../core/types';
import { SeededRng } from '../../core/rng';
import { AFFIXES, BASE_ITEMS, CURSES, type AffixDef } from '../../data/items';

export const BIOME_ONE_RARITY_WEIGHTS: Readonly<Record<Rarity, number>> = {
  common: 60, uncommon: 30, rare: 10, epic: 0, legendary: 0,
};
const AFFIX_COUNT: Readonly<Record<Rarity, number>> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
const ITEM_IDS = Object.keys(BASE_ITEMS);

export function rollRarity(rng: SeededRng): Rarity {
  const roll = rng.next() * 100;
  let cursor = 0;
  for (const rarity of Object.keys(BIOME_ONE_RARITY_WEIGHTS) as Rarity[]) {
    cursor += BIOME_ONE_RARITY_WEIGHTS[rarity];
    if (roll < cursor) return rarity;
  }
  return 'common';
}

export function rollItem(rng: SeededRng, itemLevel = 1, forceRarity?: Rarity, curseChance = 0.035): ItemInstance {
  const validBases = ITEM_IDS.map((id) => BASE_ITEMS[id]).filter((item): item is NonNullable<typeof item> => Boolean(item && item.minBiome <= 1 && item.maxBiome >= 1));
  const base = rng.pick(validBases);
  const rarity = forceRarity ?? rollRarity(rng);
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

export function rollRoomRewards(rng: SeededRng, roomType: RoomType, enemyTier?: 'normal' | 'elite' | 'boss'): ItemInstance[] {
  if (roomType === 'treasure') return [rollItem(rng, 1, undefined, 0.08), rollItem(rng, 1, undefined, 0.08)];
  if (roomType === 'boss') return [rollItem(rng, 1, 'rare', 0.12), rollItem(rng, 1, undefined, 0.12)];
  if (roomType === 'elite' || enemyTier === 'elite') return rng.next() < 0.7 ? [rollItem(rng, 1, undefined, 0.08)] : [];
  if (enemyTier === 'normal' && rng.next() < 0.15) return [rollItem(rng, 1, undefined, 0.035)];
  return [];
}
