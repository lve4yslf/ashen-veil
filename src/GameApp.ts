import type { GameState, PlayerActionId } from './core/types';
import { createRandomSeed } from './core/rng';
import { movePlayer } from './engine/playerMovement';
import { InputManager } from './input/InputManager';
import { Camera } from './render/Camera';
import { CanvasRenderer } from './render/CanvasRenderer';
import { GameStore } from './store/gameStore';

type HudKey = 'health' | 'character' | 'fps' | 'position';
type HudPreferences = Record<HudKey, boolean>;

const HUD_STORAGE_KEY = 'ashen-veil.hud.v1';
const DEFAULT_HUD: HudPreferences = { health: false, character: false, fps: false, position: false };

function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing required element: #${id}`);
  return element as T;
}

function loadHudPreferences(): HudPreferences {
  try {
    const raw = localStorage.getItem(HUD_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_HUD };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return { ...DEFAULT_HUD };
    const value = parsed as Partial<HudPreferences>;
    return {
      health: value.health === true,
      character: value.character === true,
      fps: value.fps === true,
      position: value.position === true,
    };
  } catch {
    return { ...DEFAULT_HUD };
  }
}

export class GameApp {
  private readonly store: GameStore;
  private readonly renderer: CanvasRenderer;
  private readonly camera = new Camera();
  private readonly input: InputManager;
  private readonly canvas: HTMLCanvasElement;
  private readonly settingsPanel: HTMLElement;
  private readonly gameHud: HTMLElement;
  private readonly healthHud: HTMLElement;
  private readonly characterHud: HTMLElement;
  private readonly fpsHud: HTMLElement;
  private readonly positionHud: HTMLElement;
  private readonly interactionPrompt: HTMLElement;
  private readonly combatOverlay: HTMLElement;
  private readonly combatActions: HTMLElement;
  private readonly combatResult: HTMLElement;
  private readonly settingsButton: HTMLButtonElement;
  private readonly fullscreenButton: HTMLButtonElement;
  private readonly hudPreferences: HudPreferences;
  private animationFrame = 0;
  private previousTimestamp = 0;
  private fpsWindowStart = 0;
  private fpsWindowFrames = 0;
  private currentFps = 0;
  private settingsOpen = false;
  private lastCombatSignature = '';
  private lastPromptText = '';
  private unsubscribe: (() => void) | null = null;
  private destroyed = false;

