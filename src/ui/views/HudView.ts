import type { GameState } from '../../core/types';
import { getLevelProgress } from '../../progression/levelProgression';

export interface HudElements {
  readonly characterName: HTMLElement;
  readonly characterLevel: HTMLElement;
  readonly characterXp: HTMLElement;
  readonly characterXpFill: HTMLElement;
  readonly healthValue: HTMLElement;
  readonly healthFill: HTMLElement;
}

export function updatePlayerHud(state: Readonly<GameState>, elements: HudElements): void {
  const player = state.player;
  const progress = getLevelProgress(state.run.xp, player.level);
  elements.characterName.textContent = player.name.toUpperCase();
  elements.characterLevel.textContent = `LEVEL ${String(player.level).padStart(2, '0')}`;
  elements.characterXp.textContent = `${Math.floor(progress.current)} / ${progress.required} XP`;
  elements.characterXpFill.style.width = `${Math.round(progress.ratio * 100)}%`;
  elements.healthValue.textContent = `${player.hp} / ${player.maxHp}`;
  elements.healthFill.style.width = `${Math.max(0, player.hp / player.maxHp) * 100}%`;
}
