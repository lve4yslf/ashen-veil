import { describe, expect, it } from 'vitest';
import { BIOME_DEFINITIONS, FINAL_BIOME_INDEX, getBiomeDefinition, STARTING_BIOME_INDEX } from './biomes';
import { ENEMY_DEFINITIONS } from './enemies';

describe('biome catalog', () => {
  it('provides a data-driven starting biome and reward progression', () => {
    const starting = getBiomeDefinition(STARTING_BIOME_INDEX);
    expect(starting.id).toBe('verdant-verge');
    expect(starting.minimumItemLevel).toBe(1);
    expect(starting.bossItemLevel).toBeGreaterThanOrEqual(starting.eliteItemLevel);
    expect(BIOME_DEFINITIONS).toHaveLength(6);
    expect(BIOME_DEFINITIONS.every((biome) => biome.combatContent.normalEnemyIds.length >= 2)).toBe(true);
  });

  it('ships distinct combat rosters, terrain themes and reward scaling for all six biomes', () => {
    expect(getBiomeDefinition(2)).toMatchObject({ id: 'iron-highlands', theme: 'iron', minimumItemLevel: 2 });
    expect(getBiomeDefinition(2).combatContent.bossEnemyId).toBe('ironColossus');
    expect(getBiomeDefinition(3)).toMatchObject({ id: 'drowned-hollows', theme: 'drowned', minimumItemLevel: 3 });
    expect(getBiomeDefinition(3).combatContent.bossEnemyId).toBe('bellBelow');
    expect(getBiomeDefinition(3).rewards.shards.boss).toBeGreaterThan(getBiomeDefinition(2).rewards.shards.boss);
    expect(getBiomeDefinition(2).xpRewards.boss).toBeGreaterThan(getBiomeDefinition(1).xpRewards.boss);
    expect(getBiomeDefinition(3).xpRewards.normal).toBeGreaterThan(getBiomeDefinition(2).xpRewards.normal);
  });


  it('registers three final frontiers with unique enemy rosters and rising item tiers', () => {
    for (const index of [4, 5, 6]) {
      const biome = getBiomeDefinition(index);
      expect(biome.minimumItemLevel).toBe(index);
      expect(biome.eliteItemLevel).toBeGreaterThanOrEqual(biome.minimumItemLevel);
      expect(biome.bossItemLevel).toBeGreaterThanOrEqual(biome.eliteItemLevel);
      expect(biome.combatContent.normalEnemyIds.length).toBeGreaterThanOrEqual(3);
      expect(ENEMY_DEFINITIONS[biome.combatContent.eliteEnemyId]?.tier).toBe('elite');
      expect(ENEMY_DEFINITIONS[biome.combatContent.bossEnemyId]?.tier).toBe('boss');
      for (const enemyId of biome.combatContent.normalEnemyIds) expect(ENEMY_DEFINITIONS[enemyId]?.tier).toBe('normal');
    }
    expect(getBiomeDefinition(4)).toMatchObject({ id: 'ember-crucible', theme: 'ember' });
    expect(getBiomeDefinition(5)).toMatchObject({ id: 'shattered-firmament', theme: 'astral' });
    expect(getBiomeDefinition(6)).toMatchObject({ id: 'veils-heart', theme: 'veil' });
    expect(FINAL_BIOME_INDEX).toBe(6);
  });

  it('rejects biome indices that are not configured', () => {
    expect(() => getBiomeDefinition(99)).toThrow(RangeError);
  });
});
