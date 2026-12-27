import type { ItemInstance } from '../core/types';
import { BIOME_DEFINITIONS, FINAL_BIOME_INDEX } from '../data/biomes';
import { isValidItemInstance } from '../data/itemValidation';

export type MetaUpgradeId = 'vitality' | 'force' | 'ward' | 'secure' | 'pack';

export interface MetaProgression {
  readonly version: 1;
  readonly shards: number;
  /** Optional for legacy profiles; missing unlock data means only Biome I is unlocked. */
  readonly unlockedBiomeIndices?: readonly number[];
  readonly endgameUnlocked?: boolean;
  readonly bestRiftDepth?: number;
  readonly upgrades: Readonly<Record<MetaUpgradeId, number>>;
  readonly stash: readonly ItemInstance[];
  readonly preparedItems: readonly ItemInstance[];
  readonly totalRuns: number;
  readonly totalRoomsCleared: number;
  readonly totalBossesDefeated: number;
  readonly totalDeaths: number;
}

export interface MetaUpgradeDefinition {
  readonly id: MetaUpgradeId;
  readonly name: string;
  readonly description: string;
  readonly maxLevel: number;
  readonly costs: readonly number[];
  readonly effect: (nextLevel: number) => string;
}

export const STASH_CAPACITY = 36;
export const PREPARED_CAPACITY = 3;
export const BASE_SECURE_SLOTS = 1;
export const BASE_INVENTORY_CAPACITY = 12;

export const META_UPGRADES: readonly MetaUpgradeDefinition[] = [
  { id: 'vitality', name: 'Rootbound Vitality', description: 'Permanently increase maximum health.', maxLevel: 5, costs: [12, 20, 32, 40, 52], effect: (level) => `+${level * 8} maximum health` },
  { id: 'force', name: 'Tempered Force', description: 'Permanently increase base attack.', maxLevel: 5, costs: [15, 25, 40, 50, 65], effect: (level) => `+${level} base attack` },
  { id: 'ward', name: 'Ancient Ward', description: 'Permanently increase base armor.', maxLevel: 5, costs: [10, 20, 35, 45, 60], effect: (level) => `+${level} base armor` },
  { id: 'secure', name: 'Veilbound Cache', description: 'Secure more carried relics during each expedition.', maxLevel: 3, costs: [20, 32, 48], effect: (level) => `${BASE_SECURE_SLOTS + level} secure slots per expedition` },
  { id: 'pack', name: 'Wayfarer’s Harness', description: 'Increase the number of items you can carry.', maxLevel: 4, costs: [14, 24, 36, 48], effect: (level) => `${BASE_INVENTORY_CAPACITY + level} carried slots` },
];

export function createDefaultMeta(): MetaProgression {
  return {
    version: 1,
    shards: 0,
    unlockedBiomeIndices: [1],
    endgameUnlocked: false,
    bestRiftDepth: 0,
    upgrades: { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 },
    stash: [],
    preparedItems: [],
    totalRuns: 0,
    totalRoomsCleared: 0,
    totalBossesDefeated: 0,
    totalDeaths: 0,
  };
}

export function getMetaUpgrade(id: MetaUpgradeId): MetaUpgradeDefinition {
  const definition = META_UPGRADES.find((upgrade) => upgrade.id === id);
  if (!definition) throw new Error(`Unknown meta upgrade: ${id}`);
  return definition;
}

export function getMetaUpgradeCost(id: MetaUpgradeId, currentLevel: number): number | null {
  const definition = getMetaUpgrade(id);
  return currentLevel >= definition.maxLevel ? null : (definition.costs[currentLevel] ?? null);
}

export function getMetaUpgradeLevel(meta: Readonly<MetaProgression>, id: MetaUpgradeId): number {
  return Math.max(0, Math.min(getMetaUpgrade(id).maxLevel, Math.floor(meta.upgrades[id] ?? 0)));
}

export function getMetaSecureSlots(meta: Readonly<MetaProgression>): number {
  return BASE_SECURE_SLOTS + getMetaUpgradeLevel(meta, 'secure');
}

export function getMetaInventoryCapacity(meta: Readonly<MetaProgression>): number {
  return BASE_INVENTORY_CAPACITY + getMetaUpgradeLevel(meta, 'pack');
}

