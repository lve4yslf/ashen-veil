import type { ItemInstance, StatId, StatMod } from '../../core/types';
import { AFFIXES, BASE_ITEMS, CURSES } from '../../data/items';

/** Shared item stat aggregation so inventory previews and effective combat stats cannot drift apart. */
export function getItemStatMods(item: ItemInstance): Partial<Record<StatId, number>> {
  const base = BASE_ITEMS[item.baseId];
  if (!base) return {};
  const totals: Partial<Record<StatId, number>> = {};
  const apply = (mods: readonly StatMod[]): void => {
    for (const mod of mods) totals[mod.stat] = (totals[mod.stat] ?? 0) + mod.value;
  };
  apply(base.baseStats);
  for (const affixId of item.affixIds) {
    const affix = AFFIXES.find((candidate) => candidate.id === affixId);
    if (affix) apply(affix.mods);
  }
  if (item.curseId) {
    const curse = CURSES.find((candidate) => candidate.id === item.curseId);
    if (curse) apply(curse.mods);
  }
  return totals;
}
