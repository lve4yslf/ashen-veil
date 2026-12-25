import type { StatusId } from '../core/types';

export interface StatusDefinition {
  readonly id: StatusId;
  readonly label: string;
  readonly damagePerStack: number;
  readonly armorReductionPerStack: number;
  readonly stackDecayPerTurn: number;
  readonly blocksAction: boolean;
  readonly description: string;
}

export const STATUS_DEFINITIONS: Readonly<Record<StatusId, StatusDefinition>> = {
  poison: {
    id: 'poison',
    label: 'Poison',
    damagePerStack: 2,
    armorReductionPerStack: 0,
    stackDecayPerTurn: 1,
    blocksAction: false,
    description: 'Deals true damage, then loses one stack at the end of the affected combatant’s turn.',
  },
  bleed: {
    id: 'bleed',
    label: 'Bleed',
    damagePerStack: 3,
    armorReductionPerStack: 0,
    stackDecayPerTurn: 1,
    blocksAction: false,
    description: 'Deals true damage and loses one stack at the end of the affected combatant’s turn.',
  },
  corrosion: {
    id: 'corrosion',
    label: 'Corrosion',
    damagePerStack: 0,
    armorReductionPerStack: 3,
    stackDecayPerTurn: 1,
    blocksAction: false,
    description: 'Reduces effective armor while active. Base armor is never permanently changed.',
  },
  burn: {
    id: 'burn',
    label: 'Burn',
    damagePerStack: 4,
    armorReductionPerStack: 0,
    stackDecayPerTurn: 1,
    blocksAction: false,
    description: 'Deals true damage and loses one stack at the end of the affected combatant’s turn.',
  },
  stun: {
    id: 'stun',
    label: 'Stun',
    damagePerStack: 0,
    armorReductionPerStack: 0,
    stackDecayPerTurn: 0,
    blocksAction: true,
    description: 'Prevents the affected combatant from performing its next action.',
  },
};

export const EMPTY_RESISTANCES = {
  poison: 0,
  bleed: 0,
  corrosion: 0,
  burn: 0,
  stun: 0,
} as const;
