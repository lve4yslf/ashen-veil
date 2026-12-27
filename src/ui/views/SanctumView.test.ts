import { describe, expect, it } from 'vitest';
import { sortVaultItems } from './SanctumView';
import type { ItemInstance } from '../../core/types';

const item = (uid: string, rarity: ItemInstance['rarity'], itemLevel: number): ItemInstance => ({ uid, baseId: 'thornbite', rarity, itemLevel, affixIds: [] });

describe('Relic Vault filters and sorting', () => {
  const items = [item('old', 'common', 1), item('rare', 'rare', 2), item('new', 'uncommon', 3)];
  it('shows newest secured items first by default', () => {
    expect(sortVaultItems(items, 'all', 'newest').map((entry) => entry.uid)).toEqual(['new', 'rare', 'old']);
  });
  it('filters by rarity and sorts by item level', () => {
    expect(sortVaultItems(items, 'rare', 'item-level').map((entry) => entry.uid)).toEqual(['rare']);
    expect(sortVaultItems(items, 'all', 'item-level').map((entry) => entry.uid)).toEqual(['new', 'rare', 'old']);
  });
});
