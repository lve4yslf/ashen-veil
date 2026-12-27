import type { ItemSlot, StatMod } from '../core/types';

export interface BaseItemDef {
  readonly id: string; readonly name: string; readonly slot: ItemSlot; readonly description: string;
  readonly baseStats: readonly StatMod[]; readonly minBiome: number; readonly maxBiome: number; readonly tags: readonly string[];
}
export interface AffixDef {
  readonly id: string; readonly name: string; readonly tier: number; readonly weight: number;
  readonly allowedSlots: readonly ItemSlot[]; readonly minItemLevel: number; readonly mods: readonly StatMod[]; readonly combatEffects?: ItemCombatEffects;
}
export interface ItemCombatEffects {
  readonly cooldownReduction?: number;
  readonly statusStackBonus?: number;
  readonly resonanceGainMultiplier?: number;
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
  basaltBreaker: { id: 'basaltBreaker', name: 'Basalt Breaker', slot: 'weapon', description: 'A cleaver forged from the black teeth of a collapsed ridge.', baseStats: [{ stat: 'attack', value: 7 }], minBiome: 2, maxBiome: 3, tags: ['highland', 'heavy-blade'] },
  ferrumPlate: { id: 'ferrumPlate', name: 'Ferrum Plate', slot: 'armor', description: 'A dense iron cuirass bearing old furnace marks.', baseStats: [{ stat: 'armor', value: 4 }, { stat: 'maxHp', value: 10 }], minBiome: 2, maxBiome: 3, tags: ['highland', 'heavy-armor'] },
  slagVisor: { id: 'slagVisor', name: 'Slag Visor', slot: 'helm', description: 'A smoked visor that turns furnace glare aside.', baseStats: [{ stat: 'maxHp', value: 9 }, { stat: 'armor', value: 1 }], minBiome: 2, maxBiome: 3, tags: ['highland'] },
  chainGrips: { id: 'chainGrips', name: 'Chainbound Grips', slot: 'gloves', description: 'Interlocking links keep the wrist steady under impact.', baseStats: [{ stat: 'attack', value: 3 }, { stat: 'armor', value: 1 }], minBiome: 2, maxBiome: 3, tags: ['highland'] },
  cinderTreads: { id: 'cinderTreads', name: 'Cinder Treads', slot: 'boots', description: 'Layered soles resist the heat of fractured slag.', baseStats: [{ stat: 'armor', value: 2 }, { stat: 'maxHp', value: 6 }], minBiome: 2, maxBiome: 3, tags: ['highland'] },
  slagSignet: { id: 'slagSignet', name: 'Slag Signet', slot: 'ring', description: 'A warm ring cut from cooled furnace glass.', baseStats: [{ stat: 'critChance', value: 0.035 }], minBiome: 2, maxBiome: 3, tags: ['highland', 'jewelry'] },
  drownedEdge: { id: 'drownedEdge', name: 'Drowned Edge', slot: 'weapon', description: 'A narrow blade that rings faintly beneath the waterline.', baseStats: [{ stat: 'attack', value: 8 }, { stat: 'critChance', value: 0.02 }], minBiome: 3, maxBiome: 3, tags: ['drowned', 'blade'] },
  chapelMantle: { id: 'chapelMantle', name: 'Chapel Mantle', slot: 'armor', description: 'Waterlogged vestments hardened with pale shell.', baseStats: [{ stat: 'armor', value: 3 }, { stat: 'maxHp', value: 13 }], minBiome: 3, maxBiome: 3, tags: ['drowned', 'light-armor'] },
  siltCowl: { id: 'siltCowl', name: 'Silt Cowl', slot: 'helm', description: 'A bell-shaped hood woven from reed fibre and silver thread.', baseStats: [{ stat: 'maxHp', value: 12 }], minBiome: 3, maxBiome: 3, tags: ['drowned'] },
  mireboundGrips: { id: 'mireboundGrips', name: 'Mirebound Grips', slot: 'gloves', description: 'Gloves lined with a moss that drinks poison.', baseStats: [{ stat: 'attack', value: 2 }, { stat: 'maxHp', value: 8 }], minBiome: 3, maxBiome: 3, tags: ['drowned'] },
  reedwalkerBoots: { id: 'reedwalkerBoots', name: 'Reedwalker Boots', slot: 'boots', description: 'Light boots made for soft, sinking ground.', baseStats: [{ stat: 'armor', value: 1 }, { stat: 'maxHp', value: 10 }], minBiome: 3, maxBiome: 3, tags: ['drowned'] },
  bellCharm: { id: 'bellCharm', name: 'Bell of the Drowned', slot: 'amulet', description: 'A mute silver bell that answers only to the Veil.', baseStats: [{ stat: 'maxHp', value: 12 }, { stat: 'critMultiplier', value: 0.12 }], minBiome: 3, maxBiome: 3, tags: ['drowned', 'jewelry'] },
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
  { id: 'of-swift-step', name: 'of Swift Step', tier: 2, weight: 35, allowedSlots: ['weapon', 'boots', 'ring'], minItemLevel: 2, mods: [{ stat: 'attack', value: 1 }], combatEffects: { cooldownReduction: 0.05 } },
  { id: 'of-blighted-echo', name: 'of Blighted Echo', tier: 2, weight: 30, allowedSlots: ['weapon', 'amulet', 'ring'], minItemLevel: 2, mods: [{ stat: 'maxHp', value: 4 }], combatEffects: { statusStackBonus: 1 } },
  { id: 'of-veil-resonance', name: 'of Veil Resonance', tier: 2, weight: 28, allowedSlots: ['amulet', 'ring', 'helm'], minItemLevel: 2, mods: [{ stat: 'critChance', value: 0.01 }], combatEffects: { resonanceGainMultiplier: 1.15 } },
  { id: 'of-the-forge-heart', name: 'of the Forge Heart', tier: 3, weight: 38, allowedSlots: ['weapon', 'armor', 'amulet'], minItemLevel: 3, mods: [{ stat: 'attack', value: 3 }, { stat: 'armor', value: 1 }], combatEffects: { cooldownReduction: 0.04 } },
  { id: 'of-the-tidecaller', name: 'of the Tidecaller', tier: 3, weight: 34, allowedSlots: ['amulet', 'ring', 'helm', 'gloves'], minItemLevel: 4, mods: [{ stat: 'maxHp', value: 10 }], combatEffects: { statusStackBonus: 1, resonanceGainMultiplier: 1.08 } },
  { id: 'of-the-abyssal-hunt', name: 'of the Abyssal Hunt', tier: 3, weight: 30, allowedSlots: ['weapon', 'ring', 'gloves'], minItemLevel: 4, mods: [{ stat: 'attack', value: 4 }, { stat: 'critChance', value: 0.025 }] },
];

export const CURSES: readonly CurseDef[] = [
  { id: 'briar-oath', name: 'Briar Oath', description: 'Attack +4, but maximum health −12.', mods: [{ stat: 'attack', value: 4 }, { stat: 'maxHp', value: -12 }] },
  { id: 'hollow-heart', name: 'Hollow Heart', description: 'Armor +2, but critical chance −3%.', mods: [{ stat: 'armor', value: 2 }, { stat: 'critChance', value: -0.03 }] },
];

export function getEquipmentSlotForItem(slot: ItemSlot, preferred?: 'ring1' | 'ring2'): 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'ring1' | 'ring2' | 'amulet' {
  if (slot === 'ring') return preferred ?? 'ring1';
  return slot;
}
