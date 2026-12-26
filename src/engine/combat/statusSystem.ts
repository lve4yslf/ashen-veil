import { STATUS_DEFINITIONS } from '../../data/statuses';
import type { Combatant, StatusId, StatusInstance } from '../../core/types';

export interface StatusTickResult<T extends Combatant> {
  readonly combatant: T;
  readonly messages: readonly string[];
  readonly died: boolean;
  readonly damageByStatus: Readonly<Partial<Record<StatusId, number>>>;
}

export function applyStatus<T extends Combatant>(
  target: T,
  id: StatusId,
  stacks: number,
  duration: number,
  sourceId?: string,
): T {
  if (!Number.isFinite(stacks) || !Number.isFinite(duration) || stacks <= 0 || duration <= 0) return target;

  const resistance = Math.max(0, Math.min(1, target.resistances[id]));
  const resistedStacks = resistance >= 1 ? 0 : Math.max(1, Math.ceil(stacks * (1 - resistance)));
  if (resistedStacks <= 0) return target;

  const existing = target.statuses.find((status) => status.id === id);
  const nextStatus: StatusInstance = {
    id,
    stacks: Math.min(id === 'stun' ? 1 : 8, (existing?.stacks ?? 0) + resistedStacks),
    duration: Math.max(existing?.duration ?? 0, Math.floor(duration)),
    ...(sourceId ? { sourceId } : existing?.sourceId ? { sourceId: existing.sourceId } : {}),
  };
  const statuses = target.statuses.filter((status) => status.id !== id);
  statuses.push(nextStatus);
  return { ...target, statuses };
}

export function hasStatus(combatant: Combatant, id: StatusId): boolean {
  return combatant.statuses.some((status) => status.id === id && status.duration > 0 && status.stacks > 0);
}

export function getEffectiveArmor(combatant: Combatant): number {
  const corrosion = combatant.statuses.find((status) => status.id === 'corrosion')?.stacks ?? 0;
  return Math.max(0, combatant.armor - corrosion * STATUS_DEFINITIONS.corrosion.armorReductionPerStack);
}

/** Ticks damage-over-time, then decays stacks and duration. Damage bypasses armor. */
export function tickStatuses<T extends Combatant>(combatant: T): StatusTickResult<T> {
  let hp = combatant.hp;
  const messages: string[] = [];
  const nextStatuses: StatusInstance[] = [];
  const damageByStatus: Partial<Record<StatusId, number>> = {};

  for (const status of combatant.statuses) {
    const definition = STATUS_DEFINITIONS[status.id];
    const damage = definition.damagePerStack * status.stacks;
    if (damage > 0 && hp > 0) {
      const actualDamage = Math.min(hp, damage);
      hp -= actualDamage;
      damageByStatus[status.id] = (damageByStatus[status.id] ?? 0) + actualDamage;
      messages.push(`${definition.label} deals ${actualDamage} true damage to ${combatant.name}.`);
    }

    const nextStacks = Math.max(0, status.stacks - definition.stackDecayPerTick);
    const nextDuration = Math.max(0, status.duration - 1);
    if (nextStacks > 0 && nextDuration > 0) {
      nextStatuses.push({ ...status, stacks: nextStacks, duration: nextDuration });
    } else {
      messages.push(`${combatant.name} is no longer affected by ${definition.label.toLowerCase()}.`);
    }
  }

  const nextCombatant = { ...combatant, hp, statuses: nextStatuses } as T;
  return { combatant: nextCombatant, messages, died: hp <= 0, damageByStatus };
}

export function isActionBlocked(combatant: Combatant): boolean {
  return combatant.statuses.some((status) => STATUS_DEFINITIONS[status.id].blocksAction && status.duration > 0);
}
