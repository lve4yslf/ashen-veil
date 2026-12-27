import { describe, expect, it } from 'vitest';
import { getLevelFromTotalXp, getLevelProgress, totalXpRequiredForLevel, xpRequiredForNextLevel } from './levelProgression';

describe('run XP and level progression', () => {
  it('uses an increasing cumulative XP curve', () => {
    expect(totalXpRequiredForLevel(1)).toBe(0);
    expect(totalXpRequiredForLevel(2)).toBe(100);
    expect(totalXpRequiredForLevel(3)).toBe(255);
    expect(xpRequiredForNextLevel(3)).toBe(210);
  });

  it('derives levels and progress from total run XP', () => {
    expect(getLevelFromTotalXp(99)).toBe(1);
    expect(getLevelFromTotalXp(100)).toBe(2);
    expect(getLevelFromTotalXp(255)).toBe(3);
    expect(getLevelProgress(130, 2)).toMatchObject({ current: 30, required: 155, ratio: 30 / 155 });
  });
});
