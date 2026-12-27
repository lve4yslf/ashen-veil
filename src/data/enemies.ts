import type { EnemyTier, StatusId } from '../core/types';

export interface EnemyCombatProfile {
  readonly speed: number;
  readonly range: number;
  readonly halfArc: number;
  readonly windup: number;
  readonly recovery: number;
  readonly damageMultiplier: number;
  readonly telegraphShape?: 'arc' | 'circle' | 'line';
}

export interface EnemyAttackStatus {
  readonly id: StatusId;
  readonly stacks: number;
  readonly duration: number;
}

/** Runtime combat behavior is data-driven; controller code contains no enemy-specific tables. */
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
  readonly combatProfile: EnemyCombatProfile;
  readonly attackStatus?: EnemyAttackStatus;
}

export const ENEMY_DEFINITIONS: Readonly<Record<string, EnemyDefinition>> = {
  mossboundSentinel: {
    id: 'mossboundSentinel', name: 'Mossbound Sentinel', tier: 'normal', hp: 38, armor: 4, attack: 7, critChance: 0.05, critMultiplier: 1.5,
    resistances: { poison: 0.15, bleed: 0.05, corrosion: 0.2, burn: 0, stun: 0.15 },
    combatProfile: { speed: 84, range: 82, halfArc: 0.56, windup: 0.72, recovery: 0.62, damageMultiplier: 0.9 },
  },
  rotling: {
    id: 'rotling', name: 'Rotling', tier: 'normal', hp: 29, armor: 1, attack: 5, critChance: 0.04, critMultiplier: 1.4,
    resistances: { poison: 0.45, bleed: 0, corrosion: 0, burn: 0.1, stun: 0 },
    combatProfile: { speed: 90, range: 72, halfArc: 0.66, windup: 0.58, recovery: 0.52, damageMultiplier: 0.82 },
    attackStatus: { id: 'poison', stacks: 1, duration: 3 },
  },
  briarStalker: {
    id: 'briarStalker', name: 'Briar Stalker', tier: 'normal', hp: 34, armor: 2, attack: 8, critChance: 0.08, critMultiplier: 1.55,
    resistances: { poison: 0.1, bleed: 0.2, corrosion: 0, burn: 0, stun: 0.05 },
    combatProfile: { speed: 105, range: 88, halfArc: 0.62, windup: 0.66, recovery: 0.58, damageMultiplier: 0.98 },
    attackStatus: { id: 'bleed', stacks: 1, duration: 3 },
  },
  thornMauler: {
    id: 'thornMauler', name: 'Thornback Mauler', tier: 'elite', hp: 88, armor: 4, attack: 9, critChance: 0.08, critMultiplier: 1.6,
    resistances: { poison: 0.25, bleed: 0.25, corrosion: 0.2, burn: 0, stun: 0.3 },
    combatProfile: { speed: 92, range: 98, halfArc: 0.72, windup: 0.84, recovery: 0.78, damageMultiplier: 1.12 },
    attackStatus: { id: 'bleed', stacks: 2, duration: 3 },
  },
  hollowWarden: {
    id: 'hollowWarden', name: 'The Hollow Warden', tier: 'boss', hp: 150, armor: 4, attack: 9, critChance: 0.09, critMultiplier: 1.7,
    resistances: { poison: 0.35, bleed: 0.25, corrosion: 0.4, burn: 0.15, stun: 0.5 },
    combatProfile: { speed: 74, range: 128, halfArc: 0.86, windup: 1.02, recovery: 0.95, damageMultiplier: 1.28 },
    attackStatus: { id: 'corrosion', stacks: 1, duration: 3 },
  },
  slagboundSentry: {
    id: 'slagboundSentry', name: 'Slagbound Sentry', tier: 'normal', hp: 54, armor: 6, attack: 9, critChance: 0.05, critMultiplier: 1.5,
    resistances: { poison: 0.1, bleed: 0.15, corrosion: 0.25, burn: 0.55, stun: 0.1 },
    combatProfile: { speed: 70, range: 92, halfArc: 0.58, windup: 0.78, recovery: 0.82, damageMultiplier: 1.0 },
    attackStatus: { id: 'burn', stacks: 1, duration: 2 },
  },
  shardwingHarrier: {
    id: 'shardwingHarrier', name: 'Shardwing Harrier', tier: 'normal', hp: 36, armor: 2, attack: 10, critChance: 0.12, critMultiplier: 1.65,
    resistances: { poison: 0.05, bleed: 0.1, corrosion: 0, burn: 0.2, stun: 0.05 },
    combatProfile: { speed: 142, range: 76, halfArc: 0.42, windup: 0.46, recovery: 0.48, damageMultiplier: 1.0 },
    attackStatus: { id: 'bleed', stacks: 1, duration: 3 },
  },
  giltveinBrute: {
    id: 'giltveinBrute', name: 'Giltvein Brute', tier: 'normal', hp: 68, armor: 5, attack: 11, critChance: 0.04, critMultiplier: 1.5,
    resistances: { poison: 0.2, bleed: 0.25, corrosion: 0.35, burn: 0.1, stun: 0.25 },
    combatProfile: { speed: 62, range: 88, halfArc: 0.74, windup: 0.96, recovery: 0.88, damageMultiplier: 1.12 },
  },
  ferrumRavager: {
    id: 'ferrumRavager', name: 'Ferrum Ravager', tier: 'elite', hp: 142, armor: 8, attack: 13, critChance: 0.1, critMultiplier: 1.7,
    resistances: { poison: 0.25, bleed: 0.35, corrosion: 0.3, burn: 0.45, stun: 0.35 },
    combatProfile: { speed: 88, range: 116, halfArc: 0.78, windup: 0.98, recovery: 0.92, damageMultiplier: 1.2, telegraphShape: 'line' },
    attackStatus: { id: 'burn', stacks: 1, duration: 3 },
  },
  ironColossus: {
    id: 'ironColossus', name: 'The Iron Colossus', tier: 'boss', hp: 270, armor: 10, attack: 16, critChance: 0.08, critMultiplier: 1.75,
    resistances: { poison: 0.4, bleed: 0.4, corrosion: 0.3, burn: 0.5, stun: 0.65 },
    combatProfile: { speed: 58, range: 154, halfArc: 0.92, windup: 1.42, recovery: 1.05, damageMultiplier: 1.38, telegraphShape: 'circle' },
    attackStatus: { id: 'burn', stacks: 2, duration: 3 },
  },
  drownedAcolyte: {
    id: 'drownedAcolyte', name: 'Drowned Acolyte', tier: 'normal', hp: 50, armor: 3, attack: 10, critChance: 0.06, critMultiplier: 1.55,
    resistances: { poison: 0.25, bleed: 0.05, corrosion: 0.45, burn: 0.1, stun: 0.1 },
    combatProfile: { speed: 78, range: 112, halfArc: 0.48, windup: 0.82, recovery: 0.76, damageMultiplier: 0.98, telegraphShape: 'line' },
    attackStatus: { id: 'corrosion', stacks: 1, duration: 3 },
  },
  mireling: {
    id: 'mireling', name: 'Mireling', tier: 'normal', hp: 42, armor: 2, attack: 8, critChance: 0.03, critMultiplier: 1.4,
    resistances: { poison: 0.5, bleed: 0, corrosion: 0.15, burn: 0.45, stun: 0.05 },
    combatProfile: { speed: 82, range: 68, halfArc: 0.72, windup: 0.62, recovery: 0.6, damageMultiplier: 0.9 },
    attackStatus: { id: 'poison', stacks: 2, duration: 3 },
  },
  wispEel: {
    id: 'wispEel', name: 'Wisp Eel', tier: 'normal', hp: 39, armor: 1, attack: 11, critChance: 0.11, critMultiplier: 1.65,
    resistances: { poison: 0.1, bleed: 0.25, corrosion: 0.2, burn: 0.1, stun: 0.4 },
    combatProfile: { speed: 124, range: 98, halfArc: 0.34, windup: 0.56, recovery: 0.54, damageMultiplier: 1.05, telegraphShape: 'line' },
    attackStatus: { id: 'stun', stacks: 1, duration: 1 },
  },
  chapelDredger: {
    id: 'chapelDredger', name: 'Chapel Dredger', tier: 'elite', hp: 162, armor: 6, attack: 14, critChance: 0.08, critMultiplier: 1.7,
    resistances: { poison: 0.35, bleed: 0.2, corrosion: 0.5, burn: 0.05, stun: 0.4 },
    combatProfile: { speed: 72, range: 132, halfArc: 0.86, windup: 1.08, recovery: 0.94, damageMultiplier: 1.2 },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 3 },
  },
  bellBelow: {
    id: 'bellBelow', name: 'The Bell Below', tier: 'boss', hp: 310, armor: 7, attack: 16, critChance: 0.1, critMultiplier: 1.8,
    resistances: { poison: 0.45, bleed: 0.3, corrosion: 0.55, burn: 0.15, stun: 0.7 },
    combatProfile: { speed: 68, range: 148, halfArc: 0.98, windup: 1.36, recovery: 1.1, damageMultiplier: 1.34, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 3 },
  },

  ashwroughtReaver: {
    id: 'ashwroughtReaver', name: 'Ashwrought Reaver', tier: 'normal', hp: 88, armor: 7, attack: 15, critChance: 0.07, critMultiplier: 1.6,
    resistances: { poison: 0.1, bleed: 0.1, corrosion: 0.2, burn: 0.5, stun: 0.1 },
    combatProfile: { speed: 92, range: 104, halfArc: 0.68, windup: 0.76, recovery: 0.72, damageMultiplier: 1.08 },
    attackStatus: { id: 'burn', stacks: 1, duration: 3 },
  },
  cinderHound: {
    id: 'cinderHound', name: 'Cinder Hound', tier: 'normal', hp: 66, armor: 4, attack: 14, critChance: 0.1, critMultiplier: 1.65,
    resistances: { poison: 0.05, bleed: 0.08, corrosion: 0, burn: 0.65, stun: 0.05 },
    combatProfile: { speed: 148, range: 82, halfArc: 0.48, windup: 0.48, recovery: 0.5, damageMultiplier: 1.0, telegraphShape: 'line' },
    attackStatus: { id: 'burn', stacks: 1, duration: 2 },
  },
  emberOracle: {
    id: 'emberOracle', name: 'Ember Oracle', tier: 'normal', hp: 78, armor: 3, attack: 17, critChance: 0.06, critMultiplier: 1.55,
    resistances: { poison: 0.1, bleed: 0.05, corrosion: 0.2, burn: 0.75, stun: 0.25 },
    combatProfile: { speed: 66, range: 156, halfArc: 0.3, windup: 0.92, recovery: 0.88, damageMultiplier: 1.12, telegraphShape: 'line' },
    attackStatus: { id: 'burn', stacks: 2, duration: 3 },
  },
  furnaceMarshal: {
    id: 'furnaceMarshal', name: 'Furnace Marshal', tier: 'elite', hp: 228, armor: 12, attack: 21, critChance: 0.1, critMultiplier: 1.75,
    resistances: { poison: 0.28, bleed: 0.25, corrosion: 0.32, burn: 0.8, stun: 0.42 },
    combatProfile: { speed: 72, range: 142, halfArc: 0.82, windup: 1.12, recovery: 1.04, damageMultiplier: 1.26, telegraphShape: 'line' },
    attackStatus: { id: 'burn', stacks: 2, duration: 3 },
  },
  pyreheartMonarch: {
    id: 'pyreheartMonarch', name: 'The Pyreheart Monarch', tier: 'boss', hp: 480, armor: 15, attack: 26, critChance: 0.1, critMultiplier: 1.85,
    resistances: { poison: 0.42, bleed: 0.38, corrosion: 0.38, burn: 0.9, stun: 0.68 },
    combatProfile: { speed: 56, range: 172, halfArc: 1.0, windup: 1.52, recovery: 1.18, damageMultiplier: 1.42, telegraphShape: 'circle' },
    attackStatus: { id: 'burn', stacks: 3, duration: 3 },
  },
  starboundLancer: {
    id: 'starboundLancer', name: 'Starbound Lancer', tier: 'normal', hp: 112, armor: 8, attack: 18, critChance: 0.09, critMultiplier: 1.7,
    resistances: { poison: 0.12, bleed: 0.18, corrosion: 0.25, burn: 0.18, stun: 0.2 },
    combatProfile: { speed: 112, range: 144, halfArc: 0.36, windup: 0.7, recovery: 0.72, damageMultiplier: 1.12, telegraphShape: 'line' },
    attackStatus: { id: 'bleed', stacks: 1, duration: 3 },
  },
  prismMimic: {
    id: 'prismMimic', name: 'Prism Mimic', tier: 'normal', hp: 138, armor: 11, attack: 17, critChance: 0.05, critMultiplier: 1.55,
    resistances: { poison: 0.25, bleed: 0.25, corrosion: 0.4, burn: 0.15, stun: 0.55 },
    combatProfile: { speed: 64, range: 102, halfArc: 0.78, windup: 0.96, recovery: 0.88, damageMultiplier: 1.16 },
    attackStatus: { id: 'corrosion', stacks: 1, duration: 3 },
  },
  voidMoth: {
    id: 'voidMoth', name: 'Void Moth', tier: 'normal', hp: 84, armor: 4, attack: 20, critChance: 0.14, critMultiplier: 1.8,
    resistances: { poison: 0.2, bleed: 0.08, corrosion: 0.2, burn: 0, stun: 0.3 },
    combatProfile: { speed: 156, range: 126, halfArc: 0.32, windup: 0.5, recovery: 0.54, damageMultiplier: 1.12, telegraphShape: 'line' },
    attackStatus: { id: 'stun', stacks: 1, duration: 1 },
  },
  astralHarvester: {
    id: 'astralHarvester', name: 'Astral Harvester', tier: 'elite', hp: 292, armor: 13, attack: 24, critChance: 0.12, critMultiplier: 1.8,
    resistances: { poison: 0.3, bleed: 0.34, corrosion: 0.48, burn: 0.2, stun: 0.55 },
    combatProfile: { speed: 84, range: 156, halfArc: 0.76, windup: 1.08, recovery: 1.0, damageMultiplier: 1.3, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 3 },
  },
  astralRegent: {
    id: 'astralRegent', name: 'The Astral Regent', tier: 'boss', hp: 610, armor: 15, attack: 29, critChance: 0.12, critMultiplier: 1.9,
    resistances: { poison: 0.48, bleed: 0.42, corrosion: 0.58, burn: 0.32, stun: 0.78 },
    combatProfile: { speed: 62, range: 184, halfArc: 0.92, windup: 1.48, recovery: 1.2, damageMultiplier: 1.46, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 4 },
  },
  veilSentinel: {
    id: 'veilSentinel', name: 'Veil Sentinel', tier: 'normal', hp: 154, armor: 12, attack: 22, critChance: 0.08, critMultiplier: 1.65,
    resistances: { poison: 0.3, bleed: 0.25, corrosion: 0.42, burn: 0.18, stun: 0.45 },
    combatProfile: { speed: 72, range: 118, halfArc: 0.76, windup: 0.9, recovery: 0.82, damageMultiplier: 1.18 },
    attackStatus: { id: 'corrosion', stacks: 1, duration: 3 },
  },
  echoWraith: {
    id: 'echoWraith', name: 'Echo Wraith', tier: 'normal', hp: 124, armor: 8, attack: 25, critChance: 0.13, critMultiplier: 1.85,
    resistances: { poison: 0.35, bleed: 0.08, corrosion: 0.36, burn: 0.28, stun: 0.5 },
    combatProfile: { speed: 118, range: 166, halfArc: 0.34, windup: 0.62, recovery: 0.64, damageMultiplier: 1.22, telegraphShape: 'line' },
    attackStatus: { id: 'stun', stacks: 1, duration: 1.2 },
  },
  nullDevourer: {
    id: 'nullDevourer', name: 'Null Devourer', tier: 'normal', hp: 178, armor: 14, attack: 23, critChance: 0.06, critMultiplier: 1.6,
    resistances: { poison: 0.55, bleed: 0.2, corrosion: 0.5, burn: 0.35, stun: 0.62 },
    combatProfile: { speed: 58, range: 142, halfArc: 0.96, windup: 1.12, recovery: 0.98, damageMultiplier: 1.26, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 3 },
  },
  fracturedHerald: {
    id: 'fracturedHerald', name: 'Fractured Herald', tier: 'elite', hp: 382, armor: 17, attack: 29, critChance: 0.14, critMultiplier: 1.9,
    resistances: { poison: 0.42, bleed: 0.3, corrosion: 0.6, burn: 0.4, stun: 0.72 },
    combatProfile: { speed: 78, range: 176, halfArc: 0.84, windup: 1.18, recovery: 1.02, damageMultiplier: 1.36, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 2, duration: 4 },
  },
  unwrittenKing: {
    id: 'unwrittenKing', name: 'The Unwritten King', tier: 'boss', hp: 820, armor: 21, attack: 34, critChance: 0.14, critMultiplier: 2.0,
    resistances: { poison: 0.62, bleed: 0.5, corrosion: 0.7, burn: 0.48, stun: 0.85 },
    combatProfile: { speed: 52, range: 206, halfArc: 1.04, windup: 1.58, recovery: 1.28, damageMultiplier: 1.58, telegraphShape: 'circle' },
    attackStatus: { id: 'corrosion', stacks: 3, duration: 4 },
  },
};
