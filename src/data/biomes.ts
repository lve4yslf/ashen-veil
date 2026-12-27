import type { EnemyTier, Rarity, RoomType } from '../core/types';

export interface BiomeRewardProfile {
  readonly shards: Readonly<Record<RoomType, number>>;
  readonly gold: Readonly<Record<RoomType, number>>;
}

export interface BiomeCombatContent {
  readonly normalEnemyIds: readonly [string, string, ...string[]];
  readonly eliteEnemyId: string;
  readonly bossEnemyId: string;
}

export type BiomeTheme = 'verdant' | 'iron' | 'drowned';
export interface BiomeDefinition {
  readonly index: number;
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly checkpointLabel: string;
  readonly theme: BiomeTheme;
  readonly minimumItemLevel: number;
  readonly eliteItemLevel: number;
  readonly bossItemLevel: number;
  readonly rarityWeights: Readonly<Record<Rarity, number>>;
  readonly rewards: BiomeRewardProfile;
  readonly xpRewards: Readonly<Record<EnemyTier, number>>;
  readonly combatContent: BiomeCombatContent;
}

export const STARTING_BIOME_INDEX = 1;

export const BIOME_DEFINITIONS: readonly BiomeDefinition[] = [
  {
    index: 1, id: 'verdant-verge', name: 'The Verdant Verge', subtitle: 'Where the old forest remembers',
    description: 'A living woodland of mossbound stones, briar paths and hollow roots.', checkpointLabel: 'Verdant Verge checkpoint', theme: 'verdant',
    minimumItemLevel: 1, eliteItemLevel: 2, bossItemLevel: 2,
    rarityWeights: { common: 60, uncommon: 30, rare: 10, epic: 0, legendary: 0 },
    rewards: {
      shards: { start: 0, combat: 4, elite: 12, treasure: 7, event: 3, rest: 2, boss: 40 },
      gold: { start: 0, combat: 12, elite: 35, treasure: 0, event: 0, rest: 0, boss: 100 },
    },
    xpRewards: { normal: 24, elite: 70, boss: 180 },
    combatContent: { normalEnemyIds: ['mossboundSentinel', 'rotling', 'briarStalker'], eliteEnemyId: 'thornMauler', bossEnemyId: 'hollowWarden' },
  },
  {
    index: 2, id: 'iron-highlands', name: 'The Iron Highlands', subtitle: 'Where stone drinks the rain',
    description: 'A wind-scoured highland of rusted fortresses, iron-veined cliffs and living furnaces.', checkpointLabel: 'Iron Highlands checkpoint', theme: 'iron',
    minimumItemLevel: 2, eliteItemLevel: 3, bossItemLevel: 3,
    rarityWeights: { common: 48, uncommon: 32, rare: 15, epic: 5, legendary: 0 },
    rewards: {
      shards: { start: 0, combat: 5, elite: 15, treasure: 8, event: 4, rest: 2, boss: 50 },
      gold: { start: 0, combat: 16, elite: 42, treasure: 0, event: 0, rest: 0, boss: 125 },
    },
    xpRewards: { normal: 32, elite: 92, boss: 235 },
    combatContent: { normalEnemyIds: ['slagboundSentry', 'shardwingHarrier', 'giltveinBrute'], eliteEnemyId: 'ferrumRavager', bossEnemyId: 'ironColossus' },
  },
  {
    index: 3, id: 'drowned-hollows', name: 'The Drowned Hollows', subtitle: 'Where the Veil sinks below',
    description: 'A drowned basin of pale reeds, sunken chapels, black water and whispering bells.', checkpointLabel: 'Drowned Hollows checkpoint', theme: 'drowned',
    minimumItemLevel: 3, eliteItemLevel: 4, bossItemLevel: 4,
    rarityWeights: { common: 40, uncommon: 34, rare: 17, epic: 7, legendary: 2 },
    rewards: {
      shards: { start: 0, combat: 6, elite: 18, treasure: 9, event: 4, rest: 3, boss: 60 },
      gold: { start: 0, combat: 20, elite: 50, treasure: 0, event: 0, rest: 0, boss: 150 },
    },
    xpRewards: { normal: 40, elite: 118, boss: 295 },
    combatContent: { normalEnemyIds: ['drownedAcolyte', 'mireling', 'wispEel'], eliteEnemyId: 'chapelDredger', bossEnemyId: 'bellBelow' },
  },
];

export function getBiomeDefinition(index: number): BiomeDefinition {
  const biome = BIOME_DEFINITIONS.find((entry) => entry.index === index);
  if (!biome) throw new RangeError(`Biome ${index} is not configured yet.`);
  return biome;
}
