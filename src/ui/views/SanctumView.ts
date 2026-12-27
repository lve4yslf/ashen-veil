import type { ItemInstance, Rarity } from '../../core/types';
import { BASE_ITEMS } from '../../data/items';
import { META_UPGRADES, getMetaUpgradeCost, getMetaUpgradeLevel, PREPARED_CAPACITY, STASH_CAPACITY, type MetaProgression, type MetaUpgradeId } from '../../meta/metaProgression';
import { renderItemDetails, getItemRarityClass } from './InventoryView';

const escape = (value: string): string => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
export type VaultRarityFilter = 'all' | Rarity;
export type VaultSortMode = 'newest' | 'rarity' | 'item-level';

export function renderSanctumUpgradeCards(meta: Readonly<MetaProgression>): string {
  return META_UPGRADES.map((upgrade) => {
    const level = getMetaUpgradeLevel(meta, upgrade.id);
    const cost = getMetaUpgradeCost(upgrade.id, level);
    const disabled = cost === null || meta.shards < cost;
    const progress = `${level} / ${upgrade.maxLevel}`;
    const costLabel = cost === null ? 'MAX RANK' : `${cost} VEIL SHARDS`;
    const nextEffect = cost === null ? 'Permanent rite fully awakened.' : upgrade.effect(level + 1);
    return `<article class="hub-upgrade-card"><div class="hub-upgrade-top"><span class="eyebrow">${escape(upgrade.id.toUpperCase())}</span><b>${progress}</b></div><h3>${escape(upgrade.name)}</h3><p>${escape(upgrade.description)}</p><small class="hub-upgrade-effect">NEXT · ${escape(nextEffect)}</small><button class="small-action" type="button" data-meta-upgrade="${upgrade.id}" ${disabled ? 'disabled' : ''}>${cost === null ? 'MAX RANK' : `PURCHASE · ${costLabel}`}</button></article>`;
  }).join('');
}

export function sortVaultItems(items: readonly ItemInstance[], filter: VaultRarityFilter, sort: VaultSortMode): ItemInstance[] {
  const rarityOrder: Record<Rarity, number> = { legendary: 5, epic: 4, rare: 3, uncommon: 2, common: 1 };
  const filtered = items.filter((item) => filter === 'all' || item.rarity === filter).slice();
  if (sort === 'newest') return filtered.reverse();
  return filtered.sort((a, b) => {
    if (sort === 'rarity') return rarityOrder[b.rarity] - rarityOrder[a.rarity] || b.itemLevel - a.itemLevel;
    return b.itemLevel - a.itemLevel || rarityOrder[b.rarity] - rarityOrder[a.rarity];
  });
}

export function renderSanctumItem(item: ItemInstance, actionMarkup: string): string {
  const name = BASE_ITEMS[item.baseId]?.name ?? 'Unknown Relic';
  return `<article class="hub-item ${getItemRarityClass(item)}"><div class="hub-item-details"><span>${escape(item.rarity.toUpperCase())} · ILVL ${item.itemLevel}</span><strong>${escape(name)}</strong><div class="hub-item-preview">${renderItemDetails(item).replace(/<h3[\s\S]*?<\/h3>/, '').replace(/<p>[\s\S]*?<\/p>/, '')}</div></div>${actionMarkup}</article>`;
}


export interface SanctumViewElements {
  shardCount: HTMLElement;
  record: HTMLElement;
  upgrades: HTMLElement;
  stash: HTMLElement;
  prepared: HTMLElement;
  stashCapacity: HTMLElement;
  preparedCapacity: HTMLElement;
  rarityFilter: HTMLSelectElement;
  sortMode: HTMLSelectElement;
}

export interface SanctumViewCallbacks {
  onUpgrade(id: MetaUpgradeId): void;
  onPrepare(uid: string): void;
  onReturn(uid: string): void;
}

/** Owns all Sanctum DOM rendering; GameApp only supplies state and actions. */
export class SanctumView {
  render(meta: Readonly<MetaProgression>, filter: VaultRarityFilter, sort: VaultSortMode, elements: SanctumViewElements, callbacks: SanctumViewCallbacks): void {
    elements.shardCount.textContent = String(meta.shards).padStart(4, '0');
    elements.record.textContent = `${meta.totalRuns} EXPEDITIONS · ${meta.totalRoomsCleared} ROOMS CLEARED · ${meta.totalBossesDefeated} BOSSES · ${meta.totalDeaths} FALLS`;
    elements.upgrades.innerHTML = renderSanctumUpgradeCards(meta);
    elements.upgrades.querySelectorAll<HTMLButtonElement>('[data-meta-upgrade]').forEach((button) => button.addEventListener('click', () => callbacks.onUpgrade(button.dataset.metaUpgrade as MetaUpgradeId)));

    elements.rarityFilter.value = filter;
    elements.sortMode.value = sort;
    const filtered = sortVaultItems(meta.stash, filter, sort);
    elements.stash.innerHTML = filtered.length ? filtered.map((item) => renderSanctumItem(item, `<button class="small-action" type="button" data-prepare-item="${escape(item.uid)}" ${meta.preparedItems.length >= PREPARED_CAPACITY ? 'disabled' : ''}>PREPARE</button>`)).join('') : '<div class="empty-state">No relics match this filter.<br/>Change rarity or secure more items during an expedition.</div>';
    elements.stash.querySelectorAll<HTMLButtonElement>('[data-prepare-item]').forEach((button) => button.addEventListener('click', () => callbacks.onPrepare(button.dataset.prepareItem ?? '')));

    elements.prepared.innerHTML = meta.preparedItems.length ? meta.preparedItems.map((item) => renderSanctumItem(item, `<button class="small-action" type="button" data-return-prepared="${escape(item.uid)}">RETURN</button>`)).join('') : '<div class="empty-state">No items prepared.<br/>Prepare up to three relics before your next expedition.</div>';
    elements.prepared.querySelectorAll<HTMLButtonElement>('[data-return-prepared]').forEach((button) => button.addEventListener('click', () => callbacks.onReturn(button.dataset.returnPrepared ?? '')));
    elements.stashCapacity.textContent = `${meta.stash.length} / ${STASH_CAPACITY} STORED`;
    elements.preparedCapacity.textContent = `${meta.preparedItems.length} / ${PREPARED_CAPACITY} PREPARED`;
  }
}
