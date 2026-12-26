import type { ItemSlot, StatMod } from '../core/types';

export interface BaseItemDef {
  readonly id: string; readonly name: string; readonly slot: ItemSlot; readonly description: string;
  readonly baseStats: readonly StatMod[]; readonly minBiome: number; readonly maxBiome: number; readonly tags: readonly string[];
}
export interface AffixDef {
  readonly id: string; readonly name: string; readonly tier: number; readonly weight: number;
  readonly allowedSlots: readonly ItemSlot[]; readonly minItemLevel: number; readonly mods: readonly StatMod[];
}
export interface CurseDef {
  readonly id: string; readonly name: string; readonly description: string; readonly mods: readonly StatMod[];
}

export const BASE_ITEMS: Readonly<Record<string, BaseItemDef>> = {
  ironwoodBlade: { id: 'ironwoodBlade', name: 'Ironwood Blade', slot: 'weapon', description: 'A blade hardened in the roots of the old forest.', baseStats: [{ stat: 'attack', value: 3 }], minBiome: 1, maxBiome: 3, tags: ['starter'] },
  thornbite: { id: 'thornbite', name: 'Thornbite', slot: 'weapon', description: 'A narrow blade that keeps a trace of venom.', baseStats: [{ stat: 'attack', value: 5 }, { stat: 'critChance', value: 0.015 }], minBiome: 1, maxBiome: 2, tags: ['blade'] },
  barkweaveVest: { id: 'barkweaveVest', name: 'Barkweave Vest', slot: 'armor', description: 'Layered bark bound with waxed cord.', baseStats: [{ stat: 'armor', value: 2 }, { stat: 'maxHp', value: 8 }], minBiome: 1, maxBiome: 2, tags: ['light-armor'] },
  mossguardHelm: { id: 'mossguardHelm', name: 'Mossguard Hood', slot: 'helm', description: 'A hood crowned with soft green moss.', baseStats: [{ stat: 'maxHp', value: 6 }], minBiome: 1, maxBiome: 2, tags: ['head'] },
  rootboundGrips: { id: 'rootboundGrips', name: 'Rootbound Grips', slot: 'gloves', description: 'Gloves reinforced by living root fibres.', baseStats: [{ stat: 'attack', value: 2 }], minBiome: 1, maxBiome: 2, tags: ['hands'] },
  wayfarerBoots: { id: 'wayfarerBoots', name: 'Wayfarer Boots', slot: 'boots', description: 'Old leather boots made for long passages.', baseStats: [{ stat: 'armor', value: 1 }, { stat: 'maxHp', value: 4 }], minBiome: 1, maxBiome: 2, tags: ['feet'] },
  amberRing: { id: 'amberRing', name: 'Amberbound Ring', slot: 'ring', description: 'A drop of amber sealed around a tiny leaf.', baseStats: [{ stat: 'critChance', value: 0.025 }], minBiome: 1, maxBiome: 3, tags: ['jewelry'] },
  rootPendant: { id: 'rootPendant', name: 'Rootheart Pendant', slot: 'amulet', description: 'A warm green stone wrapped in root.', baseStats: [{ stat: 'maxHp', value: 10 }], minBiome: 1, maxBiome: 3, tags: ['jewelry'] },
  sentinelAegis: { id: 'sentinelAegis', name: 'Sentinel Aegis', slot: 'armor', description: 'A plated shell taken from a fallen guardian.', baseStats: [{ stat: 'armor', value: 4 }, { stat: 'maxHp', value: 10 }], minBiome: 1, maxBiome: 2, tags: ['heavy-armor'] },
};

const ALL_SLOTS: readonly ItemSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring', 'amulet'];
export const AFFIXES: readonly AffixDef[] = [
  { id: 'of-vigor', name: 'of Vigor', tier: 1, weight: 100, allowedSlots: ALL_SLOTS, minItemLevel: 1, mods: [{ stat: 'maxHp', value: 8 }] },
  { id: 'of-precision', name: 'of Precision', tier: 1, weight: 90, allowedSlots: ['weapon', 'ring', 'amulet', 'gloves'], minItemLevel: 1, mods: [{ stat: 'critChance', value: 0.025 }] },
  { id: 'of-warding', name: 'of Warding', tier: 1, weight: 100, allowedSlots: ['armor', 'helm', 'gloves', 'boots', 'ring', 'amulet'], minItemLevel: 1, mods: [{ stat: 'armor', value: 1 }] },
  { id: 'of-ferocity', name: 'of Ferocity', tier: 1, weight: 90, allowedSlots: ['weapon', 'gloves', 'ring'], minItemLevel: 1, mods: [{ stat: 'attack', value: 2 }] },
  { id: 'of-the-ancient', name: 'of the Ancient', tier: 2, weight: 55, allowedSlots: ALL_SLOTS, minItemLevel: 2, mods: [{ stat: 'maxHp', value: 12 }, { stat: 'armor', value: 1 }] },
  { id: 'of-havoc', name: 'of Havoc', tier: 2, weight: 45, allowedSlots: ['weapon', 'ring', 'amulet'], minItemLevel: 2, mods: [{ stat: 'attack', value: 4 }] },
  { id: 'of-the-hunter', name: 'of the Hunter', tier: 2, weight: 50, allowedSlots: ['weapon', 'helm', 'gloves', 'ring'], minItemLevel: 2, mods: [{ stat: 'critChance', value: 0.04 }, { stat: 'critMultiplier', value: 0.1 }] },
];

export const CURSES: readonly CurseDef[] = [
  { id: 'briar-oath', name: 'Briar Oath', description: 'Attack +4, but maximum health −12.', mods: [{ stat: 'attack', value: 4 }, { stat: 'maxHp', value: -12 }] },
  { id: 'hollow-heart', name: 'Hollow Heart', description: 'Armor +2, but critical chance −3%.', mods: [{ stat: 'armor', value: 2 }, { stat: 'critChance', value: -0.03 }] },
];

export function getEquipmentSlotForItem(slot: ItemSlot, preferred?: 'ring1' | 'ring2'): 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'ring1' | 'ring2' | 'amulet' {
  if (slot === 'ring') return preferred ?? 'ring1';
  return slot;
}
