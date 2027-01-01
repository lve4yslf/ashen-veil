import type { CharacterId, Player, Vector2 } from '../core/types';
import { EMPTY_RESISTANCES } from './statuses';

export interface CharacterBaseStats {
  readonly maxHp: number;
  readonly armor: number;
  readonly attack: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly speed: number;
}

export interface CharacterSkillDefinition {
  readonly key: 'Q' | 'E' | 'R' | 'T';
  readonly name: string;
  readonly symbol: string;
  readonly short: string;
  readonly description: string;
}

export interface CharacterDefinition {
  readonly id: CharacterId;
  readonly name: string;
  readonly title: string;
  readonly role: string;
  readonly summary: string;
  readonly passiveName: string;
  readonly passive: string;
  readonly portrait: string;
  readonly accent: string;
  readonly baseStats: CharacterBaseStats;
  readonly skills: Readonly<Partial<Record<'q' | 'e' | 'r' | 't', CharacterSkillDefinition>>>;
}

export const CHARACTER_DEFINITIONS: Readonly<Record<CharacterId, CharacterDefinition>> = {
  'ashen-vanguard': {
    id: 'ashen-vanguard', name: 'Ashen Vanguard', title: 'The Ironbound', role: 'FRONTLINE · BALANCED',
    summary: 'A sentinel who turns pressure into opportunity. Hold the line, then break it.',
    passiveName: 'Ironbound', passive: 'Takes 12% less incoming damage.',
    portrait: '/assets/characters/ashen-vanguard.webp', accent: '#b49a70',
    baseStats: { maxHp: 124, armor: 4, attack: 12, critChance: 0.06, critMultiplier: 1.5, speed: 158 },
    skills: {
      q: { key: 'Q', name: 'Breakthrough', symbol: '➶', short: 'DASH', description: 'Drive forward through foes and inflict Bleed.' },
      e: { key: 'E', name: 'Iron Vow', symbol: '◈', short: 'GUARD', description: 'Brace behind your shield and reduce incoming damage.' },
      r: { key: 'R', name: 'Cinder Sweep', symbol: '✦', short: 'SWEEP', description: 'A broad sword arc that scorches enemies with Burn.' },
    },
  },
  'veilstrider': {
    id: 'veilstrider', name: 'Veilstrider', title: 'The Unseen Edge', role: 'ASSASSIN · MOBILITY',
    summary: 'A quick duelist who slips through openings and punishes wounded enemies.',
    passiveName: 'Keen Edge', passive: 'Has 5 percentage points of additional critical-hit chance.',
    portrait: '/assets/characters/veilstrider.webp', accent: '#a6b2a0',
    baseStats: { maxHp: 90, armor: 1, attack: 14, critChance: 0.13, critMultiplier: 1.85, speed: 194 },
    skills: {
      q: { key: 'Q', name: 'Shadowstep', symbol: '⌁', short: 'STEP', description: 'Dash through a line of enemies, leaving a Bleed.' },
      e: { key: 'E', name: 'Marked Cut', symbol: '⌖', short: 'EXECUTE', description: 'A precise strike against the nearest foe in reach.' },
      r: { key: 'R', name: 'Crescent Reversal', symbol: '☽', short: 'SPIN', description: 'A fast circular counter that catches nearby enemies.' },
    },
  },
  'thornweaver': {
    id: 'thornweaver', name: 'Thornweaver', title: 'The Briar-Speaker', role: 'RANGED · CONTROL',
    summary: 'A keeper of old growth who shapes the battlefield with roots, poison and thorns.',
    passiveName: "Briar's Gift", passive: 'Poison and Stun inflicted by your skills last one additional second.',
    portrait: '/assets/characters/thornweaver.webp', accent: '#9cba77',
    baseStats: { maxHp: 100, armor: 1, attack: 13, critChance: 0.08, critMultiplier: 1.6, speed: 170 },
    skills: {
      q: { key: 'Q', name: 'Vine Needle', symbol: '↗', short: 'PIERCE', description: 'Send a thorn down a long line and poison anything it pierces.' },
      e: { key: 'E', name: 'Briar Snare', symbol: '❋', short: 'ROOT', description: 'Root nearby enemies with a short Stun.' },
      r: { key: 'R', name: 'Verdant Rupture', symbol: '✺', short: 'BLOOM', description: 'Raise a circle of thorns and spread Poison.' },
    },
  },
  'hollow-heir': {
    id: 'hollow-heir', name: 'The Hollow Heir', title: 'The Veil-Touched', role: 'HYBRID · HIGH COMPLEXITY',
    summary: 'A fractured vessel who bends distance and turns affliction into spectral force.',
    passiveName: 'Veil Resonance', passive: 'Successful hits build Resonance. T consumes a full gauge and can be used once per room.',
    portrait: '/assets/characters/hollow-heir.webp', accent: '#a997c6',
    baseStats: { maxHp: 96, armor: 2, attack: 13, critChance: 0.1, critMultiplier: 1.65, speed: 178 },
    skills: {
      q: { key: 'Q', name: 'Fracture', symbol: '⌁', short: 'RIFT', description: 'Send a spectral fracture forward and corrode targets.' },
      e: { key: 'E', name: 'Echo Step', symbol: '⋄', short: 'BLINK', description: 'Blink through danger with a brief veil of invulnerability.' },
      r: { key: 'R', name: 'Hollow Grasp', symbol: '◉', short: 'GRASP', description: 'Disrupt nearby enemies with a burst of hollow force.' },
      t: { key: 'T', name: 'Veil Collapse', symbol: '✧', short: 'AWAKEN', description: 'Spend 100 Resonance to unleash a large spectral detonation. Once per room.' },
    },
  },
};