  constructor() {
    this.store = new GameStore(createRandomSeed());
    this.canvas = getElement<HTMLCanvasElement>('game-canvas');
    this.renderer = new CanvasRenderer(this.canvas);
    this.settingsPanel = getElement('settings-panel');
    this.gameHud = getElement('game-hud');
    this.healthHud = getElement('hud-health');
    this.characterHud = getElement('hud-character');
    this.fpsHud = getElement('hud-fps');
    this.positionHud = getElement('hud-position');
    this.interactionPrompt = getElement('interaction-prompt');
    this.combatOverlay = getElement('combat-overlay');
    this.combatActions = getElement('combat-actions');
    this.combatResult = getElement('combat-result');
    this.settingsButton = getElement<HTMLButtonElement>('settings-button');
    this.fullscreenButton = getElement<HTMLButtonElement>('fullscreen-button');
    this.hudPreferences = loadHudPreferences();

    this.input = new InputManager(
      () => this.toggleSettings(),
      () => this.resetPlayerPosition(),
      () => this.interactWithNearestEnemy(),
      (action) => this.store.performCombatAction(action),
    );

    this.settingsButton.addEventListener('click', () => this.openSettings(true));
    getElement<HTMLButtonElement>('settings-close').addEventListener('click', () => this.closeSettings());
    this.fullscreenButton.addEventListener('click', () => this.toggleFullscreen());
    getElement<HTMLButtonElement>('combat-continue').addEventListener('click', () => this.store.closeVictory());
    getElement<HTMLButtonElement>('combat-retry').addEventListener('click', () => this.store.retryAfterDefeat());

    document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action as PlayerActionId | undefined;
        if (action) this.store.performCombatAction(action);
      });
    });

    document.querySelectorAll<HTMLInputElement>('[data-hud-setting]').forEach((input) => {
      const key = input.dataset.hudSetting as HudKey | undefined;
      if (!key) return;
      input.checked = this.hudPreferences[key];
      input.addEventListener('change', () => this.setHudPreference(key, input.checked));
    });

    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.unsubscribe = this.store.subscribe((state) => this.updateInterface(state));
    this.updateInterface(this.store.getState());
    this.updateFullscreenButton();
    this.animationFrame = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.animationFrame);
    this.unsubscribe?.();
    this.input.destroy();
    this.renderer.destroy();
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
  }

  private openSettings(requestFullscreen: boolean): void {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    this.input.clearMovement();
    this.settingsPanel.classList.remove('hidden');
    this.settingsPanel.setAttribute('aria-hidden', 'false');
    this.settingsButton.setAttribute('aria-expanded', 'true');
    this.store.setPaused(true);
    if (requestFullscreen) void this.enterFullscreen();
  }

  private closeSettings(): void {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    this.input.clearMovement();
    this.settingsPanel.classList.add('hidden');
    this.settingsPanel.setAttribute('aria-hidden', 'true');
    this.settingsButton.setAttribute('aria-expanded', 'false');
    this.store.setPaused(false);
    this.canvas.focus({ preventScroll: true });
  }

  private toggleSettings(): void {
    if (this.settingsOpen) this.closeSettings();
    else this.openSettings(false);
  }

  private async enterFullscreen(): Promise<void> {
    if (document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // Fullscreen is browser-controlled; the game still fills the entire viewport without it.
    }
  }

  private async toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen?.();
    } catch {
      // Keep the viewport layout usable if the browser declines the request.
    }
    this.updateFullscreenButton();
  }

  private onFullscreenChange = (): void => this.updateFullscreenButton();

  private updateFullscreenButton(): void {
    const isFullscreen = Boolean(document.fullscreenElement);
    this.fullscreenButton.textContent = isFullscreen ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN';
    this.fullscreenButton.setAttribute('aria-label', this.fullscreenButton.textContent);
  }

  private setHudPreference(key: HudKey, value: boolean): void {
    this.hudPreferences[key] = value;
    try {
      localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(this.hudPreferences));
    } catch {
      // HUD preferences remain available for this session if storage is blocked.
    }
    this.applyHudVisibility();
  }

  private applyHudVisibility(): void {
    const visibility: Record<HudKey, HTMLElement> = {
      health: this.healthHud,
      character: this.characterHud,
      fps: this.fpsHud,
      position: this.positionHud,
    };
    let anyVisible = false;
    for (const key of Object.keys(visibility) as HudKey[]) {
      visibility[key].classList.toggle('hidden', !this.hudPreferences[key]);
      anyVisible ||= this.hudPreferences[key];
    }
    this.gameHud.classList.toggle('hidden', !anyVisible);
    this.gameHud.setAttribute('aria-hidden', String(!anyVisible));
  }

  private resetPlayerPosition(): void {
    const state = this.store.getState();
    if (state.combat || this.settingsOpen) return;
    this.input.clearMovement();
    this.store.resetPlayerPosition();
  }

  private interactWithNearestEnemy(): void {
    const state = this.store.getState();
    if (state.combat || state.paused) return;
    const nearby = this.findNearestEnemy(state, 90);
    if (nearby) {
      this.input.clearMovement();
      this.store.startCombat(nearby.id);
    }
  }

  private findNearestEnemy(state: Readonly<GameState>, maxDistance: number): GameState['enemies'][number] | null {
    let nearest: GameState['enemies'][number] | null = null;
    let nearestDistance = maxDistance;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const distance = Math.hypot(enemy.position.x - state.player.position.x, enemy.position.y - state.player.position.y);
      if (distance < nearestDistance) {
        nearest = enemy;
        nearestDistance = distance;
      }
    }
    return nearest;
  }

  private updateInterface(state: Readonly<GameState>): void {
    this.applyHudVisibility();
    const healthRatio = Math.max(0, state.player.hp / state.player.maxHp);
    const healthBar = getElement<HTMLElement>('hud-health-fill');
    healthBar.style.width = `${healthRatio * 100}%`;
    healthBar.classList.toggle('low-health', healthRatio <= 0.3);
    getElement<HTMLElement>('hud-health-value').textContent = `${state.player.hp} / ${state.player.maxHp}`;
    getElement<HTMLElement>('hud-character-name').textContent = state.player.name.toUpperCase();
    getElement<HTMLElement>('hud-character-level').textContent = `LEVEL ${String(state.player.level).padStart(2, '0')}`;

    this.updatePosition(state);
    this.updateCombatInterface(state);
    this.updateInteractionPrompt(state);
  }

  private updatePosition(state: Readonly<GameState>): void {
    const tileX = Math.floor(state.player.position.x / state.map.tileSize);
    const tileY = Math.floor(state.player.position.y / state.map.tileSize);
    getElement<HTMLElement>('hud-position-value').textContent = `${String(tileX).padStart(2, '0')} : ${String(tileY).padStart(2, '0')}`;
  }

  private updateCombatInterface(state: Readonly<GameState>): void {
    const combat = state.combat;
    this.combatOverlay.classList.toggle('hidden', !combat);
    if (!combat) {
      this.lastCombatSignature = '';
      return;
    }

    const enemy = state.enemies.find((candidate) => candidate.id === combat.enemyId);
    if (!enemy) return;
    const signature = `${combat.turn}|${combat.result}|${combat.log.join('|')}|${enemy.hp}|${state.player.hp}|${enemy.statuses.map((status) => `${status.id}:${status.stacks}`).join(',')}`;
    if (signature === this.lastCombatSignature) return;
    this.lastCombatSignature = signature;

    getElement<HTMLElement>('combat-enemy-name').textContent = enemy.name.toUpperCase();
    getElement<HTMLElement>('combat-turn').textContent = `TURN ${String(combat.turn).padStart(2, '0')}`;
    getElement<HTMLElement>('combat-enemy-hp-fill').style.width = `${Math.max(0, enemy.hp / enemy.maxHp) * 100}%`;
    getElement<HTMLElement>('combat-enemy-hp-value').textContent = `${enemy.hp} / ${enemy.maxHp}`;
    getElement<HTMLElement>('combat-player-hp-value').textContent = `${state.player.hp} / ${state.player.maxHp}`;
    const statusText = enemy.statuses.length
      ? enemy.statuses.map((status) => `${status.id.toUpperCase()} ${status.stacks}`).join(' · ')
      : 'NO ACTIVE EFFECTS';
    getElement<HTMLElement>('combat-status').textContent = statusText;

    const logElement = getElement<HTMLUListElement>('combat-log');
    logElement.replaceChildren();
    for (const message of combat.log) {
      const item = document.createElement('li');
      item.textContent = message;
      logElement.append(item);
    }

    const finished = combat.result !== null;
    this.combatActions.classList.toggle('hidden', finished);
    this.combatResult.classList.toggle('hidden', !finished);
    if (combat.result === 'victory') {
      getElement<HTMLElement>('combat-result-title').textContent = 'VICTORY';
      getElement<HTMLElement>('combat-result-copy').textContent = `${enemy.name} has been defeated. The path is clear.`;
      getElement<HTMLButtonElement>('combat-continue').classList.remove('hidden');
      getElement<HTMLButtonElement>('combat-retry').classList.add('hidden');
    } else if (combat.result === 'defeat') {
      getElement<HTMLElement>('combat-result-title').textContent = 'EXPEDITION ENDED';
      getElement<HTMLElement>('combat-result-copy').textContent = 'The Wanderer has fallen. Restart this encounter to try again.';
      getElement<HTMLButtonElement>('combat-continue').classList.add('hidden');
      getElement<HTMLButtonElement>('combat-retry').classList.remove('hidden');
    }
  }

  private updateInteractionPrompt(state: Readonly<GameState>): void {
    const nearby = !state.combat && !state.paused ? this.findNearestEnemy(state, 90) : null;
    const message = nearby ? `E  /  ENGAGE ${nearby.name.toUpperCase()}` : '';
    if (message === this.lastPromptText) return;
    this.lastPromptText = message;
    this.interactionPrompt.textContent = message;
    this.interactionPrompt.classList.toggle('hidden', !message);
  }

  private frame = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDelta = this.previousTimestamp === 0 ? 0 : (timestamp - this.previousTimestamp) / 1000;
    const deltaSeconds = Math.min(rawDelta, 0.05);
    this.previousTimestamp = timestamp;

    const state = this.store.getState();
    if (!state.paused && !state.combat && deltaSeconds > 0) {
      const movement = this.input.getMovement();
      if (movement.x !== 0 || movement.y !== 0) {
        const player = movePlayer(state.player, movement, deltaSeconds, state.map);
        if (player !== state.player) this.store.setPlayer(player, false);
      }
    }

    const latestState = this.store.getState();
    if (this.hudPreferences.position) this.updatePosition(latestState);
    this.updateInteractionPrompt(latestState);
    const rect = this.canvas.getBoundingClientRect();
    const camera = this.camera.update(latestState.player, latestState.map, rect.width, rect.height, deltaSeconds);
    this.updateFrameRate(timestamp);
    this.renderer.render(latestState, camera);
    this.animationFrame = requestAnimationFrame(this.frame);
  };

  private updateFrameRate(timestamp: number): void {
    if (this.fpsWindowStart === 0) this.fpsWindowStart = timestamp;
    this.fpsWindowFrames += 1;
    const elapsed = timestamp - this.fpsWindowStart;
    if (elapsed >= 500) {
      this.currentFps = Math.round((this.fpsWindowFrames * 1000) / elapsed);
      this.fpsWindowStart = timestamp;
      this.fpsWindowFrames = 0;
      getElement<HTMLElement>('hud-fps-value').textContent = `${this.currentFps} FPS`;
    }
  }
}
