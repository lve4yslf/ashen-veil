import type { Combatant, Player } from '../../core/types';
import type { EnemyDefinition, EnemyMoveDefinition } from '../../data/enemies';
import type { RandomSource } from './damageSystem';
import { hasStatus } from './statusSystem';

export function chooseEnemyMove(
  definition: EnemyDefinition,
  target: Player,
  rng: RandomSource,
): EnemyMoveDefinition {
  const eligible = definition.moves.filter((move) => {
    if (move.condition === 'target-not-poisoned') return !hasStatus(target, 'poison');
    if (move.condition === 'target-low-health') return target.hp / target.maxHp <= 0.6;
    return true;
  });
  const pool = eligible.length > 0 ? eligible : definition.moves;
  const totalWeight = pool.reduce((sum, move) => sum + move.weight, 0);
  let roll = rng.next() * totalWeight;
  for (const move of pool) {
    roll -= move.weight;
    if (roll < 0) return move;
  }
  return pool[pool.length - 1] as EnemyMoveDefinition;
}

export function cloneCombatant<T extends Combatant>(combatant: T): T {
  return { ...combatant, statuses: combatant.statuses.map((status) => ({ ...status })) };
}
