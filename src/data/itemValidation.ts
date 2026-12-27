import type { ItemInstance } from '../core/types';
import { AFFIXES, BASE_ITEMS, CURSES } from './items';

/** One canonical validator for run inventory, equipment, prepared items and persistent stash. */
export function isValidItemInstance(value: unknown): value is ItemInstance {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<ItemInstance>;
  const base = typeof item.baseId === 'string' ? BASE_ITEMS[item.baseId] : undefined;
  const rarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  if (typeof item.uid !== 'string' || item.uid.length === 0 || !base) return false;
  if (typeof item.rarity !== 'string' || !rarities.includes(item.rarity)) return false;
  if (typeof item.itemLevel !== 'number' || !Number.isFinite(item.itemLevel) || item.itemLevel < 1 || !Number.isInteger(item.itemLevel)) return false;
  if (!Array.isArray(item.affixIds) || new Set(item.affixIds).size !== item.affixIds.length) return false;
  if (!item.affixIds.every((id) => typeof id === 'string' && AFFIXES.some((affix) =>
    affix.id === id && affix.allowedSlots.includes(base.slot) && affix.minItemLevel <= item.itemLevel!))) return false;
  return item.curseId === undefined || (typeof item.curseId === 'string' && CURSES.some((curse) => curse.id === item.curseId));
}
