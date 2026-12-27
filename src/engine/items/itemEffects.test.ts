import { describe, expect, it } from 'vitest';
import { getEquipmentCombatEffects, getItemCombatEffects } from './itemEffects';
import type { EquipmentState, ItemInstance } from '../../core/types';

const relic = (id: string, baseId = 'thornbite'): ItemInstance => ({ uid: `${baseId}-${id}`, baseId, rarity: 'rare', itemLevel: 2, affixIds: [id] });

describe('equipment combat modifiers', () => {
  it('reads cooldown, status and resonance modifiers from item affixes', () => {
    expect(getItemCombatEffects(relic('of-swift-step'))).toMatchObject({ cooldownReduction: 0.05 });
    expect(getItemCombatEffects(relic('of-blighted-echo'))).toMatchObject({ statusStackBonus: 1 });
    expect(getItemCombatEffects(relic('of-veil-resonance', 'amberRing'))).toMatchObject({ resonanceGainMultiplier: 1.15 });
  });

  it('aggregates equipped effects and applies global caps', () => {
    const equipment = {
      weapon: relic('of-swift-step'), ring1: relic('of-veil-resonance', 'amberRing'), amulet: relic('of-blighted-echo', 'rootPendant'),
      armor: null, helm: null, gloves: null, boots: null, ring2: null,
    } satisfies EquipmentState;
    expect(getEquipmentCombatEffects(equipment)).toEqual({ cooldownReduction: 0.05, statusStackBonus: 1, resonanceGainMultiplier: 1.15 });
  });
});
