import type { CharacterId } from '../../core/types';
import { getCharacterDefinition, getCharacterStatsAtLevel } from '../../data/characters';
import { getItemStatMods } from '../../engine/items/itemStats';
import { getMetaStatBonuses, type MetaProgression } from '../../meta/metaProgression';

function getMaxHp(meta: Readonly<MetaProgression>, id: CharacterId): number {
  const progress = meta.characters[id];
  const base = getCharacterStatsAtLevel(id, progress.level);
  const bonuses = getMetaStatBonuses(meta);
  let equipmentHp = 0;
  for (const item of Object.values(progress.equipment)) if (item) equipmentHp += getItemStatMods(item).maxHp ?? 0;
  return Math.max(1, base.maxHp + bonuses.maxHp + equipmentHp);
}

export function renderPartyDock(meta: Readonly<MetaProgression>, currentId: CharacterId, swapCooldownMs: number): string {
  if (meta.activePartyIds.length <= 1) return '';
  return meta.activePartyIds.map((id, index) => {
    const character = getCharacterDefinition(id);
    const progress = meta.characters[id];
    const maxHp = getMaxHp(meta, id);
    const hp = Math.max(0, Math.min(maxHp, progress.currentHp));
    const ratio = hp / maxHp;
    const active = id === currentId;
    const down = hp <= 0;
    const cooling = !active && swapCooldownMs > 0;
    const condition = down ? 'DOWN' : active ? 'ACTIVE' : cooling ? 'RECHARGING' : `${Math.round(ratio * 100)}%`;
    return `<button type="button" class="party-dock-slot${active ? ' active' : ''}${down ? ' down' : ''}${cooling ? ' cooling' : ''}" data-party-slot="${index}" data-party-active="${active}" data-party-down="${down}" data-party-hp="${Math.round(ratio * 100)}%" aria-label="Switch to ${character.name}, slot ${index + 1}, ${condition}" ${down || active || cooling ? 'disabled' : ''}><span class="party-dock-key">${index + 1}</span><img src="${character.portrait}" alt=""/><span class="party-dock-meter"><i style="width:${ratio * 100}%"></i></span><small data-party-state>${down ? '✖' : condition}</small>${down ? '<span class="party-dock-skull">☠</span>' : ''}<span class="party-dock-cooldown"></span></button>`;
  }).join('');
}
