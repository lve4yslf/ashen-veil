import { describe, expect, it } from 'vitest';
import { EMPTY_RESISTANCES } from '../../data/statuses';
import type { Combatant } from '../../core/types';
import { calculateDamage, dealTrueDamage } from './damageSystem';

const combatant = (id: string, overrides: Partial<Combatant> = {}): Combatant => ({
  id, name: id, hp: 100, maxHp: 100, armor: 0, attack: 10, critChance: 0,
  critMultiplier: 2, resistances: EMPTY_RESISTANCES, statuses: [], ...overrides,
});

const fixedRng = { next: () => 0.5 };

describe('damage system', () => {
  it('uses the armor mitigation formula', () => {
    const target = combatant('target', { armor: 50 });
    const result = calculateDamage(combatant('attacker'), target, fixedRng);
    expect(result.damage).toBe(5);
  });

  it('true damage bypasses armor', () => {
    const target = combatant('target', { armor: 999 });
    expect(dealTrueDamage(target, 12).damage).toBe(12);
  });

  it('cannot reduce health below zero', () => {
    expect(dealTrueDamage(combatant('target', { hp: 3 }), 12).target.hp).toBe(0);
  });
});
