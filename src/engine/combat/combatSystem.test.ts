import { describe, expect, it } from 'vitest';
import { EMPTY_RESISTANCES } from '../../data/statuses';
import type { CombatState, Enemy, Player } from '../../core/types';
import { resolvePlayerAction } from './combatSystem';

const player: Player = {
  id: 'player', name: 'Wanderer', hp: 100, maxHp: 100, armor: 2, attack: 14,
  critChance: 0, critMultiplier: 1.5, resistances: EMPTY_RESISTANCES, statuses: [],
  position: { x: 0, y: 0 }, radius: 10, speed: 170, level: 1, guarding: false,
};
const enemy: Enemy = {
  id: 'enemy', definitionId: 'mossboundSentinel', name: 'Mossbound Sentinel', tier: 'normal',
  hp: 38, maxHp: 38, armor: 2, attack: 5, critChance: 0, critMultiplier: 1.5,
  resistances: EMPTY_RESISTANCES, statuses: [], position: { x: 1, y: 1 }, radius: 12,
};
const combat: CombatState = { enemyId: 'enemy', turn: 1, log: [], result: null };
const stableRng = { next: () => 0.5 };

describe('turn-based combat', () => {
  it('resolves a player action followed by an enemy action', () => {
    const result = resolvePlayerAction(player, enemy, combat, 'strike', stableRng);
    expect(result.enemy.hp).toBeLessThan(enemy.hp);
    expect(result.player.hp).toBeLessThan(player.hp);
    expect(result.combat.turn).toBe(2);
  });

  it('venom strike applies poison to the target', () => {
    const result = resolvePlayerAction(player, enemy, combat, 'venom-strike', stableRng);
    expect(result.enemy.statuses.some((status) => status.id === 'poison')).toBe(true);
  });

  it('guard reduces the next incoming enemy hit', () => {
    const guarded = resolvePlayerAction(player, enemy, combat, 'guard', stableRng);
    const unguarded = resolvePlayerAction(player, enemy, combat, 'strike', stableRng);
    expect(guarded.player.hp).toBeGreaterThan(unguarded.player.hp);
  });

  it('returns victory when the enemy is defeated', () => {
    const weakEnemy = { ...enemy, hp: 1 };
    const result = resolvePlayerAction(player, weakEnemy, combat, 'heavy-strike', stableRng);
    expect(result.combat.result).toBe('victory');
  });
});
