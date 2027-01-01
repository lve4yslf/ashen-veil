import type { CharacterId, ItemInstance, Rarity } from '../../core/types';
import { BASE_ITEMS } from '../../data/items';
import { CHARACTER_IDS, getCharacterDefinition } from '../../data/characters';
import { META_UPGRADES, getMetaInventoryCapacity, getMetaUpgradeCost, getMetaUpgradeLevel, type MetaProgression, type MetaUpgradeId } from '../../meta/metaProgression';
import { renderItemDetails, getItemRarityClass } from './InventoryView';

const escape = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
export type VaultRarityFilter = 'all' | Rarity;
export type VaultSortMode = 'newest' | 'rarity' | 'item-level';

export function renderSanctumUpgradeCards(meta: Readonly<MetaProgression>): string {
  return META_UPGRADES.map((upgrade) => {
    const level = getMetaUpgradeLevel(meta, upgrade.id);
    const cost = getMetaUpgradeCost(upgrade.id, level);
    const disabled = cost === null || meta.shards < cost;
    const costLabel = cost === null ? 'MAX RANK' : `${cost} VEIL SHARDS`;
    const nextEffect = cost === null ? 'Permanent rite fully awakened.' : upgrade.effect(level + 1);
    const pips = Array.from({ length: upgrade.maxLevel }, (_, index) => `<i class="rite-pip${index < level ? ' filled' : ''}"></i>`).join('');
    return `<article class="hub-upgrade-card"><div class="hub-upgrade-top"><span class="eyebrow">${escape(upgrade.id.toUpperCase())}</span><b>${level} / ${upgrade.maxLevel}</b></div><h3>${escape(upgrade.name)}</h3><div class="rite-pips" aria-label="Rank ${level} of ${upgrade.maxLevel}">${pips}</div><p>${escape(upgrade.description)}</p><small class="hub-upgrade-effect">NEXT · ${escape(nextEffect)}</small><button class="small-action" type="button" data-meta-upgrade="${upgrade.id}" ${disabled ? 'disabled' : ''}>${cost === null ? 'MAX RANK' : `PURCHASE · ${costLabel}`}</button></article>`;
  }).join('');
}

export function sortVaultItems(items: readonly ItemInstance[], filter: VaultRarityFilter, sort: VaultSortMode): ItemInstance[] {
  const rarityOrder: Record<Rarity, number> = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
  const filtered = items.filter((item) => filter === 'all' || item.rarity === filter).slice();
  if (sort === 'newest') return filtered.reverse();
  return filtered.sort((a, b) => sort === 'rarity'
    ? rarityOrder[b.rarity] - rarityOrder[a.rarity] || b.itemLevel - a.itemLevel
    : b.itemLevel - a.itemLevel || rarityOrder[b.rarity] - rarityOrder[a.rarity]);
}

export function renderSanctumItem(item: ItemInstance, actionMarkup = ''): string {
  const name = BASE_ITEMS[item.baseId]?.name ?? 'Unknown Relic';
  return `<article class="hub-item ${getItemRarityClass(item)}"><div class="hub-item-details"><span>${escape(item.rarity.toUpperCase())} · ILVL ${item.itemLevel}</span><strong>${escape(name)}</strong><div class="hub-item-preview">${renderItemDetails(item).replace(/<h3[\s\S]*?<\/h3>/, '').replace(/<p>[\s\S]*?<\/p>/, '')}</div></div>${actionMarkup}</article>`;
}

const CHARACTER_UNLOCK_HINTS: Partial<Record<CharacterId, string>> = {
  'veilstrider': 'Clear The Hollow Warden in the Verdant Verge.',
  'thornweaver': 'Clear The Iron Colossus in the Iron Highlands.',
  'hollow-heir': 'Clear The Bell Below in the Drowned Hollows.',
};

export function renderPartyRoster(meta: Readonly<MetaProgression>): string {
  return CHARACTER_IDS.map((id) => {
    const character = getCharacterDefinition(id);
    const unlocked = meta.unlockedCharacterIds.includes(id);
    const inParty = meta.activePartyIds.includes(id);
    const progress = meta.characters[id];
    const active = meta.activeLeaderId === id;
    const state = !unlocked ? 'SEALED' : active ? 'IN THE FIELD' : inParty ? `PARTY SLOT ${meta.activePartyIds.indexOf(id) + 1}` : 'UNLOCKED · RESERVE';
    return `<article class="roster-card${unlocked ? '' : ' locked'}${active ? ' active' : ''}"><img src="${character.portrait}" alt=""/><div class="roster-card-copy"><span class="eyebrow">${escape(character.role)}</span><strong>${escape(character.name)}</strong><small>${state}</small><p>${escape(unlocked ? character.passive : (CHARACTER_UNLOCK_HINTS[id] ?? 'A new story awaits.'))}</p>${unlocked ? `<small>LV ${progress.level} · ${Math.round(progress.currentHp)} HP</small>` : '<small>UNLOCK THROUGH THE CAMPAIGN</small>'}</div></article>`;
  }).join('');
}

export interface SanctumViewElements {
  shardCount: HTMLElement;
  goldCount: HTMLElement;
  record: HTMLElement;
  upgrades: HTMLElement;
  sharedInventory: HTMLElement;
  partyRoster: HTMLElement;
  inventoryCapacity: HTMLElement;
  rarityFilter: HTMLSelectElement;
  sortMode: HTMLSelectElement;
}

export interface SanctumViewCallbacks {
  onUpgrade(id: MetaUpgradeId): void;
  onDiscard(uid: string): void;
}

/** Owns Sanctum DOM rendering; all assets and equipped gear are account-persistent in v2. */
export class SanctumView {
  render(meta: Readonly<MetaProgression>, filter: VaultRarityFilter, sort: VaultSortMode, elements: SanctumViewElements, callbacks: SanctumViewCallbacks): void {
    elements.shardCount.textContent = String(meta.shards).padStart(4, '0');
    elements.goldCount.textContent = `${meta.gold} G`;
    elements.record.textContent = `${meta.totalRuns} EXPEDITIONS · ${meta.totalRoomsCleared} ROOMS CLEARED · ${meta.totalBossesDefeated} BOSSES · ${meta.totalDeaths} FALLS`;
    elements.upgrades.innerHTML = renderSanctumUpgradeCards(meta);
    elements.upgrades.querySelectorAll<HTMLButtonElement>('[data-meta-upgrade]').forEach((button) => button.addEventListener('click', () => callbacks.onUpgrade(button.dataset.metaUpgrade as MetaUpgradeId)));

    elements.rarityFilter.value = filter;
    elements.sortMode.value = sort;
    const items = sortVaultItems(meta.sharedInventory, filter, sort);
    elements.sharedInventory.innerHTML = items.length
      ? items.map((item) => renderSanctumItem(item, `<button class="small-action danger-action" type="button" data-vault-discard="${escape(item.uid)}">DISCARD</button>`)).join('')
      : '<div class="empty-state">Your shared vault is empty.<br/>Claim a relic during an expedition and it will remain here permanently.</div>';
    elements.sharedInventory.querySelectorAll<HTMLButtonElement>('[data-vault-discard]').forEach((button) => button.addEventListener('click', () => callbacks.onDiscard(button.dataset.vaultDiscard ?? '')));
    elements.inventoryCapacity.textContent = `${meta.sharedInventory.length} / ${getMetaInventoryCapacity(meta)} ACCOUNT RELICS`;
    elements.partyRoster.innerHTML = renderPartyRoster(meta);
  }
}
