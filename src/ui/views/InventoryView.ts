import type { CharacterId, EquipmentSlot, EquipmentState, GameState, ItemInstance, StatId } from '../../core/types';
import { AFFIXES, BASE_ITEMS, CURSES } from '../../data/items';
import { getCharacterDefinition, getCharacterStatsAtLevel } from '../../data/characters';
import { getItemStatMods } from '../../engine/items/itemStats';
import { getMetaInventoryCapacity, getMetaStatBonuses, type MetaProgression } from '../../meta/metaProgression';
import { getLevelProgress } from '../../progression/levelProgression';
import { getBiomeDefinition } from '../../data/biomes';

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Weapon', armor: 'Armor', helm: 'Head', gloves: 'Hands', boots: 'Feet', ring1: 'Ring I', ring2: 'Ring II', amulet: 'Amulet',
};
const STAT_LABELS: Record<StatId, string> = { attack: 'ATK', armor: 'ARM', maxHp: 'HP', critChance: 'CRIT', critMultiplier: 'CRIT DMG' };
const escape = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);

export function getItemName(item: ItemInstance): string { return BASE_ITEMS[item.baseId]?.name ?? 'Unknown Relic'; }
export function getItemRarityClass(item: ItemInstance): string { return `rarity-${item.rarity}`; }
export function getItemStatValues(item: ItemInstance): Partial<Record<StatId, number>> { return getItemStatMods(item); }

export function formatItemStatValues(values: Partial<Record<StatId, number>>): string {
  return (Object.keys(values) as StatId[]).map((key) => {
    const value = values[key] ?? 0;
    return `${STAT_LABELS[key]} ${value > 0 ? '+' : ''}${key === 'critChance' ? `${Math.round(value * 100)}%` : Number(value.toFixed(1))}`;
  }).join(' · ');
}

export function renderItemDetails(item: ItemInstance, equipment?: EquipmentState): string {
  const base = BASE_ITEMS[item.baseId];
  if (!base) return '<span class="item-rarity">UNKNOWN RELIC</span><h3>Uncatalogued Item</h3>';
  const curse = item.curseId ? CURSES.find((entry) => entry.id === item.curseId) : undefined;
  const affixNames = item.affixIds.map((id) => AFFIXES.find((affix) => affix.id === id)?.name).filter((name): name is string => Boolean(name));
  const tooltip = `${base.description}${affixNames.length ? ` Affixes: ${affixNames.join(', ')}.` : ''}${curse ? ` Curse: ${curse.description}` : ''}`;
  const values = getItemStatValues(item);
  const comparison = equipment ? renderItemComparison(item, equipment) : '';
  const combatEffects = item.affixIds.map((id) => AFFIXES.find((affix) => affix.id === id)?.combatEffects).filter(Boolean);
  const effectLabels = combatEffects.flatMap((effects) => {
    if (!effects) return [];
    return [
      effects.cooldownReduction ? `COOLDOWN −${Math.round(effects.cooldownReduction * 100)}%` : '',
      effects.statusStackBonus ? `STATUS STACK +${effects.statusStackBonus}` : '',
      effects.resonanceGainMultiplier ? `RESONANCE +${Math.round((effects.resonanceGainMultiplier - 1) * 100)}%` : '',
    ].filter(Boolean);
  });
  return `<span class="item-rarity">${escape(item.rarity.toUpperCase())} · ${escape(base.slot.toUpperCase())} · ILVL ${item.itemLevel}</span><h3 title="${escape(tooltip)}">${escape(base.name)}</h3><p>${escape(base.description)}</p><div class="item-mods">${escape(formatItemStatValues(values) || 'NO STAT MODIFIERS')}${affixNames.length ? `<br/>${escape(affixNames.join(' · '))}` : ''}${effectLabels.length ? `<br/><strong class="item-combat-effects">${escape(effectLabels.join(' · '))}</strong>` : ''}</div>${curse ? `<div class="item-curse">CURSED · ${escape(curse.name)}<br/>${escape(curse.description)}</div>` : ''}${comparison}`;
}

