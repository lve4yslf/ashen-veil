import type { EquipmentState, ItemInstance } from '../../core/types';
import { AFFIXES, BASE_ITEMS, CURSES } from '../../data/items';

export interface ResolvedItemCombatEffects { cooldownReduction: number; statusStackBonus: number; resonanceGainMultiplier: number }

export function getItemCombatEffects(item: ItemInstance): ResolvedItemCombatEffects {
  const total: ResolvedItemCombatEffects = { cooldownReduction: 0, statusStackBonus: 0, resonanceGainMultiplier: 1 };
  for (const id of item.affixIds) {
    const affix = AFFIXES.find((entry) => entry.id === id);
    if (!affix?.combatEffects) continue;
    total.cooldownReduction += affix.combatEffects.cooldownReduction ?? 0;
    total.statusStackBonus += affix.combatEffects.statusStackBonus ?? 0;
    total.resonanceGainMultiplier += (affix.combatEffects.resonanceGainMultiplier ?? 1) - 1;
  }
  return total;
}

export function getEquipmentCombatEffects(equipment: EquipmentState): ResolvedItemCombatEffects {
  const total: ResolvedItemCombatEffects = { cooldownReduction: 0, statusStackBonus: 0, resonanceGainMultiplier: 1 };
  if (!equipment) return total;
  for (const item of Object.values(equipment)) {
    if (!item) continue;
    const effects = getItemCombatEffects(item);
    total.cooldownReduction += effects.cooldownReduction;
    total.statusStackBonus += effects.statusStackBonus;
    total.resonanceGainMultiplier += effects.resonanceGainMultiplier - 1;
  }
  total.cooldownReduction = Math.min(0.2, total.cooldownReduction);
  total.statusStackBonus = Math.min(2, Math.floor(total.statusStackBonus));
  total.resonanceGainMultiplier = Math.min(1.5, total.resonanceGainMultiplier);
  return total;
}

export function getItemSummary(item: ItemInstance): string[] {
  const base = BASE_ITEMS[item.baseId];
  if (!base) return ['Unknown base item'];
  const parts = [`${item.rarity.toUpperCase()} · ILVL ${item.itemLevel}`, ...base.baseStats.map((mod) => `${mod.stat} ${mod.value > 0 ? '+' : ''}${mod.value}`)];
  for (const id of item.affixIds) {
    const affix = AFFIXES.find((entry) => entry.id === id);
    if (!affix) continue;
    parts.push(`${affix.name}: ${affix.mods.map((mod) => `${mod.stat} ${mod.value > 0 ? '+' : ''}${mod.value}`).join(', ')}`);
    if (affix.combatEffects?.cooldownReduction) parts.push(`Cooldown −${Math.round(affix.combatEffects.cooldownReduction * 100)}%`);
    if (affix.combatEffects?.statusStackBonus) parts.push(`Status stacks +${affix.combatEffects.statusStackBonus}`);
    if (affix.combatEffects?.resonanceGainMultiplier) parts.push(`Resonance gain +${Math.round((affix.combatEffects.resonanceGainMultiplier - 1) * 100)}%`);
  }
  if (item.curseId) {
    const curse = CURSES.find((entry) => entry.id === item.curseId);
    if (curse) parts.push(`CURSE: ${curse.name} — ${curse.description}`);
  }
  return parts;
}
