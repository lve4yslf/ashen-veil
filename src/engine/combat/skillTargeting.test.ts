import { describe, expect, it } from 'vitest';
import { clampTargetToRange, getSkillTargetingSpec, resolveSkillTargetPosition } from './skillTargeting';

describe('skill targeting', () => {
  it('keeps character-specific placements in smart mode', () => {
    expect(getSkillTargetingSpec('thornweaver', 'e').kind).toBe('ground');
    expect(getSkillTargetingSpec('veilstrider', 'e').kind).toBe('entity');
    expect(getSkillTargetingSpec('ashen-vanguard', 'e').kind).toBe('self');
  });
  it('supports cursor and directional overrides without changing self skills', () => {
    expect(getSkillTargetingSpec('hollow-heir', 'r', 'cursor').kind).toBe('ground');
    expect(getSkillTargetingSpec('thornweaver', 'r', 'directional').kind).toBe('directional');
    expect(getSkillTargetingSpec('ashen-vanguard', 'e', 'cursor').kind).toBe('self');
  });
  it('clamps cursor placement to the skill radius', () => {
    expect(clampTargetToRange({ x: 0, y: 0 }, { x: 300, y: 400 }, 100)).toEqual({ x: 60, y: 80 });
  });
  it('resolves entity, cursor, self and directional positions', () => {
    const origin = { x: 10, y: 10 };
    expect(resolveSkillTargetPosition(origin, { x: 40, y: 10 }, { x: 0, y: 1 }, { x: 20, y: 10 }, { kind: 'entity', range: 100, radius: 10 })).toEqual({ x: 20, y: 10 });
    expect(resolveSkillTargetPosition(origin, { x: 40, y: 10 }, { x: 0, y: 1 }, null, { kind: 'ground', range: 100, radius: 10 })).toEqual({ x: 40, y: 10 });
    expect(resolveSkillTargetPosition(origin, { x: 40, y: 10 }, { x: 0, y: 1 }, null, { kind: 'self', range: 0, radius: 10 })).toEqual(origin);
    expect(resolveSkillTargetPosition(origin, null, { x: 0, y: 1 }, null, { kind: 'directional', range: 50, radius: 10 })).toEqual({ x: 10, y: 60 });
  });
});
