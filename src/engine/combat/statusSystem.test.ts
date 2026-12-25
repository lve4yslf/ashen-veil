import { describe, expect, it } from 'vitest';
import { EMPTY_RESISTANCES } from '../../data/statuses';
import type { Combatant } from '../../core/types';
import { applyStatus, getEffectiveArmor, tickStatuses } from './statusSystem';

const makeCombatant = (overrides: Partial<Combatant> = {}): Combatant => ({
  id: 'test', name: 'Test', hp: 50, maxHp: 50, armor: 9, attack: 6, critChance: 0,
  critMultiplier: 1.5, resistances: EMPTY_RESISTANCES, statuses: [], ...overrides,
});

describe('status system', () => {
  it('poison deals true damage and decays one stack per tick', () => {
    const poisoned = applyStatus(makeCombatant(), 'poison', 3, 4);
    const result = tickStatuses(poisoned);
    expect(result.combatant.hp).toBe(44);
    expect(result.combatant.statuses[0]?.stacks).toBe(2);
  });

  it('corrosion changes effective armor without mutating base armor', () => {
    const corroded = applyStatus(makeCombatant(), 'corrosion', 2, 1);
    expect(getEffectiveArmor(corroded)).toBe(3);
    const expired = tickStatuses(corroded).combatant;
    expect(expired.armor).toBe(9);
    expect(getEffectiveArmor(expired)).toBe(9);
  });

  it('resistance reduces applied stacks and full resistance blocks the effect', () => {
    const halfResistant = makeCombatant({ resistances: { ...EMPTY_RESISTANCES, poison: 0.5 } });
    expect(applyStatus(halfResistant, 'poison', 4, 3).statuses[0]?.stacks).toBe(2);
    const immune = makeCombatant({ resistances: { ...EMPTY_RESISTANCES, poison: 1 } });
    expect(applyStatus(immune, 'poison', 4, 3).statuses).toHaveLength(0);
  });
});
