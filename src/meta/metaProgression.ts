import type { CharacterId, CharacterProgress, EquipmentSlot, EquipmentState, GameState, ItemInstance } from '../core/types';
import { BIOME_DEFINITIONS, FINAL_BIOME_INDEX } from '../data/biomes';
import { CHARACTER_IDS, DEFAULT_CHARACTER_ID, STARTER_WEAPON_BY_CHARACTER, createCharacterPlayer, isCharacterId } from '../data/characters';
import { BASE_ITEMS } from '../data/items';
import { isValidItemInstance } from '../data/itemValidation';

export type MetaUpgradeId = 'vitality' | 'force' | 'ward' | 'fortune' | 'pack';

export interface MetaProgression {
  readonly version: 2;
  readonly shards: number;
  readonly gold: number;
  readonly unlockedBiomeIndices: readonly number[];
  readonly endgameUnlocked: boolean;
  readonly bestRiftDepth: number;
  readonly upgrades: Readonly<Record<MetaUpgradeId, number>>;
  /** Account-wide inventory. Equipment is stored separately on each character. */
  readonly sharedInventory: readonly ItemInstance[];
  readonly inventoryCapacity: number;
  readonly unlockedCharacterIds: readonly CharacterId[];
  readonly activePartyIds: readonly CharacterId[];
  readonly activeLeaderId: CharacterId;
  readonly characters: Readonly<Record<CharacterId, CharacterProgress>>;
  readonly seenStoryEventIds: readonly string[];
  readonly pendingStoryEventIds: readonly string[];
  readonly totalRuns: number;
  readonly totalRoomsCleared: number;
  readonly totalBossesDefeated: number;
  readonly totalDeaths: number;
}

