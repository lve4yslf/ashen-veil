/** XP is stored as a run-total. Each next level costs progressively more XP. */
export function xpRequiredForNextLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level));
  return 100 + (safeLevel - 1) * 55;
}

export function totalXpRequiredForLevel(targetLevel: number): number {
  const target = Math.max(1, Math.floor(targetLevel));
  let total = 0;
  for (let level = 1; level < target; level += 1) total += xpRequiredForNextLevel(level);
  return total;
}

export function getLevelFromTotalXp(totalXp: number, maxLevel = 20): number {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  while (level < maxLevel) {
    const required = xpRequiredForNextLevel(level);
    if (remaining < required) break;
    remaining -= required;
    level += 1;
  }
  return level;
}

export function getLevelProgress(totalXp: number, level: number): { current: number; required: number; ratio: number } {
  const currentLevelXp = totalXp - totalXpRequiredForLevel(level);
  const required = xpRequiredForNextLevel(level);
  const current = Math.max(0, Math.min(required, currentLevelXp));
  return { current, required, ratio: current / required };
}
