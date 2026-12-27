import { describe, expect, it } from 'vitest';
import { isValidItemInstance } from './itemValidation';

describe('shared item instance validation', () => {
  it('accepts a valid item with an item-level-compatible affix', () => {
    expect(isValidItemInstance({ uid: 'a', baseId: 'thornbite', rarity: 'rare', itemLevel: 2, affixIds: ['of-havoc'] })).toBe(true);
  });

  it('rejects invalid bases, duplicate affixes and affixes above item level', () => {
    expect(isValidItemInstance({ uid: 'b', baseId: 'not-real', rarity: 'rare', itemLevel: 2, affixIds: [] })).toBe(false);
    expect(isValidItemInstance({ uid: 'c', baseId: 'thornbite', rarity: 'rare', itemLevel: 2, affixIds: ['of-ferocity', 'of-ferocity'] })).toBe(false);
    expect(isValidItemInstance({ uid: 'd', baseId: 'thornbite', rarity: 'rare', itemLevel: 1, affixIds: ['of-havoc'] })).toBe(false);
  });
});
