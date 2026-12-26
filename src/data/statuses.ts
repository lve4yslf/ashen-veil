import type { StatusId } from '../core/types';

export interface StatusDefinition {
  readonly id: StatusId;
  readonly label: string;
  readonly damagePerStack: number;
  readonly armorReductionPerStack: number;
  readonly stackDecayPerTick: number;
  readonly blocksAction: boolean;
  readonly description: string;
}

export const STATUS_DEFINITIONS: Readonly<Record<StatusId, StatusDefinition>> = {
  poison: {
    id: 'poison',
    label: 'Poison',
    damagePerStack: 2,
    armorReductionPerStack: 0,
    stackDecayPerTick: 1,
    blocksAction: false,
    description: 'Deals true damage on each one-second tick, then loses one stack.',
  },
  bleed: {
    id: 'bleed',
    label: 'Bleed',
    damagePerStack: 3,
    armorReductionPerStack: 0,
    stackDecayPerTick: 1,
    blocksAction: false,
    description: 'Deals true damage on each one-second tick and loses one stack.',
  },
  corrosion: {
    id: 'corrosion',
    label: 'Corrosion',
    damagePerStack: 0,
    armorReductionPerStack: 3,
    stackDecayPerTick: 1,
    blocksAction: false,
    description: 'Reduces effective armor while active. Base armor is never permanently changed.',
  },
  burn: {
    id: 'burn',
    label: 'Burn',
    damagePerStack: 4,
    armorReductionPerStack: 0,
    stackDecayPerTick: 1,
    blocksAction: false,
    description: 'Deals true damage on each one-second tick and loses one stack.',
  },
  stun: {
    id: 'stun',
    label: 'Stun',
    damagePerStack: 0,
    armorReductionPerStack: 0,
    stackDecayPerTick: 0,
    blocksAction: true,
    description: 'Interrupts movement/actions while active.',
  },
};

export const EMPTY_RESISTANCES = {
  poison: 0,
  bleed: 0,
  corrosion: 0,
  burn: 0,
  stun: 0,
} as const;