export function getMetaStatBonuses(meta: Readonly<MetaProgression>): { maxHp: number; attack: number; armor: number } {
  return {
    maxHp: getMetaUpgradeLevel(meta, 'vitality') * 8,
    attack: getMetaUpgradeLevel(meta, 'force'),
    armor: getMetaUpgradeLevel(meta, 'ward'),
  };
}

export function isValidMetaProgression(value: unknown): value is MetaProgression {
  if (!value || typeof value !== 'object') return false;
  const meta = value as Partial<MetaProgression>;
  const finiteNonNegative = (candidate: unknown): candidate is number => typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0;
  if (meta.version !== 1 || !finiteNonNegative(meta.shards) || !meta.upgrades || typeof meta.upgrades !== 'object') return false;
  const ids: MetaUpgradeId[] = ['vitality', 'force', 'ward', 'secure', 'pack'];
  if (!ids.every((id) => finiteNonNegative(meta.upgrades?.[id]) && Number.isInteger(meta.upgrades?.[id]) && meta.upgrades![id] <= getMetaUpgrade(id).maxLevel)) return false;
  if (meta.unlockedBiomeIndices !== undefined && (!Array.isArray(meta.unlockedBiomeIndices) || meta.unlockedBiomeIndices.length < 1 || meta.unlockedBiomeIndices.length > BIOME_DEFINITIONS.length || !meta.unlockedBiomeIndices.every((index) => finiteNonNegative(index) && Number.isInteger(index) && index >= 1 && index <= FINAL_BIOME_INDEX) || !meta.unlockedBiomeIndices.includes(1))) return false;
  if (!Array.isArray(meta.stash) || meta.stash.length > STASH_CAPACITY || !meta.stash.every(isValidItemInstance)) return false;
  if (!Array.isArray(meta.preparedItems) || meta.preparedItems.length > PREPARED_CAPACITY || !meta.preparedItems.every(isValidItemInstance)) return false;
  const allIds = [...meta.stash, ...meta.preparedItems].map((item) => item.uid);
  if (new Set(allIds).size !== allIds.length) return false;
  if (meta.endgameUnlocked !== undefined && typeof meta.endgameUnlocked !== 'boolean') return false;
  if (meta.bestRiftDepth !== undefined && (!finiteNonNegative(meta.bestRiftDepth) || !Number.isInteger(meta.bestRiftDepth))) return false;
  if ((meta.bestRiftDepth ?? 0) > 0 && meta.endgameUnlocked !== true) return false;
  if (meta.endgameUnlocked === true && !(meta.unlockedBiomeIndices ?? []).includes(FINAL_BIOME_INDEX)) return false;
  return finiteNonNegative(meta.totalRuns) && Number.isInteger(meta.totalRuns) &&
    finiteNonNegative(meta.totalRoomsCleared) && Number.isInteger(meta.totalRoomsCleared) &&
    finiteNonNegative(meta.totalBossesDefeated) && Number.isInteger(meta.totalBossesDefeated) &&
    finiteNonNegative(meta.totalDeaths) && Number.isInteger(meta.totalDeaths);
}

export function normalizeMetaProgression(value: unknown): MetaProgression {
  if (isValidMetaProgression(value)) {
    const cloned = structuredClone(value);
    return {
      ...cloned,
      unlockedBiomeIndices: [...new Set([1, ...(cloned.unlockedBiomeIndices ?? [])])].sort((a, b) => a - b),
      endgameUnlocked: cloned.endgameUnlocked ?? false,
      bestRiftDepth: cloned.bestRiftDepth ?? 0,
    };
  }
  return createDefaultMeta();
}

export function isBiomeUnlocked(meta: Readonly<MetaProgression>, biomeIndex: number): boolean {
  return biomeIndex === 1 || (meta.unlockedBiomeIndices ?? [1]).includes(biomeIndex);
}

export function unlockNextBiome(meta: Readonly<MetaProgression>, clearedBiomeIndex: number): MetaProgression {
  if (clearedBiomeIndex >= FINAL_BIOME_INDEX) return { ...meta, endgameUnlocked: true };
  const nextIndex = clearedBiomeIndex + 1;
  if (nextIndex > BIOME_DEFINITIONS.length || isBiomeUnlocked(meta, nextIndex)) return { ...meta };
  return { ...meta, unlockedBiomeIndices: [...new Set([1, ...(meta.unlockedBiomeIndices ?? []), nextIndex])].sort((a, b) => a - b) };
}