function renderItemComparison(item: ItemInstance, equipment: EquipmentState): string {
  const base = BASE_ITEMS[item.baseId];
  if (!base) return '';
  const slots: EquipmentSlot[] = base.slot === 'ring' ? ['ring1', 'ring2'] : [base.slot];
  const candidate = getItemStatValues(item);
  const keys: StatId[] = ['attack', 'armor', 'maxHp', 'critChance', 'critMultiplier'];
  const comparisons = slots.map((slot) => {
    const equipped = equipment[slot];
    if (!equipped) return `<div class="comparison-line"><b>${escape(SLOT_LABELS[slot].toUpperCase())}</b><span class="comparison-neutral">EMPTY SLOT</span></div>`;
    const current = getItemStatValues(equipped);
    const deltas = keys.map((key) => {
      const difference = (candidate[key] ?? 0) - (current[key] ?? 0);
      if (Math.abs(difference) < 0.0001) return '';
      const value = key === 'critChance' ? `${Math.round(Math.abs(difference) * 100)}%` : `${Number(Math.abs(difference).toFixed(1))}`;
      const positive = difference > 0;
      return `<span class="${positive ? 'positive' : 'negative'}">${escape(STAT_LABELS[key])} ${positive ? '+' : '−'}${value} ${positive ? '▲' : '▼'}</span>`;
    }).filter(Boolean);
    return `<div class="comparison-line"><b>${escape(SLOT_LABELS[slot].toUpperCase())}</b>${deltas.length ? deltas.join('') : '<span class="comparison-neutral">NO STAT CHANGE</span>'}</div>`;
  });
  return `<div class="item-comparison"><small>COMPARE TO EQUIPPED</small>${comparisons.join('')}</div>`;
}

export interface InventoryViewElements {
  equipmentGrid: HTMLElement;
  inventoryGrid: HTMLElement;
  inventorySummary: HTMLElement;
  packCount: HTMLElement;
  characterOverview: HTMLElement;
  characterTabs: HTMLElement;
  statSummary: HTMLElement;
}

export interface InventoryViewCallbacks {
  onSelectCharacter(characterId: CharacterId): void;
  onUnequip(slot: EquipmentSlot, characterId: CharacterId): void;
  onEquip(uid: string, characterId: CharacterId): void;
  onEquipRing(uid: string, slot: 'ring1' | 'ring2', characterId: CharacterId): void;
  onDiscard(uid: string): void;
}

export type InventorySlotFilter = 'all' | 'weapon' | 'armor' | 'accessory';
export type InventoryRarityFilter = 'all' | ItemInstance['rarity'];
export type InventorySortMode = 'newest' | 'rarity' | 'item-level';
const RARITY_ORDER: Record<ItemInstance['rarity'], number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };

function getCharacterSheet(meta: Readonly<MetaProgression>, characterId: CharacterId) {
  const progress = meta.characters[characterId];
  const base = getCharacterStatsAtLevel(characterId, progress.level);
  const permanent = getMetaStatBonuses(meta);
  const totals: Partial<Record<StatId, number>> = {};
  for (const item of Object.values(progress.equipment)) {
    if (!item) continue;
    const mods = getItemStatMods(item);
    for (const stat of Object.keys(mods) as StatId[]) totals[stat] = (totals[stat] ?? 0) + (mods[stat] ?? 0);
  }
  return {
    progress,
    maxHp: Math.max(1, base.maxHp + permanent.maxHp + (totals.maxHp ?? 0)),
    attack: Math.max(1, base.attack + permanent.attack + (totals.attack ?? 0)),
    armor: Math.max(0, base.armor + permanent.armor + (totals.armor ?? 0)),
    critChance: Math.max(0, Math.min(0.75, base.critChance + (totals.critChance ?? 0))),
    critMultiplier: Math.max(1, base.critMultiplier + (totals.critMultiplier ?? 0)),
    speed: base.speed,
  };
}

