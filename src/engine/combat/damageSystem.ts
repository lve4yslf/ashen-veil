import type { Combatant } from '../../core/types';
import { getEffectiveArmor } from './statusSystem';

export interface RandomSource {
  next(): number;
}

export interface DamageResult<T extends Combatant> {
  readonly target: T;
  readonly damage: number;
  readonly critical: boolean;
}

export function calculateDamage<T extends Combatant>(
  attacker: Combatant,
  target: T,
  rng: RandomSource,
  multiplier = 1,
): DamageResult<T> {
  const variance = 0.9 + rng.next() * 0.2;
  const critical = rng.next() < attacker.critChance;
  const armor = getEffectiveArmor(target);
  const mitigation = armor / (armor + 50);
  const raw = attacker.attack * multiplier * variance * (critical ? attacker.critMultiplier : 1);
  const damage = Math.max(1, Math.floor(raw * (1 - mitigation)));
  return { target: { ...target, hp: Math.max(0, target.hp - damage) }, damage: Math.min(target.hp, damage), critical };
}

export function dealTrueDamage<T extends Combatant>(target: T, amount: number): DamageResult<T> {
  const damage = Math.max(0, Math.floor(amount));
  const actualDamage = Math.min(target.hp, damage);
  return { target: { ...target, hp: Math.max(0, target.hp - actualDamage) }, damage: actualDamage, critical: false };
}