export const STARTER_WEAPON_BY_CHARACTER: Readonly<Record<CharacterId, string>> = {
  'ashen-vanguard': 'ironwoodBlade',
  'veilstrider': 'ironwoodBlade',
  'thornweaver': 'ironwoodBlade',
  'hollow-heir': 'ironwoodBlade',
};

export const DEFAULT_CHARACTER_ID: CharacterId = 'ashen-vanguard';
export const CHARACTER_IDS = Object.keys(CHARACTER_DEFINITIONS) as CharacterId[];

export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CHARACTER_DEFINITIONS, value);
}

export function getCharacterDefinition(characterId: CharacterId | undefined): CharacterDefinition {
  return CHARACTER_DEFINITIONS[characterId && isCharacterId(characterId) ? characterId : DEFAULT_CHARACTER_ID];
}

export function getCharacterStatsAtLevel(characterId: CharacterId, level = 1): CharacterBaseStats {
  const stats = getCharacterDefinition(characterId).baseStats;
  const safeLevel = Math.max(1, Math.min(20, Math.floor(level)));
  return {
    ...stats,
    maxHp: stats.maxHp + (safeLevel - 1) * 5,
    attack: stats.attack + Math.floor((safeLevel - 1) / 2),
    armor: stats.armor + Math.floor((safeLevel - 1) / 3),
  };
}

export function createCharacterPlayer(characterId: CharacterId, position: Vector2, level = 1): Player {
  const definition = getCharacterDefinition(characterId);
  const safeLevel = Math.max(1, Math.min(20, Math.floor(level)));
  const stats = getCharacterStatsAtLevel(characterId, safeLevel);
  return {
    id: characterId,
    name: definition.name,
    characterId,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    armor: stats.armor,
    attack: stats.attack,
    critChance: stats.critChance,
    critMultiplier: stats.critMultiplier,
    resistances: EMPTY_RESISTANCES,
    statuses: [],
    position,
    radius: 10,
    speed: stats.speed,
    level: safeLevel,
    guarding: false,
    resonance: 0,
    specialUsedThisRoom: false,
  };
}