export class InventoryView {
  private slotFilter: InventorySlotFilter = 'all';
  private rarityFilter: InventoryRarityFilter = 'all';
  private sortMode: InventorySortMode = 'newest';
  private selectedCharacterId: CharacterId = 'ashen-vanguard';

  setFilters(slot: InventorySlotFilter, rarity: InventoryRarityFilter, sort: InventorySortMode): void {
    this.slotFilter = slot; this.rarityFilter = rarity; this.sortMode = sort;
  }

  selectCharacter(characterId: CharacterId): void { this.selectedCharacterId = characterId; }

  render(state: Readonly<GameState>, meta: Readonly<MetaProgression>, elements: InventoryViewElements, callbacks: InventoryViewCallbacks): void {
    if (!meta.unlockedCharacterIds.includes(this.selectedCharacterId)) this.selectedCharacterId = meta.activeLeaderId;
    const characterId = this.selectedCharacterId;
    const character = getCharacterDefinition(characterId);
    const sheet = getCharacterSheet(meta, characterId);
    const equipment = sheet.progress.equipment;
    const inventory = meta.sharedInventory;
    const equipmentOrder: EquipmentSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring1', 'ring2', 'amulet'];

    elements.characterTabs.innerHTML = meta.unlockedCharacterIds.map((id) => {
      const entry = getCharacterDefinition(id);
      const selected = id === characterId;
      const active = id === meta.activeLeaderId;
      const hp = meta.characters[id].currentHp;
      const maxHp = getCharacterSheet(meta, id).maxHp;
      return `<button type="button" class="inventory-character-tab${selected ? ' selected' : ''}${active ? ' active-leader' : ''}" data-inventory-character="${id}" aria-pressed="${selected}"><img src="${entry.portrait}" alt=""/><span><b>${escape(entry.name)}</b><small>${active ? 'IN FIELD' : `${Math.max(0, hp)} / ${maxHp} HP`}</small></span></button>`;
    }).join('');
    elements.characterTabs.querySelectorAll<HTMLButtonElement>('[data-inventory-character]').forEach((button) => button.addEventListener('click', () => {
      const id = button.dataset.inventoryCharacter;
      if (id && meta.unlockedCharacterIds.includes(id as CharacterId)) callbacks.onSelectCharacter(id as CharacterId);
    }));

    elements.equipmentGrid.innerHTML = equipmentOrder.map((slot) => {
      const item = equipment[slot];
      const name = item ? getItemName(item) : 'Empty';
      const rarityClass = item ? ` ${getItemRarityClass(item)}` : '';
      const title = item ? `${name} · ${item.rarity.toUpperCase()} · ILVL ${item.itemLevel}` : `${SLOT_LABELS[slot]} · Empty`;
      return `<button class="equipment-slot${rarityClass}" type="button" title="${escape(title)}" data-unequip="${slot}" ${item && inventory.length < getMetaInventoryCapacity(meta) ? '' : 'disabled'}><small>${SLOT_LABELS[slot]}</small><strong>${escape(name)}</strong></button>`;
    }).join('');
    elements.equipmentGrid.querySelectorAll<HTMLButtonElement>('[data-unequip]').forEach((button) => button.addEventListener('click', () => callbacks.onUnequip(button.dataset.unequip as EquipmentSlot, characterId)));

    const visibleItems = inventory.filter((item) => {
      if (this.rarityFilter !== 'all' && item.rarity !== this.rarityFilter) return false;
      const slot = BASE_ITEMS[item.baseId]?.slot;
      if (this.slotFilter === 'weapon' && slot !== 'weapon') return false;
      if (this.slotFilter === 'armor' && !['armor', 'helm', 'gloves', 'boots'].includes(slot ?? '')) return false;
      if (this.slotFilter === 'accessory' && !['ring', 'amulet'].includes(slot ?? '')) return false;
      return true;
    });
    if (this.sortMode === 'newest') visibleItems.reverse();
    else if (this.sortMode === 'rarity') visibleItems.sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity] || b.itemLevel - a.itemLevel);
    else visibleItems.sort((a, b) => b.itemLevel - a.itemLevel || RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
    elements.inventoryGrid.innerHTML = visibleItems.length
      ? visibleItems.map((item) => this.renderItemCard(item, equipment)).join('')
      : inventory.length ? '<div class="empty-state">No relics match these filters.</div>' : `<div class="empty-state">Your shared vault is empty.<br/>Claim relics from ${escape(getBiomeDefinition(state.run.biomeIndex).name)} to keep them permanently.</div>`;
    elements.inventoryGrid.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((button) => button.addEventListener('click', () => callbacks.onEquip(button.dataset.equip ?? '', characterId)));
    elements.inventoryGrid.querySelectorAll<HTMLButtonElement>('[data-equip-ring]').forEach((button) => button.addEventListener('click', () => callbacks.onEquipRing(button.dataset.equipRing ?? '', button.dataset.ringSlot as 'ring1' | 'ring2', characterId)));
    elements.inventoryGrid.querySelectorAll<HTMLButtonElement>('[data-discard]').forEach((button) => button.addEventListener('click', () => callbacks.onDiscard(button.dataset.discard ?? '')));

    elements.inventorySummary.textContent = `${inventory.length} / ${getMetaInventoryCapacity(meta)} SHARED INVENTORY · ${meta.gold} ACCOUNT GOLD`;
    elements.packCount.textContent = `${String(inventory.length).padStart(2, '0')} / ${getMetaInventoryCapacity(meta)}`;
    const skillList = Object.values(character.skills).filter(Boolean).map((skill) => `<span><b>${skill!.key}</b><strong>${escape(skill!.name)}</strong><small>${escape(skill!.description)}</small></span>`).join('');
    elements.characterOverview.innerHTML = `<div class="character-overview-heading"><img src="${character.portrait}" alt=""/><div><span class="eyebrow">${escape(character.role)}</span><h3>${escape(character.name)}</h3><p>${escape(character.title)}</p></div></div><div class="character-passive"><strong>${escape(character.passiveName)}</strong><span>${escape(character.passive)}</span></div><div class="character-skill-list">${skillList}</div>`;
    const levelProgress = getLevelProgress(sheet.progress.xp, sheet.progress.level);
    elements.statSummary.innerHTML = `<span>LEVEL <strong>${sheet.progress.level}</strong></span><span>XP <strong>${Math.floor(levelProgress.current)} / ${levelProgress.required}</strong></span><span>GOLD <strong>${meta.gold}</strong></span><span>VITALITY <strong>${sheet.progress.currentHp} / ${sheet.maxHp}</strong></span><span>ATTACK <strong>${sheet.attack}</strong></span><span>ARMOR <strong>${sheet.armor}</strong></span><span>CRITICAL <strong>${Math.round(sheet.critChance * 100)}%</strong></span><span>CRIT DMG <strong>${sheet.critMultiplier.toFixed(2)}×</strong></span>`;
  }

  private renderItemCard(item: ItemInstance, equipment: EquipmentState): string {
    const base = BASE_ITEMS[item.baseId];
    const actionMarkup = base?.slot === 'ring'
      ? `<div class="item-actions"><button class="small-action" type="button" data-equip-ring="${escape(item.uid)}" data-ring-slot="ring1">EQUIP RING I</button><button class="small-action" type="button" data-equip-ring="${escape(item.uid)}" data-ring-slot="ring2">EQUIP RING II</button><button class="small-action danger-action" type="button" data-discard="${escape(item.uid)}">DISCARD</button></div>`
      : `<div class="item-actions"><button class="small-action" type="button" data-equip="${escape(item.uid)}">EQUIP</button><button class="small-action danger-action" type="button" data-discard="${escape(item.uid)}">DISCARD</button></div>`;
    return `<article class="item-card ${getItemRarityClass(item)}">${renderItemDetails(item, equipment)}${actionMarkup}</article>`;
  }
}
