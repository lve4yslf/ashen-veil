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

export type BiomeTheme = 'verdant' | 'iron' | 'drowned' | 'ember' | 'astral' | 'veil';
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
  readonly roomLabels: Readonly<Partial<Record<RoomType, string>>>;
  readonly restTitle: string;
  readonly restAction: string;
  readonly eventTitle: string;
  readonly eventCopy: string;
  readonly blessingLabel: string;
  readonly treasureTitle: string;
  readonly treasureMessage: string;
  readonly bossRewardTitle: string;
}

export const STARTING_BIOME_INDEX = 1;
export const FINAL_BIOME_INDEX = 6;

export const BIOME_DEFINITIONS: readonly BiomeDefinition[] = [
  {
    index: 1, id: 'verdant-verge', name: 'The Verdant Verge', subtitle: 'Where the old forest remembers',
    description: 'A living woodland of mossbound stones, briar paths and hollow roots.', checkpointLabel: 'Verdant Verge checkpoint', theme: 'verdant',
    minimumItemLevel: 1, eliteItemLevel: 2, bossItemLevel: 2,
    rarityWeights: { common: 60, uncommon: 30, rare: 10, epic: 0, legendary: 0 },
    rewards: { shards: { start: 0, combat: 4, elite: 12, treasure: 7, event: 3, rest: 2, boss: 40 }, gold: { start: 0, combat: 12, elite: 35, treasure: 0, event: 0, rest: 0, boss: 100 } },
    xpRewards: { normal: 24, elite: 70, boss: 180 },
    combatContent: { normalEnemyIds: ['mossboundSentinel', 'rotling', 'briarStalker'], eliteEnemyId: 'thornMauler', bossEnemyId: 'hollowWarden' },
    roomLabels: { start: 'Sanctuary', combat: 'Hunt', elite: 'Elite', boss: 'Hollow Warden', rest: 'Rest' },
    restTitle: 'A Place to Breathe', restAction: 'REST BENEATH THE BOUGHS', eventTitle: 'The Briar’s Bargain', eventCopy: 'A voice stirs beneath the stones. Every gift asks something in return.', blessingLabel: 'ACCEPT THE MOSS BLESSING',
    treasureTitle: 'A Cache Beneath the Roots', treasureMessage: 'An untouched cache rests beneath the roots.', bossRewardTitle: 'The Warden’s Spoils',
  },
  {
    index: 2, id: 'iron-highlands', name: 'The Iron Highlands', subtitle: 'Where stone drinks the rain',
    description: 'A wind-scoured highland of rusted fortresses, iron-veined cliffs and living furnaces.', checkpointLabel: 'Iron Highlands checkpoint', theme: 'iron',
    minimumItemLevel: 2, eliteItemLevel: 3, bossItemLevel: 3,
    rarityWeights: { common: 48, uncommon: 32, rare: 15, epic: 5, legendary: 0 },
    rewards: { shards: { start: 0, combat: 5, elite: 15, treasure: 8, event: 4, rest: 2, boss: 50 }, gold: { start: 0, combat: 16, elite: 42, treasure: 0, event: 0, rest: 0, boss: 125 } },
    xpRewards: { normal: 32, elite: 92, boss: 235 },
    combatContent: { normalEnemyIds: ['slagboundSentry', 'shardwingHarrier', 'giltveinBrute'], eliteEnemyId: 'ferrumRavager', bossEnemyId: 'ironColossus' },
    roomLabels: { start: 'Highland Gate', combat: 'Raiders', elite: 'Iron Elite', boss: 'Iron Colossus', rest: 'Forge Camp' },
    restTitle: 'The Forge Camp', restAction: 'REST BY THE FORGE', eventTitle: 'The Furnace Bargain', eventCopy: 'A coal-lit voice offers strength in exchange for a price.', blessingLabel: 'ACCEPT THE FORGE EMBER',
    treasureTitle: 'A Cache in the Forge', treasureMessage: 'An untouched cache lies beneath the forge slag.', bossRewardTitle: 'The Colossus’s Spoils',
  },
  {
    index: 3, id: 'drowned-hollows', name: 'The Drowned Hollows', subtitle: 'Where the Veil sinks below',
    description: 'A drowned basin of pale reeds, sunken chapels, black water and whispering bells.', checkpointLabel: 'Drowned Hollows checkpoint', theme: 'drowned',
    minimumItemLevel: 3, eliteItemLevel: 4, bossItemLevel: 4,
    rarityWeights: { common: 40, uncommon: 34, rare: 17, epic: 7, legendary: 2 },
    rewards: { shards: { start: 0, combat: 6, elite: 18, treasure: 9, event: 4, rest: 3, boss: 60 }, gold: { start: 0, combat: 20, elite: 50, treasure: 0, event: 0, rest: 0, boss: 150 } },
    xpRewards: { normal: 40, elite: 118, boss: 295 },
    combatContent: { normalEnemyIds: ['drownedAcolyte', 'mireling', 'wispEel'], eliteEnemyId: 'chapelDredger', bossEnemyId: 'bellBelow' },
    roomLabels: { start: 'Flooded Steps', combat: 'Drowned', elite: 'Dredger', boss: 'Bell Below', rest: 'Dry Belfry' },
    restTitle: 'The Dry Belfry', restAction: 'REST AT THE DRY BELFRY', eventTitle: 'The Bell’s Promise', eventCopy: 'Something beneath the water offers a gift that should remain buried.', blessingLabel: 'ACCEPT THE BELL’S MERCY',
    treasureTitle: 'A Cache Beneath the Silt', treasureMessage: 'A sealed cache rests beneath the silt.', bossRewardTitle: 'The Bell’s Remains',
  },
  {
    index: 4, id: 'ember-crucible', name: 'The Ember Crucible', subtitle: 'Where the world is forged again',
    description: 'A volcanic foundry of black glass, ash storms and rivers of living fire.', checkpointLabel: 'Ember Crucible checkpoint', theme: 'ember',
    minimumItemLevel: 4, eliteItemLevel: 5, bossItemLevel: 5,
    rarityWeights: { common: 32, uncommon: 33, rare: 20, epic: 11, legendary: 4 },
    rewards: { shards: { start: 0, combat: 8, elite: 22, treasure: 12, event: 6, rest: 4, boss: 80 }, gold: { start: 0, combat: 26, elite: 65, treasure: 0, event: 0, rest: 0, boss: 210 } },
    xpRewards: { normal: 55, elite: 160, boss: 380 },
    combatContent: { normalEnemyIds: ['ashwroughtReaver', 'cinderHound', 'emberOracle'], eliteEnemyId: 'furnaceMarshal', bossEnemyId: 'pyreheartMonarch' },
    roomLabels: { start: 'Cinder Gate', combat: 'Ash Legion', elite: 'Furnace Guard', boss: 'Pyreheart Monarch', rest: 'Obsidian Refuge' },
    restTitle: 'The Obsidian Refuge', restAction: 'REST BY THE COLD ANVIL', eventTitle: 'The Furnace That Remembers', eventCopy: 'A buried furnace offers to temper your strength, but it remembers every sacrifice.', blessingLabel: 'ACCEPT THE LAST EMBER',
    treasureTitle: 'A Hoard Beneath the Caldera', treasureMessage: 'A sealed hoard glows beneath the cooled slag.', bossRewardTitle: 'The Monarch’s Cinders',
  },
  {
    index: 5, id: 'shattered-firmament', name: 'The Shattered Firmament', subtitle: 'Where the stars broke their chains',
    description: 'A fractured sky-realm of floating stone, star-forged halls and hungry rifts.', checkpointLabel: 'Shattered Firmament checkpoint', theme: 'astral',
    minimumItemLevel: 5, eliteItemLevel: 6, bossItemLevel: 6,
    rarityWeights: { common: 25, uncommon: 32, rare: 22, epic: 15, legendary: 6 },
    rewards: { shards: { start: 0, combat: 10, elite: 27, treasure: 14, event: 7, rest: 4, boss: 100 }, gold: { start: 0, combat: 32, elite: 82, treasure: 0, event: 0, rest: 0, boss: 260 } },
    xpRewards: { normal: 68, elite: 195, boss: 470 },
    combatContent: { normalEnemyIds: ['starboundLancer', 'prismMimic', 'voidMoth'], eliteEnemyId: 'astralHarvester', bossEnemyId: 'astralRegent' },
    roomLabels: { start: 'Fallen Observatory', combat: 'Starless', elite: 'Rift Hunter', boss: 'Astral Regent', rest: 'Wayfarer’s Perch' },
    restTitle: 'The Wayfarer’s Perch', restAction: 'REST AT THE OBSERVATORY', eventTitle: 'A Star Without a Name', eventCopy: 'A silent constellation rearranges itself and asks what memory you will surrender.', blessingLabel: 'ACCEPT THE STARFALL',
    treasureTitle: 'A Reliquary Among the Stars', treasureMessage: 'A star-forged reliquary drifts between broken stones.', bossRewardTitle: 'The Regent’s Constellation',
  },
  {
    index: 6, id: 'veils-heart', name: 'The Veil’s Heart', subtitle: 'Where every path ends and begins',
    description: 'The wound behind creation: a silent realm of fractured memories, null stone and living echoes.', checkpointLabel: 'Veil’s Heart checkpoint', theme: 'veil',
    minimumItemLevel: 6, eliteItemLevel: 7, bossItemLevel: 7,
    rarityWeights: { common: 18, uncommon: 28, rare: 25, epic: 18, legendary: 11 },
    rewards: { shards: { start: 0, combat: 12, elite: 32, treasure: 16, event: 9, rest: 5, boss: 120 }, gold: { start: 0, combat: 40, elite: 105, treasure: 0, event: 0, rest: 0, boss: 340 } },
    xpRewards: { normal: 82, elite: 235, boss: 620 },
    combatContent: { normalEnemyIds: ['veilSentinel', 'echoWraith', 'nullDevourer'], eliteEnemyId: 'fracturedHerald', bossEnemyId: 'unwrittenKing' },
    roomLabels: { start: 'The Wound', combat: 'Memory Echoes', elite: 'Herald', boss: 'The Unwritten King', rest: 'Stillpoint' },
    restTitle: 'The Stillpoint', restAction: 'REST AT THE STILLPOINT', eventTitle: 'The Name You Left Behind', eventCopy: 'The Veil speaks in a voice you almost remember. Its offer has no shadow.', blessingLabel: 'ACCEPT THE SILENCE',
    treasureTitle: 'A Memory Outside Time', treasureMessage: 'A relic waits in the space where the world forgot itself.', bossRewardTitle: 'The King’s Last Testament',
  },
];

export function getBiomeDefinition(index: number): BiomeDefinition {
  const biome = BIOME_DEFINITIONS.find((entry) => entry.index === index);
  if (!biome) throw new RangeError(`Biome ${index} is not configured yet.`);
  return biome;
}
