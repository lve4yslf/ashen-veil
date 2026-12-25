import type { EnemyTier, StatusId } from '../core/types';

export type EnemyMoveEffect = 'damage' | 'status' | 'damage-status';
export type EnemyMoveCondition = 'always' | 'target-not-poisoned' | 'target-low-health';

export interface EnemyMoveDefinition {
  readonly id: string;
  readonly label: string;
  readonly weight: number;
  readonly condition: EnemyMoveCondition;
  readonly effect: EnemyMoveEffect;
  readonly damageMultiplier?: number;
  readonly statusId?: StatusId;
  readonly statusStacks?: number;
  readonly statusDuration?: number;
}

export interface EnemyDefinition {
  readonly id: string;
  readonly name: string;
  readonly tier: EnemyTier;
  readonly hp: number;
  readonly armor: number;
  readonly attack: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly resistances: Readonly<Record<StatusId, number>>;
  readonly moves: readonly EnemyMoveDefinition[];
}

export const ENEMY_DEFINITIONS: Readonly<Record<string, EnemyDefinition>> = {
  mossboundSentinel: {
    id: 'mossboundSentinel',
    name: 'Mossbound Sentinel',
    tier: 'normal',
    hp: 38,
    armor: 4,
    attack: 7,
    critChance: 0.05,
    critMultiplier: 1.5,
    resistances: { poison: 0.15, bleed: 0.05, corrosion: 0.2, burn: 0, stun: 0.15 },
    moves: [
      { id: 'stone-cleave', label: 'Stone Cleave', weight: 72, condition: 'always', effect: 'damage', damageMultiplier: 1 },
      { id: 'heavy-slam', label: 'Heavy Slam', weight: 22, condition: 'target-low-health', effect: 'damage', damageMultiplier: 1.45 },
      { id: 'seismic-stagger', label: 'Seismic Stagger', weight: 18, condition: 'target-low-health', effect: 'damage-status', damageMultiplier: 0.75, statusId: 'stun', statusStacks: 1, statusDuration: 1 },
    ],
  },
  rotling: {
    id: 'rotling',
    name: 'Rotling',
    tier: 'normal',
    hp: 29,
    armor: 1,
    attack: 5,
    critChance: 0.04,
    critMultiplier: 1.4,
    resistances: { poison: 0.45, bleed: 0, corrosion: 0, burn: 0.1, stun: 0 },
    moves: [
      { id: 'rotting-bite', label: 'Rotting Bite', weight: 62, condition: 'always', effect: 'damage', damageMultiplier: 1 },
      { id: 'spore-spit', label: 'Spore Spit', weight: 30, condition: 'target-not-poisoned', effect: 'damage-status', damageMultiplier: 0.65, statusId: 'poison', statusStacks: 2, statusDuration: 3 },
      { id: 'acid-droplet', label: 'Acid Droplet', weight: 20, condition: 'always', effect: 'damage-status', damageMultiplier: 0.6, statusId: 'corrosion', statusStacks: 1, statusDuration: 3 },
    ],
  },
};
