import type { CharacterId, EquipmentSlot, GameState, ItemInstance, RoomNode, StatId, StatMod } from './core/types';
import { createRandomSeed } from './core/rng';
import { ActionCombatController, getCombatDamageMultiplier, type ActionSkillId, type ActionSwingType, type CombatMode } from './engine/combat/actionCombatController';
import { InputManager } from './input/InputManager';
import { Camera } from './render/Camera';
import { CanvasRenderer } from './render/CanvasRenderer';
import { GameStore, type EventChoice } from './store/gameStore';
import { SaveManager } from './save/saveManager';
import { getAvailableRooms, roomLabel } from './engine/rooms/roomGraph';
import { AFFIXES, BASE_ITEMS, CURSES } from './data/items';
import { DEFAULT_CHARACTER_ID, getCharacterDefinition, isCharacterId } from './data/characters';

 type HudKey = 'health' | 'character' | 'fps' | 'position';
type HudPreferences = Record<HudKey, boolean>;
const HUD_STORAGE_KEY = 'ashen-veil.hud.v1';
const COMBAT_MODE_STORAGE_KEY = 'ashen-veil.combat-mode.v1';
const CHARACTER_STORAGE_KEY = 'ashen-veil.character.v1';
const DEFAULT_HUD: HudPreferences = { health: false, character: false, fps: false, position: false };
const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: 'Weapon', armor: 'Armor', helm: 'Head', gloves: 'Hands', boots: 'Feet', ring1: 'Ring I', ring2: 'Ring II', amulet: 'Amulet',
};
const ROOM_SYMBOLS: Record<string, string> = { start: '⌂', combat: '⚔', treasure: '◇', event: '✧', rest: '♨', elite: '♜', boss: '☠' };
const ROOM_ICON_PATHS: Partial<Record<RoomNode['type'], string>> = { combat: '/assets/ui/icons/sword.png', treasure: '/assets/ui/icons/chest.png', event: '/assets/ui/icons/potion.png', rest: '/assets/ui/icons/campfire.png', elite: '/assets/ui/icons/shield.png', boss: '/assets/ui/icons/skull.png' };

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
    return { health: value.health === true, character: value.character === true, fps: value.fps === true, position: value.position === true };
  } catch { return { ...DEFAULT_HUD }; }
}
function loadCombatMode(): CombatMode {
  try { return localStorage.getItem(COMBAT_MODE_STORAGE_KEY) === 'advanced' ? 'advanced' : 'beginner'; }
  catch { return 'beginner'; }
}