export interface MetaProgressionV1 {
  readonly version: 1;
  readonly shards: number;
  readonly unlockedBiomeIndices?: readonly number[];
  readonly endgameUnlocked?: boolean;
  readonly bestRiftDepth?: number;
  readonly upgrades: Readonly<{ vitality: number; force: number; ward: number; secure: number; pack: number }>;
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

export const ACCOUNT_INVENTORY_CAPACITY = 60;
export const BASE_INVENTORY_CAPACITY = ACCOUNT_INVENTORY_CAPACITY;
export const MAX_INVENTORY_CAPACITY = 120;
export const INVENTORY_CAPACITY_PER_PACK_RANK = 15;
/** Legacy constants kept only for v1 migration and compatibility with older tests/tools. */
export const STASH_CAPACITY = 36;
export const PREPARED_CAPACITY = 3;
export const BASE_SECURE_SLOTS = 1;

const EMPTY_EQUIPMENT: EquipmentState = {
  weapon: null, armor: null, helm: null, gloves: null, boots: null, ring1: null, ring2: null, amulet: null,
};

export const META_UPGRADES: readonly MetaUpgradeDefinition[] = [
  { id: 'vitality', name: 'Rootbound Vitality', description: 'Permanently increase maximum health for every character.', maxLevel: 5, costs: [12, 20, 32, 40, 52], effect: (level) => `+${level * 8} maximum health` },
  { id: 'force', name: 'Tempered Force', description: 'Permanently increase base attack for every character.', maxLevel: 5, costs: [15, 25, 40, 50, 65], effect: (level) => `+${level} base attack` },
  { id: 'ward', name: 'Ancient Ward', description: 'Permanently increase base armor for every character.', maxLevel: 5, costs: [10, 20, 35, 45, 60], effect: (level) => `+${level} base armor` },
  { id: 'fortune', name: "Fortune's Gaze", description: 'Increase the chance of finding higher-rarity relics.', maxLevel: 3, costs: [20, 32, 48], effect: (level) => `+${level * 3}% magic find` },
  { id: 'pack', name: "Wayfarer's Harness", description: 'Expand the permanent shared inventory for every expedition.', maxLevel: 4, costs: [14, 24, 36, 48], effect: (level) => `${ACCOUNT_INVENTORY_CAPACITY + level * INVENTORY_CAPACITY_PER_PACK_RANK} shared slots` },
];

function createDefaultCharacterProgress(characterId: CharacterId): CharacterProgress {
  const base = createCharacterPlayer(characterId, { x: 0, y: 0 });
  const starterWeapon: ItemInstance | null = characterId === DEFAULT_CHARACTER_ID ? { uid: `starter-${characterId}`, baseId: STARTER_WEAPON_BY_CHARACTER[characterId], rarity: 'common', itemLevel: 1, affixIds: [] } : null;
  return {
    level: 1,
    xp: 0,
    equipment: { ...structuredClone(EMPTY_EQUIPMENT), weapon: starterWeapon },
    currentHp: base.maxHp,
    statuses: [],
    resonance: 0,
    specialUsedThisRoom: false,
  };
}

export function createDefaultMeta(): MetaProgression {
  const characters = Object.fromEntries(CHARACTER_IDS.map((id) => [id, createDefaultCharacterProgress(id)])) as Record<CharacterId, CharacterProgress>;
  return {
    version: 2,
    shards: 0,
    gold: 0,
    unlockedBiomeIndices: [1],
    endgameUnlocked: false,
    bestRiftDepth: 0,
    upgrades: { vitality: 0, force: 0, ward: 0, fortune: 0, pack: 0 },
    sharedInventory: [],
    inventoryCapacity: ACCOUNT_INVENTORY_CAPACITY,
    unlockedCharacterIds: [DEFAULT_CHARACTER_ID],
    activePartyIds: [DEFAULT_CHARACTER_ID],
    activeLeaderId: DEFAULT_CHARACTER_ID,
    characters,
    seenStoryEventIds: [],
    pendingStoryEventIds: [],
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
/** @deprecated Secure slots no longer exist in v2. */
export function getMetaSecureSlots(_meta: Readonly<MetaProgression>): number { return 0; }
export function getMetaInventoryCapacity(meta: Readonly<MetaProgression>): number {
  return Math.max(ACCOUNT_INVENTORY_CAPACITY, Math.min(MAX_INVENTORY_CAPACITY, Math.floor(meta.inventoryCapacity)));
}
export function getMetaStatBonuses(meta: Readonly<MetaProgression>): { maxHp: number; attack: number; armor: number } {
  return { maxHp: getMetaUpgradeLevel(meta, 'vitality') * 8, attack: getMetaUpgradeLevel(meta, 'force'), armor: getMetaUpgradeLevel(meta, 'ward') };
}
export function getMetaMagicFindBonus(meta: Readonly<MetaProgression>): number { return getMetaUpgradeLevel(meta, 'fortune') * 0.03; }

function validEquipment(value: unknown): value is EquipmentState {
  if (!value || typeof value !== 'object') return false;
  const slots: EquipmentSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring1', 'ring2', 'amulet'];
  if (!slots.every((slot) => slot in value)) return false;
  for (const slot of slots) {
    const item = (value as EquipmentState)[slot];
    if (item === null) continue;
    if (!isValidItemInstance(item)) return false;
    const itemSlot = BASE_ITEMS[item.baseId]?.slot;
    if (itemSlot !== (slot === 'ring1' || slot === 'ring2' ? 'ring' : slot)) return false;
  }
  return true;
}

function isValidCharacterProgress(value: unknown): value is CharacterProgress {
  if (!value || typeof value !== 'object') return false;
  const progress = value as Partial<CharacterProgress>;
  const finite = (number: unknown): number is number => typeof number === 'number' && Number.isFinite(number);
  return finite(progress.level) && Number.isInteger(progress.level) && progress.level >= 1 && progress.level <= 20 &&
    finite(progress.xp) && progress.xp >= 0 && finite(progress.currentHp) && progress.currentHp >= 0 &&
    validEquipment(progress.equipment) && Array.isArray(progress.statuses) && progress.statuses.every((status) => status && ['poison', 'bleed', 'corrosion', 'burn', 'stun'].includes(status.id) && finite(status.stacks) && status.stacks >= 0 && finite(status.duration) && status.duration >= 0) &&
    finite(progress.resonance) && progress.resonance >= 0 && progress.resonance <= 100 && typeof progress.specialUsedThisRoom === 'boolean';
}

export function isValidMetaProgression(value: unknown): value is MetaProgression {
  if (!value || typeof value !== 'object') return false;
  const meta = value as Partial<MetaProgression>;
  const finiteNonNegative = (candidate: unknown): candidate is number => typeof candidate === 'number' && Number.isFinite(candidate) && candidate >= 0;
  if (meta.version !== 2 || !finiteNonNegative(meta.shards) || !finiteNonNegative(meta.gold) || !meta.upgrades || typeof meta.upgrades !== 'object') return false;
  const ids: MetaUpgradeId[] = ['vitality', 'force', 'ward', 'fortune', 'pack'];
  if (!ids.every((id) => finiteNonNegative(meta.upgrades?.[id]) && Number.isInteger(meta.upgrades?.[id]) && meta.upgrades![id] <= getMetaUpgrade(id).maxLevel)) return false;
  if (!Array.isArray(meta.unlockedBiomeIndices) || meta.unlockedBiomeIndices.length < 1 || meta.unlockedBiomeIndices.length > BIOME_DEFINITIONS.length || !meta.unlockedBiomeIndices.every((index) => finiteNonNegative(index) && Number.isInteger(index) && index >= 1 && index <= FINAL_BIOME_INDEX) || !meta.unlockedBiomeIndices.includes(1)) return false;
  if (typeof meta.inventoryCapacity !== 'number' || !Number.isInteger(meta.inventoryCapacity) || meta.inventoryCapacity < ACCOUNT_INVENTORY_CAPACITY || meta.inventoryCapacity > MAX_INVENTORY_CAPACITY) return false;
  if (!Array.isArray(meta.sharedInventory) || meta.sharedInventory.length > meta.inventoryCapacity || !meta.sharedInventory.every(isValidItemInstance)) return false;
  if (!Array.isArray(meta.unlockedCharacterIds) || meta.unlockedCharacterIds.length < 1 || meta.unlockedCharacterIds.length > CHARACTER_IDS.length || !meta.unlockedCharacterIds.every(isCharacterId) || !meta.unlockedCharacterIds.includes(DEFAULT_CHARACTER_ID)) return false;
  if (!Array.isArray(meta.activePartyIds) || meta.activePartyIds.length < 1 || meta.activePartyIds.length > 4 || !meta.activePartyIds.every(isCharacterId) || !meta.activePartyIds.every((id) => meta.unlockedCharacterIds!.includes(id))) return false;
  if (new Set(meta.activePartyIds).size !== meta.activePartyIds.length || !meta.activePartyIds.includes(meta.activeLeaderId as CharacterId) || !meta.unlockedCharacterIds.includes(meta.activeLeaderId as CharacterId)) return false;
  if (!meta.characters || typeof meta.characters !== 'object' || !CHARACTER_IDS.every((id) => isValidCharacterProgress(meta.characters?.[id]))) return false;
  const itemIds: string[] = [...meta.sharedInventory.map((item) => item.uid)];
  for (const id of CHARACTER_IDS) itemIds.push(...Object.values(meta.characters[id].equipment).filter((item): item is ItemInstance => item !== null).map((item) => item.uid));
  if (new Set(itemIds).size !== itemIds.length) return false;
  if (!Array.isArray(meta.seenStoryEventIds) || !meta.seenStoryEventIds.every((id) => typeof id === 'string') || new Set(meta.seenStoryEventIds).size !== meta.seenStoryEventIds.length || !Array.isArray(meta.pendingStoryEventIds) || !meta.pendingStoryEventIds.every((id) => typeof id === 'string') || new Set(meta.pendingStoryEventIds).size !== meta.pendingStoryEventIds.length || meta.pendingStoryEventIds.some((id) => meta.seenStoryEventIds!.includes(id))) return false;
  if (meta.endgameUnlocked !== undefined && typeof meta.endgameUnlocked !== 'boolean') return false;
  if (!finiteNonNegative(meta.bestRiftDepth) || !Number.isInteger(meta.bestRiftDepth)) return false;
  if (meta.bestRiftDepth > 0 && meta.endgameUnlocked !== true) return false;
  if (meta.endgameUnlocked === true && !meta.unlockedBiomeIndices.includes(FINAL_BIOME_INDEX)) return false;
  return finiteNonNegative(meta.totalRuns) && Number.isInteger(meta.totalRuns) && finiteNonNegative(meta.totalRoomsCleared) && Number.isInteger(meta.totalRoomsCleared) &&
    finiteNonNegative(meta.totalBossesDefeated) && Number.isInteger(meta.totalBossesDefeated) && finiteNonNegative(meta.totalDeaths) && Number.isInteger(meta.totalDeaths);
}

function collectEquipmentItems(equipment: EquipmentState): ItemInstance[] { return Object.values(equipment).filter((item): item is ItemInstance => item !== null); }

/** Converts v1 stash/prepared/run assets into a single account inventory without duplicating UIDs. */
export function migrateMetaV1ToV2(legacyValue: unknown, legacyState?: GameState): MetaProgression {
  const defaults = createDefaultMeta();
  const legacy = legacyValue && typeof legacyValue === 'object' ? legacyValue as Partial<MetaProgressionV1> : undefined;
  const oldUpgrades = legacy?.upgrades ?? { vitality: 0, force: 0, ward: 0, secure: 0, pack: 0 };
  const secureRank = Math.max(0, Math.min(3, Math.floor(oldUpgrades.secure ?? 0)));
  const secureRefund = [20, 32, 48].slice(0, secureRank).reduce((sum, cost) => sum + cost, 0);
  const unlockedBiomeSet = new Set<number>([1, ...(Array.isArray(legacy?.unlockedBiomeIndices) ? legacy.unlockedBiomeIndices.filter((id) => Number.isInteger(id) && id >= 1 && id <= FINAL_BIOME_INDEX) : [])]);
  const migratedEndgameUnlocked = legacy?.endgameUnlocked === true || (legacy?.bestRiftDepth ?? 0) > 0;
  if (migratedEndgameUnlocked) unlockedBiomeSet.add(FINAL_BIOME_INDEX);
  const unlockedBiomes = [...unlockedBiomeSet].sort((a, b) => a - b);
  const savedCharacterId = legacyState && isCharacterId(legacyState.player.characterId) ? legacyState.player.characterId : DEFAULT_CHARACTER_ID;
  const activeId = savedCharacterId;
  const allUnlocked = (legacy?.totalBossesDefeated ?? 0) >= 3;
  const unlockedCharacterIds = allUnlocked ? [...CHARACTER_IDS] : [...new Set<CharacterId>([DEFAULT_CHARACTER_ID, activeId])];
  const activePartyIds = [...unlockedCharacterIds].slice(0, 4);
  const unlockEventByCharacter: Partial<Record<CharacterId, string>> = {
    veilstrider: 'meet-veilstrider-b1',
    thornweaver: 'rescue-thornweaver-b2',
    'hollow-heir': 'awaken-hollow-heir-b3',
  };
  const seenStoryEventIds = unlockedCharacterIds.flatMap((id) => unlockEventByCharacter[id] ? [unlockEventByCharacter[id]!] : []);
  const characters = { ...defaults.characters } as Record<CharacterId, CharacterProgress>;
  // Veteran profiles that already cleared the first three bosses keep their roster and receive a basic weapon for each recruit.
  for (const id of unlockedCharacterIds) {
    if (characters[id].equipment.weapon === null) {
      const starter: ItemInstance = { uid: `starter-${id}`, baseId: STARTER_WEAPON_BY_CHARACTER[id], rarity: 'common', itemLevel: 1, affixIds: [] };
      characters[id] = { ...characters[id], equipment: { ...characters[id].equipment, weapon: starter } };
    }
  }
  if (legacyState) {
    const level = Math.max(1, Math.min(20, Math.floor(legacyState.player.level || 1)));
    const xp = Math.max(0, Math.floor(legacyState.run.xp || 0));
    const oldEquipment = legacyState.run.equipment;
    const savedEquipment = structuredClone(oldEquipment);
    const migratedEquipment: EquipmentState = savedEquipment.weapon === null
      ? { ...savedEquipment, weapon: { uid: `starter-${activeId}`, baseId: STARTER_WEAPON_BY_CHARACTER[activeId], rarity: 'common', itemLevel: 1, affixIds: [] } }
      : savedEquipment;
    characters[activeId] = {
      ...characters[activeId], level, xp, equipment: migratedEquipment, currentHp: Math.max(0, legacyState.player.hp),
      statuses: structuredClone(legacyState.player.statuses ?? []), resonance: legacyState.player.resonance ?? 0, specialUsedThisRoom: legacyState.player.specialUsedThisRoom === true,
    };
  }
  const equippedUids = new Set(CHARACTER_IDS.flatMap((id) => collectEquipmentItems(characters[id].equipment).map((item) => item.uid)));
  const candidates = [ ...(legacy?.stash ?? []), ...(legacy?.preparedItems ?? []), ...(legacyState?.run.inventory ?? []) ];
  const sharedInventory: ItemInstance[] = [];
  const seen = new Set<string>(equippedUids);
  for (const item of candidates) {
    if (!isValidItemInstance(item) || seen.has(item.uid)) continue;
    seen.add(item.uid); sharedInventory.push(structuredClone(item));
  }
  const packRank = Math.max(0, Math.min(4, Math.floor(oldUpgrades.pack ?? 0)));
  const inventoryCapacity = Math.max(ACCOUNT_INVENTORY_CAPACITY + packRank * INVENTORY_CAPACITY_PER_PACK_RANK, Math.min(MAX_INVENTORY_CAPACITY, sharedInventory.length));
  return {
    ...defaults,
    shards: Math.max(0, Math.floor(legacy?.shards ?? 0)) + secureRefund,
    gold: Math.max(0, Math.floor(legacyState?.run.gold ?? 0)),
    unlockedBiomeIndices: unlockedBiomes,
    endgameUnlocked: migratedEndgameUnlocked,
    bestRiftDepth: legacy?.bestRiftDepth ?? 0,
    upgrades: {
      vitality: Math.max(0, Math.min(5, Math.floor(oldUpgrades.vitality ?? 0))),
      force: Math.max(0, Math.min(5, Math.floor(oldUpgrades.force ?? 0))),
      ward: Math.max(0, Math.min(5, Math.floor(oldUpgrades.ward ?? 0))),
      fortune: 0,
      pack: packRank,
    },
    sharedInventory,
    inventoryCapacity: Math.min(MAX_INVENTORY_CAPACITY, inventoryCapacity),
    unlockedCharacterIds,
    activePartyIds,
    activeLeaderId: activeId,
    characters,
    seenStoryEventIds,
    pendingStoryEventIds: [],
    totalRuns: Math.max(0, legacy?.totalRuns ?? 0),
    totalRoomsCleared: Math.max(0, legacy?.totalRoomsCleared ?? 0),
    totalBossesDefeated: Math.max(0, legacy?.totalBossesDefeated ?? 0),
    totalDeaths: Math.max(0, legacy?.totalDeaths ?? 0),
  };
}

export function normalizeMetaProgression(value: unknown): MetaProgression {
  if (isValidMetaProgression(value)) {
    const cloned = structuredClone(value);
    const activePartyIds = [...new Set(cloned.activePartyIds.filter((id) => cloned.unlockedCharacterIds.includes(id)))].slice(0, 4);
    return { ...cloned, unlockedBiomeIndices: [...new Set([1, ...cloned.unlockedBiomeIndices])].sort((a, b) => a - b), activePartyIds: activePartyIds.length ? activePartyIds : [DEFAULT_CHARACTER_ID], activeLeaderId: activePartyIds.includes(cloned.activeLeaderId) ? cloned.activeLeaderId : (activePartyIds[0] ?? DEFAULT_CHARACTER_ID) };
  }
  if (value && typeof value === 'object' && (value as { version?: unknown }).version === 1) return migrateMetaV1ToV2(value);
  return createDefaultMeta();
}

export function isBiomeUnlocked(meta: Readonly<MetaProgression>, biomeIndex: number): boolean {
  return biomeIndex === 1 || meta.unlockedBiomeIndices.includes(biomeIndex);
}
export function unlockNextBiome(meta: Readonly<MetaProgression>, clearedBiomeIndex: number): MetaProgression {
  if (clearedBiomeIndex >= FINAL_BIOME_INDEX) return { ...meta, endgameUnlocked: true };
  const nextIndex = clearedBiomeIndex + 1;
  if (nextIndex > BIOME_DEFINITIONS.length || isBiomeUnlocked(meta, nextIndex)) return { ...meta };
  return { ...meta, unlockedBiomeIndices: [...new Set([1, ...meta.unlockedBiomeIndices, nextIndex])].sort((a, b) => a - b) };
}
