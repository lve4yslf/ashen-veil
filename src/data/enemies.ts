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
};
