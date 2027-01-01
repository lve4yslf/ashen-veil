import { describe, expect, it } from 'vitest';
import { CHARACTER_SPRITE_ATLASES, getAnimationColumn, getDirectionalRow, getSpriteFrame } from './SpriteAnimator';

describe('SpriteAnimator', () => {
  it('cycles walk frames at the configured rate', () => {
    expect(getAnimationColumn('walk', 0, 8, 4)).toBe(0);
    expect(getAnimationColumn('walk', 0.13, 8, 4)).toBe(1);
    expect(getAnimationColumn('walk', 0.51, 8, 4)).toBe(0);
  });
  it('keeps idle animation subtle with two frames', () => {
    expect(getAnimationColumn('idle', 0.1, 2, 4)).toBe(0);
    expect(getAnimationColumn('idle', 0.6, 2, 4)).toBe(1);
  });
  it('resolves four directional facings for the vanguard atlas', () => {
    expect(getDirectionalRow({ x: 0, y: 1 }).row).toBe(0);
    expect(getDirectionalRow({ x: 0, y: -1 }).row).toBe(1);
    expect(getDirectionalRow({ x: -1, y: 0 }).row).toBe(2);
    expect(getDirectionalRow({ x: 1, y: 0 })).toEqual({ row: 3, flipX: false });
  });
  it('uses valid row and source bounds for every authored sprite atlas', () => {
    expect(Object.keys(CHARACTER_SPRITE_ATLASES)).toHaveLength(4);
    const thornLeft = getSpriteFrame(CHARACTER_SPRITE_ATLASES.thornweaver!, 'skill', 0.2, { x: -1, y: 0 });
    expect(thornLeft.flipX).toBe(true);
    expect(getAnimationColumn('death', 1, 0, 4)).toBe(3);
    expect(CHARACTER_SPRITE_ATLASES['hollow-heir']?.src.endsWith('.svg')).toBe(true);
    for (const definition of Object.values(CHARACTER_SPRITE_ATLASES)) {
      if (!definition) continue;
      const frame = getSpriteFrame(definition, 'skill', 0.22, { x: 1, y: 0 });
      expect(frame.sx).toBeGreaterThanOrEqual(1);
      expect(frame.sy).toBeGreaterThanOrEqual(1);
      expect(frame.sx + frame.sw).toBeLessThanOrEqual(definition.frameWidth * definition.columns);
      expect(frame.sy + frame.sh).toBeLessThanOrEqual(definition.frameHeight * definition.rows);
    }
  });
});