function loadSelectedCharacter(): CharacterId {
  try {
    const stored = localStorage.getItem(CHARACTER_STORAGE_KEY);
    return isCharacterId(stored) ? stored : DEFAULT_CHARACTER_ID;
  } catch { return DEFAULT_CHARACTER_ID; }
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

export class GameApp {
  private readonly store = new GameStore(createRandomSeed());
  private readonly renderer: CanvasRenderer;
  private readonly camera = new Camera();
  private readonly actionController = new ActionCombatController();
  private combatMode: CombatMode = loadCombatMode();
  private selectedCharacterId: CharacterId = loadSelectedCharacter();
  private readonly input: InputManager;
  private readonly canvas: HTMLCanvasElement;
  private readonly settingsPanel = getElement<HTMLElement>('settings-panel');
  private readonly gameHud = getElement<HTMLElement>('game-hud');
  private readonly healthHud = getElement<HTMLElement>('hud-health');
  private readonly characterHud = getElement<HTMLElement>('hud-character');
  private readonly fpsHud = getElement<HTMLElement>('hud-fps');
  private readonly positionHud = getElement<HTMLElement>('hud-position');
  private readonly interactionPrompt = getElement<HTMLElement>('interaction-prompt');
  private readonly combatOverlay = getElement<HTMLElement>('combat-overlay');
  private readonly combatResult = getElement<HTMLElement>('combat-result');
  private readonly settingsButton = getElement<HTMLButtonElement>('settings-button');
  private readonly fullscreenButton = getElement<HTMLButtonElement>('fullscreen-button');
  private readonly actionHud = getElement<HTMLElement>('action-hud');
  private readonly actionTarget = getElement<HTMLElement>('action-target-name');
  private pointerPosition = { x: 0, y: 0 };
  private attackHeld = false;
  private pendingSkills: ActionSkillId[] = [];
  private pendingDodge = false;
  private pendingTargetCycle = false;
  private pendingTargetPick = false;
  private currentCamera = { x: 0, y: 0 };
  private currentAimDirection = { x: 1, y: 0 };
  private selectedTargetId: string | null = null;
  private cooldownHudTimestamp = 0;
  private lastMovementSaveTimestamp = 0;
  private lastDodging = false;
  private lastSwing: { type: ActionSwingType; direction: { x: number; y: number }; at: number } | null = null;
  private readonly hudPreferences = loadHudPreferences();
  private readonly saveManager = new SaveManager();
  private unsubscribe: (() => void) | null = null;
  private animationFrame = 0;
  private previousTimestamp = 0;
  private fpsWindowStart = 0;
  private fpsWindowFrames = 0;
  private currentFps = 0;
  private settingsOpen = false;
  private mapOpen = false;
  private inventoryOpen = false;
  private rewardOpen = false;
  private choiceOpen = false;
  private mapDismissedForRoom: string | null = null;
  private choiceDismissedForRoom: string | null = null;
  private menuOpen = true;
  private playing = false;
  private canContinue = false;
  private canPersist = false;
  private persistenceReady = false;
  private saveQueue: Promise<void> = Promise.resolve();
  private lastCombatSignature = '';
  private lastPromptText = '';
  private lastToast = '';
  private lastRunMessage = '';
  private toastTimer = 0;
  private destroyed = false;

  constructor() {
    this.canvas = getElement<HTMLCanvasElement>('game-canvas');
    this.renderer = new CanvasRenderer(this.canvas);
    this.input = new InputManager(() => this.toggleSettings());
    this.bindEvents();
    getElement<HTMLElement>('combat-mode-summary').textContent = this.combatMode === 'beginner'
      ? 'Aiming assistance ON · 5% lower player damage'
      : 'Free aim and target selection · full player damage';
    this.applyHudVisibility();
    this.updateCharacterSelection();
    this.updateFullscreenButton();
    getElement<HTMLButtonElement>('new-run-button').disabled = true;
    getElement<HTMLButtonElement>('continue-button').disabled = true;
    this.updateInterface(this.store.getState());
    this.initializePersistence();
    this.animationFrame = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.animationFrame);
    window.clearTimeout(this.toastTimer);
    this.unsubscribe?.();
    this.input.destroy();
    this.renderer.destroy();
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    window.removeEventListener('keydown', this.onPanelHotkeys);
    window.removeEventListener('keydown', this.onActionHotkeys);
    window.removeEventListener('pointerup', this.onGlobalPointerUp);
    window.removeEventListener('blur', this.onWindowBlur);
  }

  private bindEvents(): void {
    this.settingsButton.addEventListener('click', () => this.openSettings(false));
    getElement<HTMLButtonElement>('settings-close').addEventListener('click', () => this.closeSettings());
    this.canvas.addEventListener('pointermove', this.onCanvasPointerMove);
    this.canvas.addEventListener('pointerdown', this.onCanvasPointerDown);
    this.canvas.addEventListener('contextmenu', this.onCanvasContextMenu);
    window.addEventListener('pointerup', this.onGlobalPointerUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('keydown', this.onActionHotkeys);
    document.querySelectorAll<HTMLInputElement>('[data-combat-mode]').forEach((radio) => {
      radio.checked = radio.dataset.combatMode === this.combatMode;
      radio.addEventListener('change', () => { if (radio.checked && radio.dataset.combatMode) this.setCombatMode(radio.dataset.combatMode as CombatMode); });
    });
    this.fullscreenButton.addEventListener('click', () => { void this.toggleFullscreen(); });
    getElement<HTMLButtonElement>('map-button').addEventListener('click', () => this.toggleMap());
    getElement<HTMLButtonElement>('inventory-button').addEventListener('click', () => this.toggleInventory());
    getElement<HTMLButtonElement>('new-run-button').addEventListener('click', () => this.startNewRun());
    document.querySelectorAll<HTMLButtonElement>('[data-character-select]').forEach((button) => {
      button.addEventListener('click', () => this.selectCharacter(button.dataset.characterSelect ?? ''));
    });
    getElement<HTMLButtonElement>('continue-button').addEventListener('click', () => this.continueRun());
    getElement<HTMLButtonElement>('menu-export-button').addEventListener('click', () => { void this.exportSave(); });
    getElement<HTMLButtonElement>('settings-export-button').addEventListener('click', () => { void this.exportSave(); });
    getElement<HTMLInputElement>('import-save-input').addEventListener('change', (event) => { void this.importSave(event); });
    getElement<HTMLInputElement>('settings-import-input').addEventListener('change', (event) => { void this.importSave(event); });
    getElement<HTMLButtonElement>('victory-menu-button').addEventListener('click', () => this.returnToMenu());
    getElement<HTMLButtonElement>('combat-continue').addEventListener('click', () => this.store.closeVictory());
    getElement<HTMLButtonElement>('leave-loot-button').addEventListener('click', () => this.closeModal('reward-overlay'));
    getElement<HTMLButtonElement>('combat-retry').addEventListener('click', () => { this.resetActionState(); this.store.retryAfterDefeat(); });
    getElement<HTMLButtonElement>('combat-continue').addEventListener('keydown', (event) => { if (event.key === 'Enter') this.store.closeVictory(); });

    document.querySelectorAll<HTMLInputElement>('[data-hud-setting]').forEach((input) => {
      const key = input.dataset.hudSetting as HudKey | undefined;
      if (!key) return;
      input.checked = this.hudPreferences[key];
      input.addEventListener('change', () => this.setHudPreference(key, input.checked));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((button) => {
      button.addEventListener('click', () => this.closeModal(button.dataset.close ?? ''));
    });
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    window.addEventListener('keydown', this.onPanelHotkeys);
  }

  private async initializePersistence(): Promise<void> {
    const saved = await this.saveManager.load();
    if (saved) {
      try {
        this.store.restore({ ...saved, paused: true });
        this.selectedCharacterId = isCharacterId(saved.player.characterId) ? saved.player.characterId : DEFAULT_CHARACTER_ID;
        this.persistSelectedCharacter();
        this.canContinue = saved.run.status === 'active';
        this.updateCharacterSelection();
      } catch (error) {
        this.showToast(`Saved expedition could not be loaded: ${error instanceof Error ? error.message : 'Invalid save.'}`);
      }
    }
    getElement<HTMLButtonElement>('continue-button').classList.toggle('hidden', !this.canContinue);
    getElement<HTMLButtonElement>('menu-export-button').classList.toggle('hidden', !this.canContinue);
    this.persistenceReady = true;
    getElement<HTMLButtonElement>('new-run-button').disabled = false;
    getElement<HTMLButtonElement>('continue-button').disabled = !this.canContinue;
    this.canPersist = true;
    this.unsubscribe = this.store.subscribe((state) => {
      this.updateInterface(state);
      if (this.canPersist && this.playing) this.queueSave(state);
    });
    this.syncPaused();
  }

  private queueSave(state: Readonly<GameState>): void {
    const snapshot = structuredClone(state as GameState);
    this.saveQueue = this.saveQueue.then(() => this.saveManager.save(snapshot)).catch((error: unknown) => {
      this.showToast(error instanceof Error ? error.message : 'Could not save expedition.');
    });
  }

  private startNewRun(): void {
    if (!this.persistenceReady) return;
    if (this.canContinue && !window.confirm('Start a new expedition? Your current local run will be replaced.')) return;
    this.closeAllPanels();
    this.menuOpen = false;
    this.playing = true;
    this.resetActionState();
    this.store.newRun(createRandomSeed(), this.selectedCharacterId);
    this.canContinue = true;
    getElement<HTMLElement>('main-menu').classList.add('hidden');
    this.showToast('A new path opens beneath the roots.');
    this.syncPaused();
  }

  private continueRun(): void {
    if (!this.persistenceReady || !this.canContinue) return;
    this.menuOpen = false;
    this.playing = true;
    getElement<HTMLElement>('main-menu').classList.add('hidden');
    this.closeAllPanels();
    this.syncPaused();
    const state = this.store.getState();
    this.showToast(state.run.lastMessage || 'Expedition restored.');
  }

  private returnToMenu(): void {
    this.closeAllPanels();
    getElement<HTMLElement>('victory-overlay').classList.add('hidden');
    this.playing = false;
    this.menuOpen = true;
    getElement<HTMLElement>('main-menu').classList.remove('hidden');
    getElement<HTMLButtonElement>('continue-button').classList.add('hidden');
    getElement<HTMLButtonElement>('menu-export-button').classList.add('hidden');
    this.canContinue = false;
    this.updateCharacterSelection();
    void this.saveManager.clear();
    this.syncPaused();
  }

  private async exportSave(): Promise<void> {
    try {
      const blob = await this.saveManager.exportJson(this.store.getState());
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `ashen-veil-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      this.showToast('Local save exported. Keep this file as a backup.');
    } catch { this.showToast('Could not export the local save.'); }
  }

  private async importSave(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const state = await this.saveManager.importJson(file);
      this.store.restore({ ...state, paused: true });
      this.selectedCharacterId = isCharacterId(state.player.characterId) ? state.player.characterId : DEFAULT_CHARACTER_ID;
      this.persistSelectedCharacter();
      this.updateCharacterSelection();
      this.resetActionState();
      this.closeAllPanels();
      this.playing = true;
      this.menuOpen = false;
      getElement<HTMLElement>('main-menu').classList.add('hidden');
      this.canContinue = state.run.status === 'active';
      this.showToast('Save imported successfully.');
      this.syncPaused();
    } catch (error) {
      this.showToast(error instanceof Error ? error.message : 'This save file could not be imported.');
    } finally { input.value = ''; }
  }

  private onPanelHotkeys = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, select, button')) return;
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'm' && this.playing && !this.settingsOpen) { event.preventDefault(); this.toggleMap(); }
    if (key === 'i' && this.playing && !this.settingsOpen) { event.preventDefault(); this.toggleInventory(); }
  };

  private selectCharacter(value: string): void {
    if (!isCharacterId(value)) return;
    this.selectedCharacterId = value;
    this.persistSelectedCharacter();
    this.updateCharacterSelection();
  }

  private persistSelectedCharacter(): void {
    try { localStorage.setItem(CHARACTER_STORAGE_KEY, this.selectedCharacterId); } catch { /* Current selection remains active for this session. */ }
  }

  private updateCharacterSelection(): void {
    const character = getCharacterDefinition(this.selectedCharacterId);
    document.querySelectorAll<HTMLButtonElement>('[data-character-select]').forEach((button) => {
      const selected = button.dataset.characterSelect === this.selectedCharacterId;
      button.classList.toggle('selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const detail = document.getElementById('selected-character-detail');
    if (detail) {
      const skillPreview = Object.values(character.skills).filter(Boolean).map((skill) => `<span><b>${skill!.key}</b>${escapeHtml(skill!.name)}</span>`).join('');
      detail.innerHTML = `<strong>${escapeHtml(character.name)}</strong><span>${escapeHtml(character.title)} · ${escapeHtml(character.role)}</span><p>${escapeHtml(character.summary)}</p><div class="selected-skill-preview">${skillPreview}</div><small>PASSIVE · ${escapeHtml(character.passiveName)} — ${escapeHtml(character.passive)}</small>`;
    }
    const start = document.getElementById('new-run-button');
    if (start) start.innerHTML = `BEGIN AS ${escapeHtml(character.name.toUpperCase())}<small>ENTER THE VERDANT VERGE</small>`;
    document.querySelectorAll<HTMLButtonElement>('[data-character-select]').forEach((button) => {
      button.disabled = false;
      button.classList.remove('selection-locked');
    });
    const selectionHint = document.getElementById('roster-hint');
    if (selectionHint) selectionHint.textContent = this.canContinue ? 'CONTINUE USES YOUR SAVED VESSEL · NEW EXPEDITION USES THIS SELECTION' : 'SELECT A VESSEL FOR YOUR NEXT EXPEDITION';
  }

  private closeAllPanels(): void {
    this.settingsOpen = false; this.mapOpen = false; this.inventoryOpen = false; this.rewardOpen = false; this.choiceOpen = false;
    this.mapDismissedForRoom = null; this.choiceDismissedForRoom = null;
    this.settingsPanel.classList.add('hidden');
    getElement<HTMLElement>('map-overlay').classList.add('hidden');
    getElement<HTMLElement>('inventory-overlay').classList.add('hidden');
    getElement<HTMLElement>('reward-overlay').classList.add('hidden');
    getElement<HTMLElement>('room-choice-overlay').classList.add('hidden');
  }

  private closeModal(id: string): void {
    if (id === 'map-overlay') {
      this.mapOpen = false;
      this.mapDismissedForRoom = this.store.getState().run.currentRoomId;
    }
    else if (id === 'inventory-overlay') this.inventoryOpen = false;
    else if (id === 'reward-overlay') this.rewardOpen = false;
    else if (id === 'room-choice-overlay') {
      this.choiceOpen = false;
      this.choiceDismissedForRoom = this.store.getState().run.currentRoomId;
    }
    getElement<HTMLElement>(id).classList.add('hidden');
    if (id === 'reward-overlay') this.store.abandonPendingLoot();
    this.syncPaused();
    if (id === 'map-overlay') this.canvas.focus({ preventScroll: true });
  }

  private toggleMap(): void { if (this.mapOpen) this.closeModal('map-overlay'); else this.openMap(); }
  private openMap(): void {
    if (!this.playing || this.settingsOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen || this.store.getState().combat) return;
    this.mapOpen = true;
    this.mapDismissedForRoom = null;
    this.renderMap(this.store.getState());
    getElement<HTMLElement>('map-overlay').classList.remove('hidden');
    this.syncPaused();
  }

  private toggleInventory(): void { if (this.inventoryOpen) this.closeModal('inventory-overlay'); else this.openInventory(); }
  private openInventory(): void {
    if (!this.playing || this.settingsOpen || this.mapOpen || this.rewardOpen || this.choiceOpen || this.store.getState().combat) return;
    this.inventoryOpen = true;
    this.renderInventory(this.store.getState());
    getElement<HTMLElement>('inventory-overlay').classList.remove('hidden');
    this.syncPaused();
  }

  private openRewards(): void {
    if (this.rewardOpen) return;
    this.rewardOpen = true;
    this.renderRewards(this.store.getState());
    getElement<HTMLElement>('reward-overlay').classList.remove('hidden');
    this.syncPaused();
  }

  private openChoice(): void {
    if (this.choiceOpen) return;
    const state = this.store.getState();
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    if (!room || room.cleared || !['rest', 'event'].includes(room.type)) return;
    this.choiceOpen = true;
    this.choiceDismissedForRoom = null;
    this.renderRoomChoice(state, room);
    getElement<HTMLElement>('room-choice-overlay').classList.remove('hidden');
    this.syncPaused();
  }

  private openSettings(requestFullscreen: boolean): void {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    this.attackHeld = false;
    this.pendingSkills = [];
    this.pendingDodge = false;
    this.input.clearMovement();
    this.settingsPanel.classList.remove('hidden');
    this.settingsPanel.setAttribute('aria-hidden', 'false');
    this.settingsButton.setAttribute('aria-expanded', 'true');
    this.syncPaused();
    if (requestFullscreen) void this.enterFullscreen();
  }
  private closeSettings(): void {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    this.input.clearMovement();
    this.settingsPanel.classList.add('hidden');
    this.settingsPanel.setAttribute('aria-hidden', 'true');
    this.settingsButton.setAttribute('aria-expanded', 'false');
    this.syncPaused();
    this.canvas.focus({ preventScroll: true });
  }
  private toggleSettings(): void { if (this.settingsOpen) this.closeSettings(); else this.openSettings(false); }

  private syncPaused(): void {
    const state = this.store.getState();
    const shouldPause = this.menuOpen || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen || state.run.status === 'victory';
    if (state.paused !== shouldPause) this.store.setPaused(shouldPause);
  }

  private async enterFullscreen(): Promise<void> {
    if (document.fullscreenElement) return;
    try { await document.documentElement.requestFullscreen?.(); } catch { /* The game still fills the viewport. */ }
  }
  private async toggleFullscreen(): Promise<void> {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen?.(); }
    catch { /* Browser fullscreen is optional. */ }
    this.updateFullscreenButton();
  }
  private onFullscreenChange = (): void => this.updateFullscreenButton();
  private updateFullscreenButton(): void {
    const isFullscreen = Boolean(document.fullscreenElement);
    this.fullscreenButton.textContent = isFullscreen ? 'EXIT FULLSCREEN' : 'ENTER FULLSCREEN';
  }

  private setHudPreference(key: HudKey, value: boolean): void {
    this.hudPreferences[key] = value;
    try { localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(this.hudPreferences)); } catch { /* Session preference still applies. */ }
    this.applyHudVisibility();
  }
  private applyHudVisibility(): void {
    const visibility: Record<HudKey, HTMLElement> = { health: this.healthHud, character: this.characterHud, fps: this.fpsHud, position: this.positionHud };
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
    if (state.combat || state.paused || !this.playing) return;
    this.input.clearMovement();
    this.store.resetPlayerPosition();
  }

  private resetActionState(): void {
    this.actionController.reset();
    this.attackHeld = false;
    this.pendingSkills = [];
    this.pendingDodge = false;
    this.pendingTargetCycle = false;
    this.pendingTargetPick = false;
    this.selectedTargetId = null;
    this.lastDodging = false;
    this.lastSwing = null;
  }

  private interactWithRoom(): void {
    const state = this.store.getState();
    if (!this.playing || state.combat || state.paused) return;
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    if (room && ['rest', 'event'].includes(room.type) && !room.cleared) { this.choiceDismissedForRoom = null; this.openChoice(); }
  }

  private findNearestEnemy(state: Readonly<GameState>, maxDistance: number): GameState['enemies'][number] | null {
    let nearest: GameState['enemies'][number] | null = null;
    let nearestDistance = maxDistance;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const distance = Math.hypot(enemy.position.x - state.player.position.x, enemy.position.y - state.player.position.y);
      if (distance < nearestDistance) { nearest = enemy; nearestDistance = distance; }
    }
    return nearest;
  }

  private updateInterface(state: Readonly<GameState>): void {
    this.applyHudVisibility();
    getElement<HTMLElement>('world-tools').classList.toggle('hidden', !this.playing);
    const healthRatio = Math.max(0, state.player.hp / state.player.maxHp);
    const healthBar = getElement<HTMLElement>('hud-health-fill');
    healthBar.style.width = `${healthRatio * 100}%`;
    healthBar.classList.toggle('low-health', healthRatio <= 0.3);
    getElement<HTMLElement>('hud-health-value').textContent = `${state.player.hp} / ${state.player.maxHp}`;
    getElement<HTMLElement>('hud-character-name').textContent = state.player.name.toUpperCase();
    getElement<HTMLElement>('hud-character-level').textContent = `${getCharacterDefinition(state.player.characterId).role} · LEVEL ${String(state.player.level).padStart(2, '0')}`;
    this.updatePosition(state);
    this.updateCombatInterface(state);
    this.updateActionHud(state, performance.now());
    this.updateInteractionPrompt(state);
    if (this.playing && state.run.lastMessage && state.run.lastMessage !== this.lastRunMessage) {
      this.lastRunMessage = state.run.lastMessage;
      this.showToast(state.run.lastMessage);
    }
    if (this.mapOpen) this.renderMap(state);
    if (this.inventoryOpen) this.renderInventory(state);
    if (this.rewardOpen) this.renderRewards(state);
    if (this.playing) this.updateAutomaticPanels(state);
  }

  private updateAutomaticPanels(state: Readonly<GameState>): void {
    if (this.menuOpen || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.choiceOpen || state.combat) return;
    if (this.rewardOpen) {
      if (state.run.pendingLoot.length === 0) {
        this.closeModal('reward-overlay');
        if (state.run.status === 'victory') this.showVictory(state);
      }
      return;
    }
    if (state.run.pendingLoot.length > 0) { this.openRewards(); return; }
    if (state.run.status === 'victory') {
      this.showVictory(state);
      return;
    }
    const currentRoom = state.run.rooms.find((room) => room.id === state.run.currentRoomId);
    if (!currentRoom) return;
    if (!currentRoom.cleared && (currentRoom.type === 'rest' || currentRoom.type === 'event') && this.choiceDismissedForRoom !== currentRoom.id) { this.openChoice(); return; }
    if (currentRoom.cleared && currentRoom.id !== 'start' && currentRoom.nextRoomIds.length > 0 && this.mapDismissedForRoom !== currentRoom.id) this.openMap();
  }

  private updatePosition(state: Readonly<GameState>): void {
    const tileX = Math.floor(state.player.position.x / state.map.tileSize);
    const tileY = Math.floor(state.player.position.y / state.map.tileSize);
    getElement<HTMLElement>('hud-position-value').textContent = `${String(tileX).padStart(2, '0')} : ${String(tileY).padStart(2, '0')}`;
  }

  private updateCombatInterface(state: Readonly<GameState>): void {
    const combat = state.combat;
    const showResultOverlay = Boolean(combat?.result);
    this.combatOverlay.classList.toggle('hidden', !showResultOverlay);
    if (!combat || !showResultOverlay) { this.lastCombatSignature = ''; return; }
    const enemy = state.enemies.find((candidate) => candidate.id === combat.enemyId);
    if (!enemy) return;
    const signature = `${combat.turn}|${combat.result}|${combat.log.join('|')}|${enemy.hp}|${state.player.hp}|${enemy.statuses.map((status) => `${status.id}:${status.stacks}`).join(',')}`;
    if (signature === this.lastCombatSignature) return;
    this.lastCombatSignature = signature;
    getElement<HTMLElement>('combat-enemy-name').textContent = enemy.name.toUpperCase();
    getElement<HTMLElement>('combat-turn').textContent = combat.result === 'defeat' ? 'CHECKPOINT LOST' : 'ENCOUNTER SECURED';
    getElement<HTMLElement>('combat-enemy-hp-fill').style.width = `${Math.max(0, enemy.hp / enemy.maxHp) * 100}%`;
    getElement<HTMLElement>('combat-enemy-hp-value').textContent = `${enemy.hp} / ${enemy.maxHp}`;
    getElement<HTMLElement>('combat-player-hp-value').textContent = `${state.player.hp} / ${state.player.maxHp}`;
    const statusText = enemy.statuses.length ? enemy.statuses.map((status) => `${status.id.toUpperCase()} ${status.stacks} · ${status.duration}s`).join(' / ') : 'NO ACTIVE EFFECTS';
    getElement<HTMLElement>('combat-status').textContent = statusText;
    const logElement = getElement<HTMLUListElement>('combat-log');
    logElement.replaceChildren();
    for (const message of combat.log) { const item = document.createElement('li'); item.textContent = message; logElement.append(item); }
    const finished = combat.result !== null;
    this.combatResult.classList.toggle('hidden', !finished);
    if (combat.result === 'victory') {
      getElement<HTMLElement>('combat-result-title').textContent = 'VICTORY';
      const remaining = state.enemies.filter((candidate) => candidate.hp > 0).length;
      getElement<HTMLElement>('combat-result-copy').textContent = remaining > 0 ? `${enemy.name} has fallen. ${remaining} foe${remaining === 1 ? '' : 's'} remain in this chamber.` : `${enemy.name} has been defeated. The chamber is clear.`;
      getElement<HTMLButtonElement>('combat-continue').classList.remove('hidden');
      getElement<HTMLButtonElement>('combat-retry').classList.add('hidden');
      getElement<HTMLButtonElement>('combat-continue').textContent = remaining > 0 ? 'FACE THE REMAINING FOE' : 'CONTINUE';
    } else if (combat.result === 'defeat') {
      getElement<HTMLElement>('combat-result-title').textContent = 'THE EXPEDITION ENDS';
      getElement<HTMLElement>('combat-result-copy').textContent = 'Your unsecured findings will be lost. The biome checkpoint remains.';
      getElement<HTMLButtonElement>('combat-continue').classList.add('hidden');
      getElement<HTMLButtonElement>('combat-retry').classList.remove('hidden');
    }
  }

  private updateInteractionPrompt(state: Readonly<GameState>): void {
    let message = '';
    if (this.playing && !state.combat && !state.paused) {
      const nearby = this.findNearestEnemy(state, 90);
      if (nearby) message = `HOSTILE NEARBY  ·  LMB ATTACK  ·  SPACE DODGE`;
      else {
        const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
        if (room && ['rest', 'event'].includes(room.type) && !room.cleared) message = 'E  /  INTERACT';
      }
    }
    if (message === this.lastPromptText) return;
    this.lastPromptText = message;
    this.interactionPrompt.textContent = message;
    this.interactionPrompt.classList.toggle('hidden', !message);
  }

  private renderMap(state: Readonly<GameState>): void {
    const board = getElement<HTMLElement>('route-board');
    const current = state.run.rooms.find((room) => room.id === state.run.currentRoomId);
    const available = new Set(getAvailableRooms(state.run.rooms, state.run.currentRoomId).map((room) => room.id));
    const byId = new Map(state.run.rooms.map((room) => [room.id, room]));
    const xAt = (x: number): number => 50 + x * 100;
    const yAt = (y: number): number => 150 + (y - 2) * 65;
    const lineMarkup = state.run.rooms.flatMap((room) => room.nextRoomIds.map((nextId) => {
      const target = byId.get(nextId);
      return target ? `<line x1="${xAt(room.x)}" y1="${yAt(room.y)}" x2="${xAt(target.x)}" y2="${yAt(target.y)}" />` : '';
    })).join('');
    const nodeMarkup = state.run.rooms.map((room) => {
      const isCurrent = room.id === current?.id;
      const isAvailable = available.has(room.id);
      const classes = ['map-node', isCurrent ? 'current' : '', room.cleared ? 'cleared' : '', isAvailable ? 'available' : ''].filter(Boolean).join(' ');
      const x = 8 + room.x * 16.2;
      const y = 50 + (room.y - 2) * 22;
      const status = isCurrent ? 'Current room' : room.cleared ? 'Cleared' : isAvailable ? 'Open path' : 'Unexplored';
      const disabled = !(isAvailable && !state.combat && state.run.status === 'active');
      const icon = ROOM_ICON_PATHS[room.type];
      const symbol = icon ? `<img class="node-icon" src="${icon}" alt="" />` : (ROOM_SYMBOLS[room.type] ?? '◇');
      return `<button class="${classes}" style="left:${x}%;top:${y}%" data-room-id="${escapeHtml(room.id)}" aria-label="${escapeHtml(roomLabel(room.type))}, ${status}" ${disabled ? 'disabled' : ''}><span class="node-symbol" aria-hidden="true">${symbol}</span><span class="node-name">${escapeHtml(roomLabel(room.type))}</span></button>`;
    }).join('');
    board.innerHTML = `<svg class="route-lines" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true">${lineMarkup}</svg>${nodeMarkup}`;
    board.querySelectorAll<HTMLButtonElement>('[data-room-id]').forEach((button) => button.addEventListener('click', () => {
      const roomId = button.dataset.roomId;
      if (!roomId) return;
      this.mapOpen = false;
      this.mapDismissedForRoom = null;
      getElement<HTMLElement>('map-overlay').classList.add('hidden');
      this.store.enterRoom(roomId);
      this.syncPaused();
    }));
  }

  private renderInventory(state: Readonly<GameState>): void {
    const equipmentGrid = getElement<HTMLElement>('equipment-grid');
    const inventoryGrid = getElement<HTMLElement>('inventory-grid');
    const run = state.run;
    const equipmentOrder: EquipmentSlot[] = ['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring1', 'ring2', 'amulet'];
    equipmentGrid.innerHTML = equipmentOrder.map((slot) => {
      const item = run.equipment[slot];
      const name = item ? this.itemName(item) : 'Empty';
      return `<button class="equipment-slot" type="button" data-unequip="${slot}" ${item && run.inventory.length < run.inventoryCapacity ? '' : 'disabled'}><small>${SLOT_LABELS[slot]}</small><strong>${escapeHtml(name)}</strong></button>`;
    }).join('');
    equipmentGrid.querySelectorAll<HTMLButtonElement>('[data-unequip]').forEach((button) => button.addEventListener('click', () => this.store.unequipItem(button.dataset.unequip as EquipmentSlot)));
    inventoryGrid.innerHTML = run.inventory.length ? run.inventory.map((item) => this.renderItemCard(item, true)).join('') : '<div class="empty-state">Your pack is empty.<br/>The forest has yet to offer its relics.</div>';
    this.bindItemCardActions(inventoryGrid);
    getElement<HTMLElement>('inventory-summary').textContent = `${run.inventory.length} of ${run.inventoryCapacity} carried item slots used`;
    getElement<HTMLElement>('pack-count').textContent = `${String(run.inventory.length).padStart(2, '0')} / ${run.inventoryCapacity}`;
    const character = getCharacterDefinition(state.player.characterId);
    const overview = getElement<HTMLElement>('character-overview');
    const skillList = Object.values(character.skills).filter(Boolean).map((skill) => `<span><b>${skill!.key}</b><strong>${escapeHtml(skill!.name)}</strong><small>${escapeHtml(skill!.description)}</small></span>`).join('');
    overview.innerHTML = `<div class="character-overview-heading"><img src="${character.portrait}" alt=""/><div><span class="eyebrow">${escapeHtml(character.role)}</span><h3>${escapeHtml(character.name)}</h3><p>${escapeHtml(character.title)}</p></div></div><div class="character-passive"><strong>${escapeHtml(character.passiveName)}</strong><span>${escapeHtml(character.passive)}</span></div><div class="character-skill-list">${skillList}</div>`;
    const effective = state.player;
    getElement<HTMLElement>('stat-summary').innerHTML = `<span>VITALITY <strong>${effective.hp} / ${effective.maxHp}</strong></span><span>ATTACK <strong>${effective.attack}</strong></span><span>ARMOR <strong>${effective.armor}</strong></span><span>CRITICAL <strong>${Math.round(effective.critChance * 100)}%</strong></span>`;
  }

  private renderRewards(state: Readonly<GameState>): void {
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    getElement<HTMLElement>('reward-title').textContent = room?.type === 'treasure' ? 'A Cache Beneath the Roots' : room?.type === 'boss' ? 'The Warden’s Spoils' : 'Relics Recovered';
    getElement<HTMLElement>('reward-copy').textContent = state.run.inventory.length >= state.run.inventoryCapacity ? 'Your pack is full. Make room before claiming a relic.' : 'Choose what to carry onward.';
    const list = getElement<HTMLElement>('reward-list');
    list.innerHTML = state.run.pendingLoot.map((item) => {
      const full = state.run.inventory.length >= state.run.inventoryCapacity;
      return `<article class="item-card ${this.rarityClass(item)}">${this.itemCardBody(item)}<div class="item-actions"><button class="small-action" type="button" data-claim="${escapeHtml(item.uid)}" ${full ? 'disabled' : ''}>TAKE RELIC</button><button class="small-action" type="button" data-open-pack>OPEN PACK</button></div></article>`;
    }).join('');
    list.querySelectorAll<HTMLButtonElement>('[data-claim]').forEach((button) => button.addEventListener('click', () => this.store.claimLoot(button.dataset.claim ?? '')));
    list.querySelectorAll<HTMLButtonElement>('[data-open-pack]').forEach((button) => button.addEventListener('click', () => {
      this.rewardOpen = false;
      getElement<HTMLElement>('reward-overlay').classList.add('hidden');
      this.inventoryOpen = true;
      this.renderInventory(this.store.getState());
      getElement<HTMLElement>('inventory-overlay').classList.remove('hidden');
      this.syncPaused();
    }));
  }

  private renderRoomChoice(state: Readonly<GameState>, room: RoomNode): void {
    const actions = getElement<HTMLElement>('room-choice-actions');
    if (room.type === 'rest') {
      getElement<HTMLElement>('choice-eyebrow').textContent = 'A QUIET SANCTUARY';
      getElement<HTMLElement>('choice-title').textContent = 'A Place to Breathe';
      getElement<HTMLElement>('choice-copy').textContent = `You have ${state.player.hp} of ${state.player.maxHp} vitality. The roots can mend some of your wounds.`;
      actions.innerHTML = `<button class="choice-button" data-rest="heal"><span><strong>REST BENEATH THE BOUGHS</strong><small>Recover 38 vitality and clear active status effects.</small></span><b>✚</b></button><button class="choice-button" data-rest="leave"><span><strong>LEAVE THE SANCTUARY</strong><small>Keep your current condition and continue onward.</small></span><b>→</b></button>`;
      actions.querySelectorAll<HTMLButtonElement>('[data-rest]').forEach((button) => button.addEventListener('click', () => { this.closeModal('room-choice-overlay'); this.store.resolveRest(button.dataset.rest === 'heal'); }));
    } else {
      getElement<HTMLElement>('choice-eyebrow').textContent = 'A FATEFUL CHOICE';
      getElement<HTMLElement>('choice-title').textContent = 'The Briar’s Bargain';
      getElement<HTMLElement>('choice-copy').textContent = 'A voice stirs beneath the stones. Every gift asks something in return.';
      actions.innerHTML = `<button class="choice-button" data-event="blood-price"><span><strong>PAY IN BLOOD</strong><small>Lose 15 vitality to gain 30 gold.</small></span><b>＋30 G</b></button><button class="choice-button" data-event="moss-blessing"><span><strong>ACCEPT THE MOSS BLESSING</strong><small>Recover 22 vitality and offer 10 gold.</small></span><b>✚ 22</b></button><button class="choice-button" data-event="ancient-cache"><span><strong>ASK FOR AN ANCIENT RELIC</strong><small>Receive an uncommon item and let the old bargain close.</small></span><b>◇</b></button>`;
      actions.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((button) => button.addEventListener('click', () => { this.closeModal('room-choice-overlay'); this.store.resolveEvent(button.dataset.event as EventChoice); }));
    }
  }

  private bindItemCardActions(container: HTMLElement): void {
    container.querySelectorAll<HTMLButtonElement>('[data-equip]').forEach((button) => button.addEventListener('click', () => this.store.equipItem(button.dataset.equip ?? '')));
    container.querySelectorAll<HTMLButtonElement>('[data-equip-ring]').forEach((button) => button.addEventListener('click', () => this.store.equipItem(button.dataset.equipRing ?? '', button.dataset.ringSlot as 'ring1' | 'ring2')));
    container.querySelectorAll<HTMLButtonElement>('[data-discard]').forEach((button) => button.addEventListener('click', () => this.store.discardInventoryItem(button.dataset.discard ?? '')));
  }

  private renderItemCard(item: ItemInstance, actions: boolean): string {
    const base = BASE_ITEMS[item.baseId];
    const detail = this.itemCardBody(item);
    let actionMarkup = '';
    if (actions) {
      actionMarkup = base?.slot === 'ring'
        ? `<div class="item-actions"><button class="small-action" type="button" data-equip-ring="${escapeHtml(item.uid)}" data-ring-slot="ring1">EQUIP RING I</button><button class="small-action" type="button" data-equip-ring="${escapeHtml(item.uid)}" data-ring-slot="ring2">EQUIP RING II</button><button class="small-action" type="button" data-discard="${escapeHtml(item.uid)}">DISCARD</button></div>`
        : `<div class="item-actions"><button class="small-action" type="button" data-equip="${escapeHtml(item.uid)}">EQUIP</button><button class="small-action" type="button" data-discard="${escapeHtml(item.uid)}">DISCARD</button></div>`;
    }
    return `<article class="item-card ${this.rarityClass(item)}">${detail}${actionMarkup}</article>`;
  }

  private itemCardBody(item: ItemInstance): string {
    const base = BASE_ITEMS[item.baseId];
    if (!base) return `<span class="item-rarity">UNKNOWN RELIC</span><h3>Uncatalogued Item</h3>`;
    const rarity = item.rarity.toUpperCase();
    const modList = [...base.baseStats];
    const curse = item.curseId ? CURSES.find((candidate) => candidate.id === item.curseId) : undefined;
    for (const id of item.affixIds) {
      const affix = AFFIXES.find((candidate) => candidate.id === id);
      if (affix) modList.push(...affix.mods);
    }
    if (curse) modList.push(...curse.mods);
    const mods = this.formatMods(modList);
    const affixes = item.affixIds.map((id) => AFFIXES.find((affix) => affix.id === id)?.name).filter(Boolean).join(' · ');
    const tooltip = `${base.description}${affixes ? ` Affixes: ${affixes}.` : ''}${curse ? ` Curse: ${curse.description}` : ''}`;
    const comparison = this.comparisonMarkup(item);
    return `<span class="item-rarity">${rarity} · ${base.slot.toUpperCase()}</span><h3 title="${escapeHtml(tooltip)}">${escapeHtml(base.name)}</h3><p>${escapeHtml(base.description)}</p><div class="item-mods">${escapeHtml(mods || 'NO STAT MODIFIERS')}${affixes ? `<br/>${escapeHtml(affixes)}` : ''}</div>${curse ? `<div class="item-curse">CURSED · ${escapeHtml(curse.name)}<br/>${escapeHtml(curse.description)}</div>` : ''}${comparison}`;
  }

  private comparisonMarkup(item: ItemInstance): string {
    const base = BASE_ITEMS[item.baseId];
    if (!base) return '';
    const slots: EquipmentSlot[] = base.slot === 'ring' ? ['ring1', 'ring2'] : [base.slot];
    const equipment = this.store.getState().run.equipment;
    const candidate = this.itemStatValues(item);
    const keys: StatId[] = ['attack', 'armor', 'maxHp', 'critChance', 'critMultiplier'];
    const labels: Record<StatId, string> = { attack: 'ATK', armor: 'ARM', maxHp: 'HP', critChance: 'CRIT', critMultiplier: 'CRIT DMG' };
    const comparisons = slots.map((slot) => {
      const equipped = equipment[slot];
      if (!equipped) return `${SLOT_LABELS[slot].toUpperCase()}: EMPTY`;
      const current = this.itemStatValues(equipped);
      const deltas = keys.map((key) => {
        const difference = (candidate[key] ?? 0) - (current[key] ?? 0);
        if (Math.abs(difference) < 0.0001) return '';
        const value = key === 'critChance' ? `${Math.round(difference * 100)}%` : `${Number(difference.toFixed(1))}`;
        return `${labels[key]} ${difference > 0 ? '+' : ''}${value}`;
      }).filter(Boolean);
      return `${SLOT_LABELS[slot].toUpperCase()}: ${deltas.join(' / ') || 'NO STAT CHANGE'}`;
    });
    return `<div class="item-comparison">${comparisons.map(escapeHtml).join('<br/>')}</div>`;
  }

  private itemStatValues(item: ItemInstance): Partial<Record<StatId, number>> {
    const base = BASE_ITEMS[item.baseId];
    const totals: Partial<Record<StatId, number>> = {};
    const add = (mods: readonly StatMod[]): void => { for (const mod of mods) totals[mod.stat] = (totals[mod.stat] ?? 0) + mod.value; };
    if (base) add(base.baseStats);
    for (const id of item.affixIds) { const affix = AFFIXES.find((candidate) => candidate.id === id); if (affix) add(affix.mods); }
    if (item.curseId) { const curse = CURSES.find((candidate) => candidate.id === item.curseId); if (curse) add(curse.mods); }
    return totals;
  }

  private formatMods(mods: readonly StatMod[]): string {
    const sums: Partial<Record<StatId, number>> = {};
    for (const mod of mods) { const stat = mod.stat as StatId; sums[stat] = (sums[stat] ?? 0) + mod.value; }
    const labels: Record<StatId, string> = { attack: 'ATK', armor: 'ARM', maxHp: 'HP', critChance: 'CRIT', critMultiplier: 'CRIT DMG' };
    return (Object.keys(sums) as StatId[]).map((key) => `${labels[key]} ${((sums[key] ?? 0) > 0 ? '+' : '')}${key === 'critChance' ? `${Math.round((sums[key] ?? 0) * 100)}%` : sums[key]}`).join(' · ');
  }
  private itemName(item: ItemInstance): string { return BASE_ITEMS[item.baseId]?.name ?? 'Unknown Relic'; }
  private rarityClass(item: ItemInstance): string { return `rarity-${item.rarity}`; }

  private showVictory(state: Readonly<GameState>): void {
    const overlay = getElement<HTMLElement>('victory-overlay');
    overlay.classList.remove('hidden');
    getElement<HTMLElement>('victory-stats').innerHTML = `<span>${state.run.kills} FOES DEFEATED</span><span>${state.run.gold} GOLD</span><span>${state.run.xp} XP</span>`;
  }

  private showToast(message: string): void {
    if (!message || message === this.lastToast) return;
    this.lastToast = message;
    const toast = getElement<HTMLElement>('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 3200);
  }

  private frame = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDelta = this.previousTimestamp === 0 ? 0 : (timestamp - this.previousTimestamp) / 1000;
    const deltaSeconds = Math.min(rawDelta, 0.05);
    this.previousTimestamp = timestamp;
    let state = this.store.getState();

    if (this.playing && !state.paused && state.run.status === 'active' && deltaSeconds > 0) {
      const pointerWorld = { x: this.pointerPosition.x + this.currentCamera.x, y: this.pointerPosition.y + this.currentCamera.y };
      const pointerAim = { x: pointerWorld.x - state.player.position.x, y: pointerWorld.y - state.player.position.y };
      const pointerLength = Math.hypot(pointerAim.x, pointerAim.y);
      const aimDirection = pointerLength > 0.001 ? { x: pointerAim.x / pointerLength, y: pointerAim.y / pointerLength } : this.currentAimDirection;
      const actionInput = {
        movement: this.input.getMovement(),
        aimDirection,
        attackHeld: this.attackHeld,
        skillPressed: [...this.pendingSkills],
        dodgePressed: this.pendingDodge,
        cycleTarget: this.pendingTargetCycle,
        pickTargetWorld: this.pendingTargetPick ? pointerWorld : null,
      };
      this.pendingSkills = [];
      this.pendingDodge = false;
      this.pendingTargetCycle = false;
      this.pendingTargetPick = false;

      const actionStep = this.actionController.step(state, actionInput, deltaSeconds, this.combatMode);
      this.currentAimDirection = actionStep.aimDirection;
      this.selectedTargetId = actionStep.selectedTargetId;
      this.lastDodging = actionStep.dodging;
      if (actionStep.swing) this.lastSwing = { type: actionStep.swing, direction: actionStep.aimDirection, at: timestamp };
      if (actionStep.encounterStarted) this.store.startCombat(actionStep.encounterStarted);
      this.store.setActionFrame(actionStep.player, actionStep.enemies, false);

      const damageScale = getCombatDamageMultiplier(this.combatMode);
      for (const hit of actionStep.enemyHits) {
        this.store.applyRealtimeEnemyHit(hit.enemyId, hit.multiplier, damageScale,
          hit.statusId ? { id: hit.statusId, stacks: hit.statusStacks ?? 1, duration: hit.statusDuration ?? 2 } : undefined);
      }
      for (const hit of actionStep.playerHits) {
        this.store.applyRealtimePlayerHit(hit.enemyId, hit.multiplier,
          hit.statusId ? { id: hit.statusId, stacks: hit.statusStacks ?? 1, duration: hit.statusDuration ?? 2 } : undefined);
      }
      if (actionStep.statusTickDue) this.store.tickActionStatuses();
      state = this.store.getState();
      if (state.combat?.result === 'defeat') this.attackHeld = false;
      this.updateActionHud(state, timestamp);
    }

    const latestState = this.store.getState();
    if (this.canPersist && this.playing && timestamp - this.lastMovementSaveTimestamp >= 2500) {
      this.lastMovementSaveTimestamp = timestamp;
      this.queueSave(latestState);
    }
    if (this.hudPreferences.position) this.updatePosition(latestState);
    this.updateInteractionPrompt(latestState);
    const rect = this.canvas.getBoundingClientRect();
    const camera = this.camera.update(latestState.player, latestState.map, rect.width, rect.height, deltaSeconds);
    this.currentCamera = camera;
    this.updateFrameRate(timestamp);
    this.renderer.render(latestState, camera, {
      aimDirection: this.currentAimDirection,
      targetId: this.selectedTargetId,
      dodging: this.lastDodging,
      activeCombat: Boolean(latestState.combat && !latestState.combat.result),
      swing: this.lastSwing && timestamp - this.lastSwing.at < 230 ? this.lastSwing.type : null,
      swingDirection: this.lastSwing?.direction,
      swingProgress: this.lastSwing ? Math.max(0, 1 - (timestamp - this.lastSwing.at) / 230) : 0,
      characterId: latestState.player.characterId ?? DEFAULT_CHARACTER_ID,
    });
    this.animationFrame = requestAnimationFrame(this.frame);
  };

  private onCanvasPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerPosition = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  private onCanvasPointerDown = (event: PointerEvent): void => {
    if (!this.playing || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen) return;
    this.canvas.focus({ preventScroll: true });
    this.onCanvasPointerMove(event);
    if (event.button === 0) { this.attackHeld = true; event.preventDefault(); }
    if (event.button === 2 && this.combatMode === 'advanced') { this.pendingTargetPick = true; event.preventDefault(); }
  };

  private onGlobalPointerUp = (event: PointerEvent): void => {
    if (event.button === 0) this.attackHeld = false;
  };

  private onWindowBlur = (): void => {
    this.attackHeld = false;
    this.input.clearMovement();
    this.pendingSkills = [];
    this.pendingDodge = false;
  };

  private onCanvasContextMenu = (event: MouseEvent): void => { event.preventDefault(); };

  private onActionHotkeys = (event: KeyboardEvent): void => {
    if (!this.playing || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen || event.repeat) return;
    const state = this.store.getState();
    const key = event.key.toLowerCase();
    if (key === 'q' || key === 'e' || key === 'r' || key === 't') {
      if (state.combat && !state.combat.result) {
        if (key === 't' && state.player.characterId !== 'hollow-heir') return;
        this.pendingSkills.push(key as ActionSkillId);
        event.preventDefault();
      } else if (key === 'e') {
        this.interactWithRoom();
        event.preventDefault();
      } else if (key === 'r') {
        this.resetPlayerPosition();
        event.preventDefault();
      }
    } else if (key === ' ') {
      if (!state.combat || state.combat.result) return;
      this.pendingDodge = true;
      event.preventDefault();
    } else if (key === 'tab') {
      if (!state.combat || state.combat.result) return;
      this.pendingTargetCycle = true;
      event.preventDefault();
    }
  };

  private setCombatMode(mode: CombatMode): void {
    const state = this.store.getState();
    if (state.combat && !state.combat.result) {
      document.querySelectorAll<HTMLInputElement>('[data-combat-mode]').forEach((radio) => {
        radio.checked = radio.dataset.combatMode === this.combatMode;
      });
      this.showToast('Combat mode can only be changed between encounters.');
      return;
    }
    this.combatMode = mode;
    try { localStorage.setItem(COMBAT_MODE_STORAGE_KEY, mode); } catch { /* Session setting still applies. */ }
    const summary = getElement<HTMLElement>('combat-mode-summary');
    summary.textContent = mode === 'beginner'
      ? 'Aiming assistance ON · 5% lower player damage'
      : 'Free aim and target selection · full player damage';
    this.showToast(mode === 'beginner' ? 'Beginner combat assistance enabled.' : 'Advanced aiming enabled.');
  }

  private updateActionHud(state: Readonly<GameState>, timestamp: number): void {
    const inEncounter = Boolean(this.playing && state.combat && !state.combat.result);
    this.actionHud.classList.toggle('hidden', !inEncounter);
    if (!inEncounter) return;
    const target = state.enemies.find((enemy) => enemy.id === this.selectedTargetId && enemy.hp > 0)
      ?? state.enemies.find((enemy) => enemy.id === state.combat?.enemyId && enemy.hp > 0)
      ?? state.enemies.find((enemy) => enemy.hp > 0);
    if (target) {
      this.actionTarget.textContent = target.name.toUpperCase();
      const targetHealth = getElement<HTMLElement>('action-target-health');
      targetHealth.style.width = `${Math.max(0, target.hp / target.maxHp) * 100}%`;
      getElement<HTMLElement>('action-target-value').textContent = `${Math.ceil(target.hp)} / ${target.maxHp}`;
      getElement<HTMLElement>('action-target-tier').textContent = target.tier.toUpperCase();
      getElement<HTMLElement>('boss-health-wrap').classList.toggle('hidden', target.tier !== 'boss');
      getElement<HTMLElement>('boss-health-fill').style.width = `${Math.max(0, target.hp / target.maxHp) * 100}%`;
      getElement<HTMLElement>('boss-health-name').textContent = target.name.toUpperCase();
    }
    if (timestamp - this.cooldownHudTimestamp >= 80) {
      this.cooldownHudTimestamp = timestamp;
      const cooldowns = this.actionController.getCooldowns();
      const values: Record<string, number> = { basic: cooldowns.basic, q: cooldowns.q, e: cooldowns.e, r: cooldowns.r, t: cooldowns.t, dodge: cooldowns.dodge };
      for (const [key, remaining] of Object.entries(values)) {
        const slot = getElement<HTMLElement>(`skill-${key}`);
        slot.classList.toggle('cooling', remaining > 0.04);
        const cooldown = slot.querySelector<HTMLElement>('.skill-cooldown');
        if (cooldown) cooldown.textContent = remaining > 0.04 ? remaining.toFixed(1) : '';
      }
      const character = getCharacterDefinition(state.player.characterId);
      for (const key of ['q', 'e', 'r'] as const) {
        const skill = character.skills[key];
        const slot = getElement<HTMLElement>(`skill-${key}`);
        if (skill) {
          slot.querySelector<HTMLElement>('.skill-symbol')!.textContent = skill.symbol;
          slot.title = `${skill.name} · ${skill.description} · ${skill.key}`;
          slot.setAttribute('aria-label', `${skill.name}. ${skill.description}`);
        }
      }
      const special = character.skills.t;
      const specialSlot = getElement<HTMLElement>('skill-t');
      specialSlot.classList.toggle('hidden', !special);
      if (special) {
        specialSlot.querySelector<HTMLElement>('.skill-symbol')!.textContent = special.symbol;
        specialSlot.title = `${special.name} · ${special.description} · T`;
        const specialCooldown = specialSlot.querySelector<HTMLElement>('.skill-cooldown');
        const resonance = Math.round(state.player.resonance ?? 0);
        const used = state.player.specialUsedThisRoom === true;
        const ready = resonance >= 100 && !used;
        specialSlot.classList.toggle('cooling', !ready);
        if (specialCooldown) specialCooldown.textContent = used ? 'USED' : `${resonance}%`;
      }
      getElement<HTMLElement>('combat-mode-label').textContent = `${character.name.toUpperCase()} · ${this.combatMode === 'beginner' ? 'BEGINNER ASSIST' : 'ADVANCED AIM'}`;
    }
  }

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
