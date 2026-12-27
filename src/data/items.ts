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
  cinderfang: { id: 'cinderfang', name: 'Cinderfang', slot: 'weapon', description: 'A hooked blade cooled in the throat of a volcano.', baseStats: [{ stat: 'attack', value: 10 }, { stat: 'critChance', value: 0.025 }], minBiome: 4, maxBiome: 5, tags: ['ember', 'blade'] },
  cruciblePlate: { id: 'cruciblePlate', name: 'Crucible Plate', slot: 'armor', description: 'Blackened plates that hold the heat of an ancient forge.', baseStats: [{ stat: 'armor', value: 6 }, { stat: 'maxHp', value: 17 }], minBiome: 4, maxBiome: 5, tags: ['ember', 'heavy-armor'] },
  ashCrown: { id: 'ashCrown', name: 'Ashen Crown', slot: 'helm', description: 'A crown of cooled slag and furnace glass.', baseStats: [{ stat: 'maxHp', value: 16 }, { stat: 'critChance', value: 0.015 }], minBiome: 4, maxBiome: 6, tags: ['ember'] },
  kilnGrips: { id: 'kilnGrips', name: 'Kiln-Grip Gauntlets', slot: 'gloves', description: 'Gauntlets made to seize iron from a living furnace.', baseStats: [{ stat: 'attack', value: 4 }, { stat: 'armor', value: 2 }], minBiome: 4, maxBiome: 5, tags: ['ember'] },
  slagwalkers: { id: 'slagwalkers', name: 'Slagwalkers', slot: 'boots', description: 'Heavy boots with soles that never cool.', baseStats: [{ stat: 'armor', value: 3 }, { stat: 'maxHp', value: 12 }], minBiome: 4, maxBiome: 6, tags: ['ember'] },
  pyreSignet: { id: 'pyreSignet', name: 'Pyreheart Signet', slot: 'ring', description: 'A signet holding one spark of the first fire.', baseStats: [{ stat: 'critChance', value: 0.04 }, { stat: 'critMultiplier', value: 0.08 }], minBiome: 4, maxBiome: 6, tags: ['ember', 'jewelry'] },
  starforgedLance: { id: 'starforgedLance', name: 'Starforged Lance', slot: 'weapon', description: 'A spear whose edge remembers a fallen constellation.', baseStats: [{ stat: 'attack', value: 12 }, { stat: 'critMultiplier', value: 0.12 }], minBiome: 5, maxBiome: 6, tags: ['astral', 'spear'] },
  prismMail: { id: 'prismMail', name: 'Prism Mail', slot: 'armor', description: 'Faceted plates that bend hostile magic away from the heart.', baseStats: [{ stat: 'armor', value: 7 }, { stat: 'maxHp', value: 20 }], minBiome: 5, maxBiome: 6, tags: ['astral', 'heavy-armor'] },
  astralCowl: { id: 'astralCowl', name: 'Astral Cowl', slot: 'helm', description: 'A hood embroidered with a map of stars no longer in the sky.', baseStats: [{ stat: 'maxHp', value: 18 }, { stat: 'critChance', value: 0.02 }], minBiome: 5, maxBiome: 6, tags: ['astral'] },
  voidboundGrips: { id: 'voidboundGrips', name: 'Voidbound Grips', slot: 'gloves', description: 'Gloves stitched from the edge of a small and patient rift.', baseStats: [{ stat: 'attack', value: 5 }, { stat: 'critChance', value: 0.02 }], minBiome: 5, maxBiome: 6, tags: ['astral'] },
  starglassBoots: { id: 'starglassBoots', name: 'Starglass Boots', slot: 'boots', description: 'Transparent soles that never quite touch the ground.', baseStats: [{ stat: 'armor', value: 3 }, { stat: 'maxHp', value: 15 }], minBiome: 5, maxBiome: 6, tags: ['astral'] },
  constellationCharm: { id: 'constellationCharm', name: 'Constellation Charm', slot: 'amulet', description: 'Six stars orbit an empty point of light.', baseStats: [{ stat: 'critMultiplier', value: 0.18 }, { stat: 'maxHp', value: 10 }], minBiome: 5, maxBiome: 6, tags: ['astral', 'jewelry'] },
  unmakingEdge: { id: 'unmakingEdge', name: 'Unmaking Edge', slot: 'weapon', description: 'A blade that cuts the space between a thing and its name.', baseStats: [{ stat: 'attack', value: 15 }, { stat: 'critChance', value: 0.035 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final'] },
  veilweaveAegis: { id: 'veilweaveAegis', name: 'Veilweave Aegis', slot: 'armor', description: 'A mantle woven from the last intact thread of reality.', baseStats: [{ stat: 'armor', value: 9 }, { stat: 'maxHp', value: 24 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final'] },
  nullCrown: { id: 'nullCrown', name: 'Null Crown', slot: 'helm', description: 'A circlet whose empty center swallows every reflection.', baseStats: [{ stat: 'maxHp', value: 20 }, { stat: 'critMultiplier', value: 0.12 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final'] },
  echoGrips: { id: 'echoGrips', name: 'Echo Grips', slot: 'gloves', description: 'Each finger remembers a different version of the same strike.', baseStats: [{ stat: 'attack', value: 6 }, { stat: 'armor', value: 2 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final'] },
  heartstepBoots: { id: 'heartstepBoots', name: 'Heartstep Boots', slot: 'boots', description: 'They carry their wearer across the silence between beats.', baseStats: [{ stat: 'armor', value: 4 }, { stat: 'maxHp', value: 18 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final'] },
  unspokenSigil: { id: 'unspokenSigil', name: 'Unspoken Sigil', slot: 'amulet', description: 'A seal that answers only when the world falls silent.', baseStats: [{ stat: 'critChance', value: 0.05 }, { stat: 'critMultiplier', value: 0.2 }], minBiome: 6, maxBiome: 6, tags: ['veil', 'final', 'jewelry'] },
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
  { id: 'of-the-furnace-heart', name: 'of the Furnace Heart', tier: 4, weight: 36, allowedSlots: ['weapon', 'armor', 'gloves', 'amulet'], minItemLevel: 5, mods: [{ stat: 'attack', value: 4 }, { stat: 'maxHp', value: 12 }], combatEffects: { cooldownReduction: 0.06 } },
  { id: 'of-starfall', name: 'of Starfall', tier: 4, weight: 32, allowedSlots: ['weapon', 'helm', 'ring', 'amulet'], minItemLevel: 5, mods: [{ stat: 'critChance', value: 0.04 }, { stat: 'critMultiplier', value: 0.14 }] },
  { id: 'of-the-still-tide', name: 'of the Still Tide', tier: 4, weight: 30, allowedSlots: ['armor', 'boots', 'gloves', 'amulet'], minItemLevel: 5, mods: [{ stat: 'armor', value: 2 }, { stat: 'maxHp', value: 14 }], combatEffects: { statusStackBonus: 1 } },
  { id: 'of-the-first-silence', name: 'of the First Silence', tier: 5, weight: 28, allowedSlots: ['weapon', 'ring', 'amulet'], minItemLevel: 6, mods: [{ stat: 'attack', value: 6 }, { stat: 'critMultiplier', value: 0.18 }], combatEffects: { resonanceGainMultiplier: 1.18 } },
  { id: 'of-unmaking', name: 'of Unmaking', tier: 5, weight: 25, allowedSlots: ['weapon', 'helm', 'gloves'], minItemLevel: 6, mods: [{ stat: 'attack', value: 5 }, { stat: 'critChance', value: 0.045 }], combatEffects: { cooldownReduction: 0.07 } },
  { id: 'of-the-last-echo', name: 'of the Last Echo', tier: 5, weight: 24, allowedSlots: ['armor', 'boots', 'ring', 'amulet'], minItemLevel: 6, mods: [{ stat: 'maxHp', value: 18 }, { stat: 'armor', value: 2 }], combatEffects: { statusStackBonus: 1, resonanceGainMultiplier: 1.12 } },
  { id: 'of-the-endless-flame', name: 'of the Endless Flame', tier: 6, weight: 26, allowedSlots: ['weapon', 'armor', 'gloves', 'amulet'], minItemLevel: 8, mods: [{ stat: 'attack', value: 8 }, { stat: 'critChance', value: 0.04 }], combatEffects: { cooldownReduction: 0.08 } },
  { id: 'of-skyless-orbit', name: 'of the Skyless Orbit', tier: 6, weight: 24, allowedSlots: ['armor', 'helm', 'boots', 'ring'], minItemLevel: 8, mods: [{ stat: 'maxHp', value: 24 }, { stat: 'armor', value: 3 }], combatEffects: { statusStackBonus: 1 } },
  { id: 'of-the-final-echo', name: 'of the Final Echo', tier: 6, weight: 22, allowedSlots: ['weapon', 'ring', 'amulet'], minItemLevel: 8, mods: [{ stat: 'attack', value: 6 }, { stat: 'critMultiplier', value: 0.25 }], combatEffects: { resonanceGainMultiplier: 1.25 } },
  { id: 'of-the-unwritten', name: 'of the Unwritten', tier: 7, weight: 20, allowedSlots: ['weapon', 'helm', 'gloves', 'ring'], minItemLevel: 10, mods: [{ stat: 'attack', value: 10 }, { stat: 'critChance', value: 0.06 }], combatEffects: { cooldownReduction: 0.1 } },
  { id: 'of-the-veiled-heart', name: 'of the Veiled Heart', tier: 7, weight: 18, allowedSlots: ['armor', 'helm', 'boots', 'amulet'], minItemLevel: 10, mods: [{ stat: 'maxHp', value: 30 }, { stat: 'armor', value: 4 }], combatEffects: { statusStackBonus: 1, resonanceGainMultiplier: 1.15 } },
  { id: 'of-the-riftbreaker', name: 'of the Riftbreaker', tier: 7, weight: 17, allowedSlots: ['weapon', 'gloves', 'ring', 'amulet'], minItemLevel: 10, mods: [{ stat: 'attack', value: 8 }, { stat: 'critMultiplier', value: 0.28 }], combatEffects: { resonanceGainMultiplier: 1.35 } },
];

export const CURSES: readonly CurseDef[] = [
  { id: 'briar-oath', name: 'Briar Oath', description: 'Attack +4, but maximum health −12.', mods: [{ stat: 'attack', value: 4 }, { stat: 'maxHp', value: -12 }] },
  { id: 'hollow-heart', name: 'Hollow Heart', description: 'Armor +2, but critical chance −3%.', mods: [{ stat: 'armor', value: 2 }, { stat: 'critChance', value: -0.03 }] },
  { id: 'starved-galaxy', name: 'Starved Galaxy', description: 'Attack +5, but maximum health −18.', mods: [{ stat: 'attack', value: 5 }, { stat: 'maxHp', value: -18 }] },
  { id: 'null-oath', name: 'Null Oath', description: 'Armor +3, but critical chance −5%.', mods: [{ stat: 'armor', value: 3 }, { stat: 'critChance', value: -0.05 }] },
  { id: 'unending-echo', name: 'Unending Echo', description: 'Critical multiplier +0.2, but attack −3.', mods: [{ stat: 'critMultiplier', value: 0.2 }, { stat: 'attack', value: -3 }] },
];

export function getEquipmentSlotForItem(slot: ItemSlot, preferred?: 'ring1' | 'ring2'): 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'ring1' | 'ring2' | 'amulet' {
  if (slot === 'ring') return preferred ?? 'ring1';
  return slot;
}
