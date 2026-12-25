import type { Enemy } from '../../core/types';
import { applyStatus } from './statusSystem';

export interface PoisonSpreadResult {
  readonly enemies: readonly Enemy[];
  readonly infectedIds: readonly string[];
}

/** A poison-killed enemy spreads half its remaining stacks to enemies within one neighboring tile. */
export function spreadPoisonOnDeath(
  defeated: Enemy,
  enemies: readonly Enemy[],
  tileSize: number,
): PoisonSpreadResult {
  const poisonStacks = defeated.statuses.find((status) => status.id === 'poison')?.stacks ?? 0;
  if (poisonStacks <= 0) return { enemies, infectedIds: [] };

  const spreadStacks = Math.ceil(poisonStacks / 2);
  const maxDistance = tileSize * 1.5;
  const infectedIds: string[] = [];
  const nextEnemies = enemies.map((enemy) => {
    if (enemy.id === defeated.id || enemy.hp <= 0) return enemy;
    const distance = Math.hypot(enemy.position.x - defeated.position.x, enemy.position.y - defeated.position.y);
    if (distance > maxDistance) return enemy;
    infectedIds.push(enemy.id);
    return applyStatus(enemy, 'poison', spreadStacks, 2, defeated.id);
  });

  return { enemies: nextEnemies, infectedIds };
}
