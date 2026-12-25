import { describe, expect, it } from 'vitest';
import { EMPTY_RESISTANCES } from '../../data/statuses';
import type { Enemy } from '../../core/types';
import { applyStatus } from './statusSystem';
import { spreadPoisonOnDeath } from './poisonSpread';

const makeEnemy = (id: string, x: number): Enemy => ({
  id, definitionId: 'mossboundSentinel', tier: 'normal', name: id, hp: 30, maxHp: 30,
  armor: 1, attack: 5, critChance: 0, critMultiplier: 1.5, resistances: EMPTY_RESISTANCES,
  statuses: [], position: { x, y: 0 }, radius: 10,
});

describe('poison spread', () => {
  it('spreads half the remaining poison stacks to adjacent living enemies', () => {
    const defeated = applyStatus(makeEnemy('dead', 0), 'poison', 3, 3);
    const adjacent = makeEnemy('near', 32);
    const distant = makeEnemy('far', 160);
    const result = spreadPoisonOnDeath({ ...defeated, hp: 0 }, [defeated, adjacent, distant], 32);
    expect(result.infectedIds).toEqual(['near']);
    expect(result.enemies[1]?.statuses[0]?.stacks).toBe(2);
    expect(result.enemies[2]?.statuses).toHaveLength(0);
  });
});
