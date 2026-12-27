import { describe, expect, it } from 'vitest';
import { BIOME_DEFINITIONS } from './biomes';
import { ENEMY_DEFINITIONS } from './enemies';

describe('biome enemy catalogs', () => {
  it('resolves every biome enemy reference to a correctly tiered definition', () => {
    for (const biome of BIOME_DEFINITIONS) {
      for (const id of biome.combatContent.normalEnemyIds) expect(ENEMY_DEFINITIONS[id]?.tier).toBe('normal');
      expect(ENEMY_DEFINITIONS[biome.combatContent.eliteEnemyId]?.tier).toBe('elite');
      expect(ENEMY_DEFINITIONS[biome.combatContent.bossEnemyId]?.tier).toBe('boss');
    }
  });

  it('provides complete and bounded real-time combat profiles for all enemies', () => {
    for (const enemy of Object.values(ENEMY_DEFINITIONS)) {
      expect(enemy.combatProfile.speed).toBeGreaterThan(0);
      expect(enemy.combatProfile.range).toBeGreaterThan(0);
      expect(enemy.combatProfile.halfArc).toBeGreaterThan(0);
      expect(enemy.combatProfile.halfArc).toBeLessThanOrEqual(Math.PI);
      expect(enemy.combatProfile.windup).toBeGreaterThan(0);
      expect(enemy.combatProfile.recovery).toBeGreaterThan(0);
      expect(enemy.combatProfile.damageMultiplier).toBeGreaterThan(0);
      if (enemy.combatProfile.telegraphShape) expect(['arc', 'circle', 'line']).toContain(enemy.combatProfile.telegraphShape);
      if (enemy.attackStatus) {
        expect(['poison', 'bleed', 'corrosion', 'burn', 'stun']).toContain(enemy.attackStatus.id);
        expect(enemy.attackStatus.stacks).toBeGreaterThan(0);
      }
    }
  });
});
