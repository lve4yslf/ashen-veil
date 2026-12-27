export function getRiftDepth(depth: number): number {
  return Number.isFinite(depth) ? Math.max(1, Math.floor(depth)) : 1;
}

export function getRiftEnemyHealthMultiplier(depth: number): number {
  return 1 + (getRiftDepth(depth) - 1) * 0.16;
}

export function getRiftEnemyAttackMultiplier(depth: number): number {
  return 1 + (getRiftDepth(depth) - 1) * 0.075;
}

export function getRiftEnemyArmorBonus(depth: number): number {
  return Math.floor((getRiftDepth(depth) - 1) * 0.6);
}

export function getRiftRewardMultiplier(depth: number): number {
  return 1 + Math.min(1.5, (getRiftDepth(depth) - 1) * 0.06);
}

export function getRiftXpMultiplier(depth: number): number {
  return 1 + Math.min(2, (getRiftDepth(depth) - 1) * 0.05);
}

export function getRiftItemLevel(baseItemLevel: number, depth: number): number {
  const base = Math.max(1, Math.floor(baseItemLevel));
  return Math.min(12, base + Math.floor((getRiftDepth(depth) - 1) / 2));
}
