import type { CharacterId, Vector2 } from '../../core/types';
import type { ActionSkillId } from './actionCombatController';

export type TargetPlacementSetting = 'smart' | 'cursor' | 'directional' | 'lock';
export type SkillPlacementKind = 'directional' | 'ground' | 'entity' | 'self';

export interface SkillTargetingSpec {
  readonly kind: SkillPlacementKind;
  readonly range: number;
  readonly radius: number;
}

export function getSkillTargetingSpec(characterId: CharacterId, skill: ActionSkillId, setting: TargetPlacementSetting = 'smart'): SkillTargetingSpec {
  const defaults: Record<CharacterId, Record<ActionSkillId, SkillTargetingSpec>> = {
    'ashen-vanguard': {
      q: { kind: 'directional', range: 118, radius: 23 },
      e: { kind: 'self', range: 0, radius: 23 },
      r: { kind: 'directional', range: 124, radius: 54 },
      t: { kind: 'self', range: 0, radius: 0 },
    },
    veilstrider: {
      q: { kind: 'directional', range: 150, radius: 20 },
      e: { kind: 'entity', range: 134, radius: 24 },
      r: { kind: 'self', range: 0, radius: 96 },
      t: { kind: 'self', range: 0, radius: 0 },
    },
    thornweaver: {
      q: { kind: 'directional', range: 190, radius: 11 },
      e: { kind: 'ground', range: 220, radius: 108 },
      r: { kind: 'ground', range: 245, radius: 116 },
      t: { kind: 'self', range: 0, radius: 0 },
    },
    'hollow-heir': {
      q: { kind: 'directional', range: 188, radius: 15 },
      e: { kind: 'directional', range: 124, radius: 18 },
      r: { kind: 'ground', range: 220, radius: 112 },
      t: { kind: 'ground', range: 250, radius: 166 },
    },
  };
  const base = defaults[characterId][skill];
  if (setting === 'smart' || base.kind === 'self' || (base.kind === 'directional' && skill === 'q')) return base;
  if (setting === 'cursor') return { ...base, kind: base.kind === 'entity' ? 'ground' : base.kind === 'directional' ? 'directional' : 'ground', radius: base.kind === 'entity' ? Math.max(base.radius, 58) : base.radius };
  if (setting === 'directional') return { ...base, kind: 'directional' };
  return { ...base, kind: 'entity' };
}

export function clampTargetToRange(origin: Vector2, requested: Vector2, maxRange: number): Vector2 {
  const dx = requested.x - origin.x;
  const dy = requested.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (maxRange <= 0 || distance <= maxRange || distance < 0.001) return { ...requested };
  const scale = maxRange / distance;
  return { x: origin.x + dx * scale, y: origin.y + dy * scale };
}

export function resolveSkillTargetPosition(
  origin: Vector2,
  cursorWorld: Vector2 | null | undefined,
  direction: Vector2,
  selectedTarget: Vector2 | null | undefined,
  spec: SkillTargetingSpec,
): Vector2 {
  if (spec.kind === 'self') return { ...origin };
  if (spec.kind === 'entity') return selectedTarget ? clampTargetToRange(origin, selectedTarget, spec.range) : cursorWorld ? clampTargetToRange(origin, cursorWorld, spec.range) : { ...origin };
  if (spec.kind === 'directional') return { x: origin.x + direction.x * spec.range, y: origin.y + direction.y * spec.range };
  return cursorWorld ? clampTargetToRange(origin, cursorWorld, spec.range) : { ...origin };
}
