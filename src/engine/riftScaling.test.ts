import { describe, expect, it } from 'vitest';
import { getRiftEnemyArmorBonus, getRiftEnemyAttackMultiplier, getRiftEnemyHealthMultiplier, getRiftItemLevel, getRiftRewardMultiplier, getRiftXpMultiplier } from './riftScaling';

describe('Endless Rift scaling', () => {
  it('keeps depth one equal to campaign baseline', () => {
    expect(getRiftEnemyHealthMultiplier(1)).toBe(1);
    expect(getRiftEnemyAttackMultiplier(1)).toBe(1);
    expect(getRiftEnemyArmorBonus(1)).toBe(0);
    expect(getRiftRewardMultiplier(1)).toBe(1);
    expect(getRiftXpMultiplier(1)).toBe(1);
    expect(getRiftItemLevel(7, 1)).toBe(7);
  });

  it('scales enemy durability, attack and armor by depth', () => {
    expect(getRiftEnemyHealthMultiplier(5)).toBeCloseTo(1.64);
    expect(getRiftEnemyAttackMultiplier(5)).toBeCloseTo(1.3);
    expect(getRiftEnemyArmorBonus(5)).toBe(2);
  });

  it('increases item levels every two depths and caps them at twelve', () => {
    expect(getRiftItemLevel(7, 2)).toBe(7);
    expect(getRiftItemLevel(7, 3)).toBe(8);
    expect(getRiftItemLevel(7, 7)).toBe(10);
    expect(getRiftItemLevel(7, 13)).toBe(12);
    expect(getRiftItemLevel(7, 999)).toBe(12);
  });

  it('increases XP and currency rewards with sensible upper bounds', () => {
    expect(getRiftXpMultiplier(5)).toBeCloseTo(1.2);
    expect(getRiftXpMultiplier(100)).toBe(3);
    expect(getRiftRewardMultiplier(5)).toBeCloseTo(1.24);
    expect(getRiftRewardMultiplier(100)).toBe(2.5);
  });
});
