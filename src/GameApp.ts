import type { CharacterId, GameState, RoomNode } from './core/types';
import { createRandomSeed } from './core/rng';
import { ActionCombatController, getCombatDamageMultiplier, type ActionSkillId, type ActionSwingType, type CombatMode } from './engine/combat/actionCombatController';
import { InputManager } from './input/InputManager';
import { Camera } from './render/Camera';
import { CanvasRenderer } from './render/CanvasRenderer';
import { GameStore, type EventChoice } from './store/gameStore';
import { SaveManager } from './save/saveManager';
import { getAvailableRooms, roomLabel } from './engine/rooms/roomGraph';
import { DEFAULT_CHARACTER_ID, getCharacterDefinition, isCharacterId } from './data/characters';
import { InventoryView, renderItemDetails, getItemRarityClass } from './ui/views/InventoryView';
import { renderPartyDock } from './ui/views/PartyDockView';
import { StoryModalView, type StoryModalElements } from './ui/views/StoryModalView';
import { SanctumView, type VaultRarityFilter, type VaultSortMode } from './ui/views/SanctumView';
import { updatePlayerHud } from './ui/views/HudView';
import { GameAudio } from './audio/GameAudio';
import { SerializedSaveQueue } from './save/SerializedSaveQueue';
import { BIOME_DEFINITIONS, getBiomeDefinition } from './data/biomes';
import { getMetaInventoryCapacity, isBiomeUnlocked } from './meta/metaProgression';
import type { StoryEventDefinition } from './data/storyEvents';
import { getSkillTargetingSpec, resolveSkillTargetPosition, type TargetPlacementSetting } from './engine/combat/skillTargeting';
import type { CharacterAnimation } from './render/SpriteAnimator';
import type { TargetPreviewState } from './render/CanvasRenderer';

 type HudKey = 'health' | 'character' | 'fps' | 'position';
type HudPreferences = Record<HudKey, boolean>;
const HUD_STORAGE_KEY = 'ashen-veil.hud.v1';
const COMBAT_MODE_STORAGE_KEY = 'ashen-veil.combat-mode.v1';
const CHARACTER_STORAGE_KEY = 'ashen-veil.character.v1';
const AUDIO_STORAGE_KEY = 'ashen-veil.audio.v1';
const TARGETING_STORAGE_KEY = 'ashen-veil.targeting.v1';
const CAST_BEHAVIOR_STORAGE_KEY = 'ashen-veil.cast-behavior.v1';
const TARGET_PREVIEW_STORAGE_KEY = 'ashen-veil.target-preview.v1';
const BIOME_STORAGE_KEY = 'ashen-veil.biome.v1';
const DEFAULT_HUD: HudPreferences = { health: true, character: true, fps: false, position: false };
type CastBehavior = 'quick' | 'confirm';
const ROOM_SYMBOLS: Record<string, string> = { start: '⌂', combat: '⚔', treasure: '◇', event: '✧', rest: '♨', elite: '♜', boss: '☠' };
const ROOM_ICON_PATHS: Partial<Record<RoomNode['type'], string>> = { combat: '/assets/ui/icons/sword.png', treasure: '/assets/ui/icons/chest.png', event: '/assets/ui/icons/potion.png', rest: '/assets/ui/icons/campfire.png', elite: '/assets/ui/icons/skull.png', boss: '/assets/ui/icons/skull.png' };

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
    return { health: true, character: value.character !== false, fps: value.fps === true, position: value.position === true };
  } catch { return { ...DEFAULT_HUD }; }
}
function loadCombatMode(): CombatMode {
  try { return localStorage.getItem(COMBAT_MODE_STORAGE_KEY) === 'advanced' ? 'advanced' : 'beginner'; }
  catch { return 'beginner'; }
}

function loadTargetPlacement(): TargetPlacementSetting {
  try {
    const value = localStorage.getItem(TARGETING_STORAGE_KEY);
    return value === 'cursor' || value === 'directional' || value === 'lock' ? value : 'smart';
  } catch { return 'smart'; }
}
function loadCastBehavior(): CastBehavior {
  try { return localStorage.getItem(CAST_BEHAVIOR_STORAGE_KEY) === 'confirm' ? 'confirm' : 'quick'; }
  catch { return 'quick'; }
}
function loadTargetPreview(): boolean {
  try { return localStorage.getItem(TARGET_PREVIEW_STORAGE_KEY) !== 'false'; }
  catch { return true; }
}

function loadSelectedBiome(): number {
  try {
    const value = Number(localStorage.getItem(BIOME_STORAGE_KEY) ?? 1);
    return Number.isInteger(value) && BIOME_DEFINITIONS.some((biome) => biome.index === value) ? value : 1;
  } catch { return 1; }
}

function loadAudioEnabled(): boolean {
  try { return localStorage.getItem(AUDIO_STORAGE_KEY) !== 'false'; }
  catch { return true; }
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
  private readonly audio = new GameAudio();
  private readonly inventoryView = new InventoryView();
  private readonly sanctumView = new SanctumView();
  private readonly storyModalView = new StoryModalView();
  private combatMode: CombatMode = loadCombatMode();
  private targetPlacement: TargetPlacementSetting = loadTargetPlacement();
  private castBehavior: CastBehavior = loadCastBehavior();
  private targetPreviewEnabled = loadTargetPreview();
  private selectedCharacterId: CharacterId = loadSelectedCharacter();
  private selectedBiomeIndex = loadSelectedBiome();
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
  private pendingTargetingSkill: ActionSkillId | null = null;
  private currentCamera = { x: 0, y: 0 };
  private currentAimDirection = { x: 1, y: 0 };
  private selectedTargetId: string | null = null;
  private cooldownHudTimestamp = 0;
  private partyDockTimestamp = 0;
  private lastPartyDockMarkup = '';
  private lastMovementSaveTimestamp = 0;
  private lastDodging = false;
  private lastPlayerHitAt = -1000;
  private lastSwing: { type: ActionSwingType; direction: { x: number; y: number }; at: number; targetPosition: { x: number; y: number } | null } | null = null;
  private readonly hudPreferences = loadHudPreferences();
  private audioEnabled = loadAudioEnabled();
  private lastLevel = 1;
  private lastActionHudCharacterId: CharacterId | null = null;
  private lastObservedCharacterId: CharacterId | null = null;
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
  private hubOpen = false;
  private storyOpen = false;
  private activeStoryEvent: StoryEventDefinition | null = null;
  private storyLineIndex = 0;
  private mapDismissedForRoom: string | null = null;
  private choiceDismissedForRoom: string | null = null;
  private menuOpen = true;
  private lastHudHealthRatio = 1;
  private playing = false;
  private canContinue = false;
  private canPersist = false;
  private persistenceReady = false;
  private readonly saveQueue = new SerializedSaveQueue();
  private vaultRarityFilter: VaultRarityFilter = 'all';
  private vaultSortMode: VaultSortMode = 'newest';
  private hitStopRemaining = 0;
  private telegraphingEnemyIds = new Set<string>();
  private lastCombatSignature = '';
  private lastPromptText = '';
  private lastToast = '';
  private lastRunMessage = '';
  private lastMetaMenuSignature = '';
  private lastRosterSignature = '';
  private toastTimer = 0;
  private destroyed = false;

  constructor() {
    this.canvas = getElement<HTMLCanvasElement>('game-canvas');
    this.renderer = new CanvasRenderer(this.canvas);
    this.audio.setEnabled(this.audioEnabled);
    this.input = new InputManager(() => this.handleEscapeKey());
    this.bindEvents();
    this.setMenuPage('title');
    this.setActiveTab('settings', 'combat');
    this.setActiveTab('hub', 'rites');
    getElement<HTMLElement>('combat-mode-summary').textContent = this.combatMode === 'beginner'
      ? 'Aiming assistance ON · 5% lower player damage'
      : 'Free aim and target selection · full player damage';
    this.applyHudVisibility();
    this.updateCharacterSelection();
    this.updateBiomeSelection();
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
    this.audio.destroy();
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    window.removeEventListener('keydown', this.onPanelHotkeys);
    window.removeEventListener('keydown', this.onActionHotkeys);
    window.removeEventListener('pointerup', this.onGlobalPointerUp);
    window.removeEventListener('blur', this.onWindowBlur);
  }

  private bindEvents(): void {
    this.settingsButton.addEventListener('click', () => this.openSettings(false));
    getElement<HTMLButtonElement>('settings-close').addEventListener('click', () => this.closeSettings());
    getElement<HTMLButtonElement>('menu-settings-button').addEventListener('click', () => this.openSettings(false));
    getElement<HTMLButtonElement>('open-expedition-setup').addEventListener('click', () => this.setMenuPage('setup'));
    getElement<HTMLButtonElement>('menu-back-button').addEventListener('click', () => this.setMenuPage('title'));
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
    const targetPlacementSelect = getElement<HTMLSelectElement>('target-placement-mode');
    targetPlacementSelect.value = this.targetPlacement;
    targetPlacementSelect.addEventListener('change', () => this.setTargetPlacement(targetPlacementSelect.value as TargetPlacementSetting));
    const castBehaviorSelect = getElement<HTMLSelectElement>('cast-behavior-mode');
    castBehaviorSelect.value = this.castBehavior;
    castBehaviorSelect.addEventListener('change', () => this.setCastBehavior(castBehaviorSelect.value as CastBehavior));
    const targetPreviewToggle = getElement<HTMLInputElement>('target-preview-setting');
    targetPreviewToggle.checked = this.targetPreviewEnabled;
    targetPreviewToggle.addEventListener('change', () => this.setTargetPreviewEnabled(targetPreviewToggle.checked));
    this.fullscreenButton.addEventListener('click', () => { void this.toggleFullscreen(); });
    getElement<HTMLButtonElement>('map-button').addEventListener('click', () => this.toggleMap());
    getElement<HTMLButtonElement>('inventory-button').addEventListener('click', () => this.toggleInventory());
    const inventorySlotFilter = getElement<HTMLSelectElement>('inventory-slot-filter');
    const inventoryRarityFilter = getElement<HTMLSelectElement>('inventory-rarity-filter');
    const inventorySort = getElement<HTMLSelectElement>('inventory-sort');
    const applyInventoryFilters = (): void => {
      this.inventoryView.setFilters(
        inventorySlotFilter.value as import('./ui/views/InventoryView').InventorySlotFilter,
        inventoryRarityFilter.value as import('./ui/views/InventoryView').InventoryRarityFilter,
        inventorySort.value as import('./ui/views/InventoryView').InventorySortMode,
      );
      if (this.inventoryOpen) this.renderInventory(this.store.getState());
    };
    inventorySlotFilter.addEventListener('change', applyInventoryFilters);
    inventoryRarityFilter.addEventListener('change', applyInventoryFilters);
    inventorySort.addEventListener('change', applyInventoryFilters);
    getElement<HTMLButtonElement>('new-run-button').addEventListener('click', () => this.startNewRun());
    document.querySelectorAll<HTMLButtonElement>('[data-tab-group][data-tab-target]').forEach((button) => {
      button.addEventListener('click', () => this.setActiveTab(button.dataset.tabGroup ?? '', button.dataset.tabTarget ?? ''));
      button.addEventListener('keydown', (event: KeyboardEvent) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const group = button.dataset.tabGroup ?? '';
        const tabs = [...document.querySelectorAll<HTMLButtonElement>(`[data-tab-group="${group}"][data-tab-target]`)];
        if (!tabs.length) return;
        const index = tabs.indexOf(button);
        const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        event.preventDefault();
        tabs[nextIndex]?.focus();
        this.setActiveTab(group, tabs[nextIndex]?.dataset.tabTarget ?? '');
      });
    });
    getElement<HTMLButtonElement>('endless-rift-button').addEventListener('click', () => this.startEndlessRift());
    getElement<HTMLButtonElement>('hub-button').addEventListener('click', () => this.openHub());
    getElement<HTMLButtonElement>('hub-close').addEventListener('click', () => this.closeHub());
    getElement<HTMLButtonElement>('story-next').addEventListener('click', () => this.advanceStoryEvent());
    getElement<HTMLButtonElement>('story-skip').addEventListener('click', () => this.skipStoryEvent());
    document.querySelectorAll<HTMLButtonElement>('[data-character-select]').forEach((button) => {
      button.addEventListener('click', () => this.selectCharacter(button.dataset.characterSelect ?? ''));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-biome-select]').forEach((button) => {
      button.addEventListener('click', () => this.selectBiome(Number(button.dataset.biomeSelect)));
    });
    getElement<HTMLButtonElement>('continue-button').addEventListener('click', () => this.continueRun());
    getElement<HTMLButtonElement>('menu-export-button').addEventListener('click', () => { void this.exportSave(); });
    getElement<HTMLButtonElement>('settings-export-button').addEventListener('click', () => { void this.exportSave(); });
    getElement<HTMLInputElement>('import-save-input').addEventListener('change', (event) => { void this.importSave(event); });
    getElement<HTMLInputElement>('settings-import-input').addEventListener('change', (event) => { void this.importSave(event); });
    getElement<HTMLSelectElement>('hub-vault-filter').addEventListener('change', (event) => { this.vaultRarityFilter = (event.currentTarget as HTMLSelectElement).value as VaultRarityFilter; this.renderHub(); });
    getElement<HTMLSelectElement>('hub-vault-sort').addEventListener('change', (event) => { this.vaultSortMode = (event.currentTarget as HTMLSelectElement).value as VaultSortMode; this.renderHub(); });
    getElement<HTMLButtonElement>('victory-menu-button').addEventListener('click', () => this.finishRunToMenu());
    getElement<HTMLButtonElement>('settings-menu-button').addEventListener('click', () => this.pauseToMenu());
    getElement<HTMLButtonElement>('combat-continue').addEventListener('click', () => this.store.closeVictory());
    getElement<HTMLButtonElement>('leave-loot-button').addEventListener('click', () => this.closeModal('reward-overlay'));
    getElement<HTMLButtonElement>('combat-retry').addEventListener('click', () => { this.resetActionState(); this.store.retryAfterDefeat(); });
    getElement<HTMLButtonElement>('combat-continue').addEventListener('keydown', (event) => { if (event.key === 'Enter') this.store.closeVictory(); });
    getElement<HTMLButtonElement>('combat-retry').addEventListener('keydown', (event) => { if (event.key === 'Enter') { this.resetActionState(); this.store.retryAfterDefeat(); } });
    const audioToggle = document.querySelector<HTMLInputElement>('[data-audio-setting="sfx"]');
    if (audioToggle) {
      audioToggle.checked = this.audioEnabled;
      audioToggle.addEventListener('change', () => this.setAudioEnabled(audioToggle.checked));
    }
    for (const [id, trigger] of [
      ['skill-basic', () => { this.attackHeld = true; window.setTimeout(() => { this.attackHeld = false; }, 120); }],
      ['skill-q', () => { this.queueSkill('q'); }],
      ['skill-e', () => { this.queueSkill('e'); }],
      ['skill-r', () => { this.queueSkill('r'); }],
      ['skill-t', () => { if (this.store.getState().player.characterId === 'hollow-heir') this.queueSkill('t'); }],
      ['skill-dodge', () => { this.pendingDodge = true; }],
    ] as const) {
      getElement<HTMLElement>(id).addEventListener('click', () => {
        const current = this.store.getState();
        if (!this.playing || current.paused || !current.combat || current.combat.result) return;
        this.unlockAudio();
        trigger();
      });
    }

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
    document.addEventListener('pointerdown', this.unlockAudio, { once: true });
    window.addEventListener('keydown', this.onPanelHotkeys);
  }

  private async initializePersistence(): Promise<void> {
    const savedMeta = await this.saveManager.loadMeta();
    this.store.restoreMeta(savedMeta);
    if (!isBiomeUnlocked(this.store.getMeta(), this.selectedBiomeIndex)) this.selectedBiomeIndex = 1;
    this.updateBiomeSelection();
    const saved = await this.saveManager.load();
    if (saved) {
      try {
        this.store.restore({ ...saved, paused: true });
        this.lastLevel = this.store.getState().player.level;
        this.selectedCharacterId = isCharacterId(saved.player.characterId) ? saved.player.characterId : DEFAULT_CHARACTER_ID;
        this.persistSelectedCharacter();
        this.canContinue = saved.run.status === 'active' || saved.run.status === 'victory';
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
      if (this.canPersist) {
        if (this.playing) this.queueSave(state);
        else this.queueMetaSave(this.store.getMeta());
        if (this.hubOpen) this.renderHub();
      }
    });
    this.queueMetaSave(this.store.getMeta());
    this.syncPaused();
  }

  private queueSave(_state: Readonly<GameState>): void {
    this.store.syncActiveCharacterProgress();
    const currentState = this.store.getState();
    const snapshot = structuredClone(currentState as GameState);
    const metaSnapshot = structuredClone(this.store.getMeta());
    void this.saveQueue.enqueue(() => this.saveManager.save(snapshot, metaSnapshot)).catch((error: unknown) => {
      this.showToast(error instanceof Error ? error.message : 'Could not save expedition.');
    });
  }

  private queueMetaSave(meta: Readonly<ReturnType<GameStore['getMeta']>>): void {
    const snapshot = structuredClone(meta);
    void this.saveQueue.enqueue(() => this.saveManager.saveMeta(snapshot)).catch((error: unknown) => {
      this.showToast(error instanceof Error ? error.message : 'Could not save the Veil Sanctum profile.');
    });
  }

  private setMenuPage(page: 'title' | 'setup'): void {
    getElement<HTMLElement>('title-screen-content').classList.toggle('hidden', page !== 'title');
    getElement<HTMLElement>('expedition-setup').classList.toggle('hidden', page !== 'setup');
    getElement<HTMLElement>('main-menu').classList.toggle('setup-active', page === 'setup');
  }

  private setActiveTab(group: string, target: string): void {
    if (!group || !target) return;
    document.querySelectorAll<HTMLButtonElement>(`[data-tab-group="${group}"][data-tab-target]`).forEach((button) => {
      const active = button.dataset.tabTarget === target;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll<HTMLElement>(`[data-tab-panel^="${group}:"]`).forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.tabPanel !== `${group}:${target}`);
    });
  }

  private startNewRun(): void {
    if (!this.persistenceReady) return;
    if (this.canContinue && !window.confirm('Start a new expedition? Your current local run will be replaced.')) return;
    this.closeAllPanels();
    this.menuOpen = false;
    this.playing = true;
    this.resetActionState();
    try { this.store.newRun(createRandomSeed(), this.selectedCharacterId, this.selectedBiomeIndex); }
    catch (error) { this.playing = false; this.menuOpen = true; this.showToast(error instanceof Error ? error.message : 'Could not begin this expedition.'); return; }
    this.lastLevel = this.store.getState().player.level;
    this.canContinue = true;
    getElement<HTMLElement>('main-menu').classList.add('hidden');
    this.showToast(`A new path opens in ${getBiomeDefinition(this.selectedBiomeIndex).name}.`);
    this.syncPaused();
  }

  private startEndlessRift(): void {
    if (!this.persistenceReady || !this.store.getMeta().endgameUnlocked) return;
    if (this.canContinue && !window.confirm('Enter the Endless Rift? Your current local expedition will be replaced.')) return;
    this.closeAllPanels(); this.menuOpen = false; this.playing = true; this.resetActionState();
    try { this.store.newRiftRun(createRandomSeed(), this.selectedCharacterId); }
    catch (error) { this.playing = false; this.menuOpen = true; this.showToast(error instanceof Error ? error.message : 'Could not enter the Rift.'); return; }
    this.lastLevel = this.store.getState().player.level;
    this.canContinue = true;
    getElement<HTMLElement>('main-menu').classList.add('hidden');
    this.showToast('The Endless Rift opens at Depth 1. Each fallen sovereign reveals another fracture.');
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

  /** Victory is the only flow allowed to delete the active expedition save. */
  private finishRunToMenu(): void {
    if (this.storyOpen || this.store.getState().run.status !== 'victory') return;
    this.closeAllPanels();
    getElement<HTMLElement>('victory-overlay').classList.add('hidden');
    this.playing = false;
    this.menuOpen = true;
    this.canContinue = false;
    this.setMenuPage('title');
    getElement<HTMLElement>('main-menu').classList.remove('hidden');
    getElement<HTMLButtonElement>('continue-button').classList.add('hidden');
    getElement<HTMLButtonElement>('menu-export-button').classList.add('hidden');
    this.updateCharacterSelection();
    this.updateBiomeSelection();
    this.syncPaused();
    void this.saveQueue.flush().then(() => this.saveManager.clearActiveRun());
  }

  /** Returning to the title from Settings keeps the active run resumable. */
  private pauseToMenu(): void {
    if (this.storyOpen) return;
    const state = this.store.getState();
    if (!this.playing || state.run.status !== 'active') return;
    this.closeAllPanels();
    this.playing = false;
    this.menuOpen = true;
    this.canContinue = true;
    this.setMenuPage('title');
    getElement<HTMLElement>('victory-overlay').classList.add('hidden');
    getElement<HTMLElement>('main-menu').classList.remove('hidden');
    getElement<HTMLButtonElement>('continue-button').classList.remove('hidden');
    getElement<HTMLButtonElement>('menu-export-button').classList.remove('hidden');
    this.syncPaused();
    this.queueSave(this.store.getState());
    this.updateCharacterSelection();
    this.showToast('Expedition paused. Your progress is ready to continue.');
  }

  private unlockAudio = (): void => { void this.audio.unlock(); };

  private async exportSave(): Promise<void> {
    try {
      const blob = await this.saveManager.exportJson(this.store.getState(), this.store.getMeta());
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
      const imported = await this.saveManager.importJson(file);
      const state = imported.state;
      if (imported.meta) this.store.restoreMeta(imported.meta);
      this.store.restore({ ...state, paused: true });
      this.lastLevel = state.player.level;
      this.selectedCharacterId = this.store.getState().player.characterId ?? DEFAULT_CHARACTER_ID;
      this.selectedBiomeIndex = state.run.biomeIndex;
      this.persistSelectedCharacter();
      try { localStorage.setItem(BIOME_STORAGE_KEY, String(this.selectedBiomeIndex)); } catch { /* Imported choice remains active for this session. */ }
      this.updateCharacterSelection();
      this.updateBiomeSelection();
      this.resetActionState();
      this.closeAllPanels();
      this.playing = true;
      this.menuOpen = false;
      getElement<HTMLElement>('main-menu').classList.add('hidden');
      this.canContinue = state.run.status === 'active' || state.run.status === 'victory';
      getElement<HTMLButtonElement>('continue-button').classList.toggle('hidden', !this.canContinue);
      getElement<HTMLButtonElement>('menu-export-button').classList.toggle('hidden', !this.canContinue);
      getElement<HTMLButtonElement>('continue-button').disabled = !this.canContinue;
      this.queueSave(this.store.getState());
      this.queueMetaSave(this.store.getMeta());
      this.showToast('Save and Veil Sanctum profile imported successfully.');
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
    if (!isCharacterId(value) || !this.store.getMeta().unlockedCharacterIds.includes(value)) {
      this.showToast('This character has not joined your party yet.');
      return;
    }
    this.selectedCharacterId = value;
    this.persistSelectedCharacter();
    this.updateCharacterSelection();
  }

  private persistSelectedCharacter(): void {
    try { localStorage.setItem(CHARACTER_STORAGE_KEY, this.selectedCharacterId); } catch { /* Current selection remains active for this session. */ }
  }

  private getCharacterUnlockHint(characterId: CharacterId): string {
    if (characterId === 'veilstrider') return 'CLEAR THE HOLLOW WARDEN';
    if (characterId === 'thornweaver') return 'CLEAR THE IRON COLOSSUS';
    if (characterId === 'hollow-heir') return 'CLEAR THE BELL BELOW';
    return 'AVAILABLE';
  }

  private updateCharacterSelection(): void {
    const meta = this.store.getMeta();
    if (!meta.unlockedCharacterIds.includes(this.selectedCharacterId)) {
      this.selectedCharacterId = meta.activeLeaderId;
      this.persistSelectedCharacter();
    }
    const character = getCharacterDefinition(this.selectedCharacterId);
    document.querySelectorAll<HTMLButtonElement>('[data-character-select]').forEach((button) => {
      const id = button.dataset.characterSelect;
      if (!isCharacterId(id)) return;
      const unlocked = meta.unlockedCharacterIds.includes(id);
      const selected = id === this.selectedCharacterId;
      button.disabled = !unlocked;
      button.classList.toggle('selected', selected);
      button.classList.toggle('selection-locked', !unlocked);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', unlocked ? getCharacterDefinition(id).name : `${getCharacterDefinition(id).name}. Locked. ${this.getCharacterUnlockHint(id)}.`);
      let lockNote = button.querySelector<HTMLElement>('[data-character-lock]');
      if (!unlocked) {
        if (!lockNote) {
          lockNote = document.createElement('span');
          lockNote.dataset.characterLock = 'true';
          lockNote.className = 'character-lock-note';
          button.append(lockNote);
        }
        lockNote.textContent = `LOCKED · ${this.getCharacterUnlockHint(id)}`;
      } else lockNote?.remove();
    });
    const detail = document.getElementById('selected-character-detail');
    if (detail) {
      const skillPreview = Object.values(character.skills).filter(Boolean).map((skill) => `<span><b>${skill!.key}</b>${escapeHtml(skill!.name)}</span>`).join('');
      detail.innerHTML = `<strong>${escapeHtml(character.name)}</strong><span>${escapeHtml(character.title)} · ${escapeHtml(character.role)}</span><p>${escapeHtml(character.summary)}</p><div class="selected-skill-preview">${skillPreview}</div><small>PASSIVE · ${escapeHtml(character.passiveName)} — ${escapeHtml(character.passive)}</small>`;
    }
    const start = document.getElementById('new-run-button');
    if (start) start.innerHTML = `BEGIN AS ${escapeHtml(character.name.toUpperCase())}<small>ENTER ${escapeHtml(getBiomeDefinition(this.selectedBiomeIndex).name.toUpperCase())}</small>`;
    const selectionHint = document.getElementById('roster-hint');
    if (selectionHint) selectionHint.textContent = `${meta.activePartyIds.length} / 4 PARTY MEMBERS · CHARACTERS JOIN THROUGH BIOME STORY EVENTS`;
  }

  private selectBiome(index: number): void {
    if (!Number.isInteger(index) || !isBiomeUnlocked(this.store.getMeta(), index)) {
      this.showToast('This biome remains sealed. Defeat the previous biome boss to open the path.');
      return;
    }
    this.selectedBiomeIndex = index;
    try { localStorage.setItem(BIOME_STORAGE_KEY, String(index)); } catch { /* Selection remains active for this session. */ }
    this.updateBiomeSelection();
  }

  private updateBiomeSelection(): void {
    const biome = getBiomeDefinition(this.selectedBiomeIndex);
    const meta = this.store.getMeta();
    document.querySelectorAll<HTMLButtonElement>('[data-biome-select]').forEach((button) => {
      const index = Number(button.dataset.biomeSelect);
      let definition: ReturnType<typeof getBiomeDefinition> | null = null;
      try { definition = getBiomeDefinition(index); } catch { return; }
      const selected = index === this.selectedBiomeIndex;
      const unlocked = isBiomeUnlocked(meta, index);
      button.disabled = !unlocked;
      button.classList.toggle('selected', selected);
      button.classList.toggle('biome-locked', !unlocked);
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', `${definition.name}${unlocked ? '' : `, locked. Defeat ${getBiomeDefinition(index - 1).name}'s boss.`}`);
      const stateLabel = button.querySelector<HTMLElement>('[data-biome-state]');
      if (stateLabel) stateLabel.textContent = unlocked ? (selected ? 'SELECTED' : 'UNLOCKED') : 'LOCKED · BOSS GATE';
    });
    const detail = document.getElementById('selected-biome-detail');
    if (detail) detail.textContent = `${biome.subtitle.toUpperCase()} · ITEM LEVEL ${biome.minimumItemLevel}+ · ${biome.description}`;
    const menuName = document.getElementById('menu-biome-name');
    if (menuName) menuName.textContent = biome.name.toUpperCase();
    const start = document.getElementById('new-run-button');
    if (start) start.innerHTML = `BEGIN AS ${escapeHtml(getCharacterDefinition(this.selectedCharacterId).name.toUpperCase())}<small>ENTER ${escapeHtml(biome.name.toUpperCase())}</small>`;
    const riftButton = document.getElementById('endless-rift-button') as HTMLButtonElement | null;
    if (riftButton) {
      const unlocked = meta.endgameUnlocked === true;
      riftButton.classList.toggle('hidden', !unlocked);
      riftButton.disabled = !unlocked;
      const best = meta.bestRiftDepth ?? 0;
      riftButton.innerHTML = `ENTER THE ENDLESS RIFT<small>${best > 0 ? `BEST DEPTH ${best} · ` : ''}ENDLESS ENDGAME EXPEDITION</small>`;
    }
  }

  private closeAllPanels(): void {
    this.settingsOpen = false; this.mapOpen = false; this.inventoryOpen = false; this.rewardOpen = false; this.choiceOpen = false; this.hubOpen = false;
    this.mapDismissedForRoom = null; this.choiceDismissedForRoom = null;
    this.settingsPanel.classList.add('hidden');
    getElement<HTMLElement>('map-overlay').classList.add('hidden');
    getElement<HTMLElement>('inventory-overlay').classList.add('hidden');
    getElement<HTMLElement>('reward-overlay').classList.add('hidden');
    getElement<HTMLElement>('room-choice-overlay').classList.add('hidden');
    getElement<HTMLElement>('hub-overlay').classList.add('hidden');
  }

  private closeModal(id: string): void {
    if (id === 'map-overlay') {
      this.mapOpen = false;
      this.mapDismissedForRoom = this.store.getState().run.currentRoomId;
    }
    else if (id === 'inventory-overlay') this.inventoryOpen = false;
    else if (id === 'hub-overlay') this.hubOpen = false;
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

  private openHub(): void {
    if (this.playing) return;
    this.setActiveTab('hub', 'rites');
    this.hubOpen = true;
    this.renderHub();
    getElement<HTMLElement>('hub-overlay').classList.remove('hidden');
    this.syncPaused();
  }

  private closeHub(): void {
    if (!this.hubOpen) return;
    this.hubOpen = false;
    getElement<HTMLElement>('hub-overlay').classList.add('hidden');
    this.syncPaused();
  }

  private renderHub(): void {
    const meta = this.store.getMeta();
    getElement<HTMLElement>('hub-party-count').textContent = `${meta.activePartyIds.length} / 4 RECRUITED`;
    this.sanctumView.render(meta, this.vaultRarityFilter, this.vaultSortMode, {
      shardCount: getElement<HTMLElement>('hub-shard-count'),
      goldCount: getElement<HTMLElement>('hub-gold-count'),
      record: getElement<HTMLElement>('hub-record'),
      upgrades: getElement<HTMLElement>('hub-upgrades'),
      sharedInventory: getElement<HTMLElement>('hub-shared-inventory'),
      partyRoster: getElement<HTMLElement>('hub-party-roster'),
      inventoryCapacity: getElement<HTMLElement>('hub-inventory-capacity'),
      rarityFilter: getElement<HTMLSelectElement>('hub-vault-filter'),
      sortMode: getElement<HTMLSelectElement>('hub-vault-sort'),
    }, {
      onUpgrade: (id) => {
        const result = this.store.purchaseMetaUpgrade(id);
        this.showToast(result.message);
        if (result.ok) this.audio.play('upgrade');
        this.renderHub();
      },
      onDiscard: (uid) => {
        this.store.discardInventoryItem(uid);
        this.showToast('Relic discarded from the shared vault.');
        this.renderHub();
      },
    });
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
    this.setActiveTab('settings', 'combat');
    this.settingsOpen = true;
    this.attackHeld = false;
    this.pendingSkills = [];
    this.pendingTargetingSkill = null;
    for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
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
  private handleEscapeKey(): void {
    if (this.storyOpen) { this.skipStoryEvent(); return; }
    if (this.pendingTargetingSkill) { this.pendingTargetingSkill = null; for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending'); this.showToast('Skill targeting cancelled.'); return; }
    if (this.settingsOpen) { this.closeSettings(); return; }
    if (this.hubOpen) { this.closeHub(); return; }
    if (this.mapOpen) { this.closeModal('map-overlay'); return; }
    if (this.inventoryOpen) { this.closeModal('inventory-overlay'); return; }
    if (this.choiceOpen) { this.closeModal('room-choice-overlay'); return; }
    if (this.rewardOpen) { this.closeModal('reward-overlay'); return; }
    this.openSettings(false);
  }

  private syncPaused(): void {
    const state = this.store.getState();
    const shouldPause = this.menuOpen || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen || this.hubOpen || this.storyOpen || state.run.status === 'victory';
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

  private setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    this.audio.setEnabled(enabled);
    try { localStorage.setItem(AUDIO_STORAGE_KEY, String(enabled)); } catch { /* Session setting still applies. */ }
    if (enabled) { void this.audio.unlock(); this.audio.play('upgrade'); }
    this.showToast(enabled ? 'Sound effects enabled.' : 'Sound effects muted.');
  }

  private setHudPreference(key: HudKey, value: boolean): void {
    this.hudPreferences[key] = key === 'health' ? true : value;
    try { localStorage.setItem(HUD_STORAGE_KEY, JSON.stringify(this.hudPreferences)); } catch { /* Session preference still applies. */ }
    this.applyHudVisibility();
  }
  private applyHudVisibility(): void {
    // Vitality is a fixed gameplay anchor and is intentionally never hidden.
    this.hudPreferences.health = true;
    const visibility: Record<HudKey, HTMLElement> = { health: this.healthHud, character: this.characterHud, fps: this.fpsHud, position: this.positionHud };
    for (const key of Object.keys(visibility) as HudKey[]) {
      visibility[key].classList.toggle('hidden', key !== 'health' && !this.hudPreferences[key]);
    }
    this.gameHud.classList.toggle('hidden', !this.playing);
    this.gameHud.setAttribute('aria-hidden', String(!this.playing));
  }

  private resetPlayerPosition(): void {
    const state = this.store.getState();
    if (state.combat || state.paused || !this.playing) return;
    this.input.clearMovement();
    this.store.resetPlayerPosition();
  }

  /** Clears only transient targeting/input state after a tag swap; shared skill cooldowns are not reset. */
  private resetSwapInputState(): void {
    this.actionController.resetForCharacterSwap();
    this.attackHeld = false;
    this.pendingSkills = [];
    this.pendingDodge = false;
    this.pendingTargetCycle = false;
    this.pendingTargetPick = false;
    this.pendingTargetingSkill = null;
    for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
    this.selectedTargetId = null;
    this.lastDodging = false;
    this.lastSwing = null;
    this.lastActionHudCharacterId = null;
  }

  private resetActionState(): void {
    this.actionController.reset();
    this.attackHeld = false;
    this.pendingSkills = [];
    this.pendingDodge = false;
    this.pendingTargetCycle = false;
    this.pendingTargetPick = false;
    this.pendingTargetingSkill = null;
    for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
    this.selectedTargetId = null;
    this.lastDodging = false;
    this.lastSwing = null;
    this.lastActionHudCharacterId = null;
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
    const currentCharacterId = state.player.characterId ?? DEFAULT_CHARACTER_ID;
    if (this.lastObservedCharacterId !== null && this.lastObservedCharacterId !== currentCharacterId) this.resetSwapInputState();
    this.lastObservedCharacterId = currentCharacterId;
    this.applyHudVisibility();
    const menuMeta = this.store.getMeta();
    const menuSignature = `${(menuMeta.unlockedBiomeIndices ?? [1]).join(',')}|${menuMeta.endgameUnlocked === true}|${menuMeta.bestRiftDepth ?? 0}`;
    if (menuSignature !== this.lastMetaMenuSignature) { this.lastMetaMenuSignature = menuSignature; this.updateBiomeSelection(); }
    const rosterSignature = `${menuMeta.unlockedCharacterIds.join(',')}|${menuMeta.activePartyIds.join(',')}|${menuMeta.activeLeaderId}`;
    if (rosterSignature !== this.lastRosterSignature) { this.lastRosterSignature = rosterSignature; this.updateCharacterSelection(); if (this.hubOpen) this.renderHub(); }
    getElement<HTMLElement>('world-tools').classList.toggle('hidden', !this.playing);
    this.settingsButton.classList.toggle('hidden', !this.playing);
    const healthRatio = Math.max(0, state.player.hp / state.player.maxHp);
    const healthBar = getElement<HTMLElement>('hud-health-fill');
    healthBar.classList.toggle('low-health', healthRatio <= 0.3);
    const portrait = getElement<HTMLImageElement>('hud-player-portrait');
    const portraitSrc = getCharacterDefinition(state.player.characterId).portrait;
    if (portrait.getAttribute('src') !== portraitSrc) portrait.src = portraitSrc;
    this.healthHud.style.setProperty('--hud-portrait', `url("${portraitSrc}")`);
    updatePlayerHud(state, {
      characterName: getElement<HTMLElement>('hud-character-name'),
      characterLevel: getElement<HTMLElement>('hud-character-level'),
      characterXp: getElement<HTMLElement>('hud-character-xp'),
      characterXpFill: getElement<HTMLElement>('hud-character-xp-fill'),
      healthValue: getElement<HTMLElement>('hud-health-value'),
      healthFill: healthBar,
    });
    this.updateHudHealthTrail(healthRatio);
    const goldEl = document.getElementById('hud-gold-value');
    if (goldEl) goldEl.textContent = `${state.run.gold} G`;
    if (this.playing && state.player.level > this.lastLevel) {
      this.audio.play('levelUp');
      this.renderer.showLevelUpBanner(state.player.position, state.player.level);
      this.showToast(`Level up! Reached level ${state.player.level}.`);
    }
    this.lastLevel = state.player.level;
    this.updatePosition(state);
    this.updatePartyDock();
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

  private updateHudHealthTrail(ratio: number): void {
    const trail = getElement<HTMLElement>('hud-health-trail');
    const next = Math.max(0, Math.min(1, ratio)) * 100;
    const previous = this.lastHudHealthRatio * 100;
    if (next < previous) {
      trail.style.transition = 'none';
      trail.style.width = `${previous}%`;
      requestAnimationFrame(() => {
        trail.style.transition = 'width .52s .28s cubic-bezier(.18,.68,.26,1)';
        trail.style.width = `${next}%`;
      });
    } else {
      trail.style.transition = 'width .24s ease-out';
      trail.style.width = `${next}%`;
    }
    this.lastHudHealthRatio = Math.max(0, Math.min(1, ratio));
  }

  private getStoryModalElements(): StoryModalElements {
    return {
      root: getElement<HTMLElement>('story-modal'),
      title: getElement<HTMLElement>('story-title'),
      portrait: getElement<HTMLImageElement>('story-portrait'),
      speaker: getElement<HTMLElement>('story-speaker'),
      text: getElement<HTMLElement>('story-text'),
      progress: getElement<HTMLElement>('story-progress'),
      next: getElement<HTMLButtonElement>('story-next'),
    };
  }

  private openStoryEvent(event: StoryEventDefinition): void {
    if (this.storyOpen || this.store.getMeta().seenStoryEventIds.includes(event.id)) return;
    this.storyOpen = true;
    this.activeStoryEvent = event;
    this.storyLineIndex = 0;
    this.storyModalView.render(event, this.storyLineIndex, this.getStoryModalElements());
    this.syncPaused();
  }

  private advanceStoryEvent(): void {
    const event = this.activeStoryEvent;
    if (!event) return;
    if (this.storyLineIndex < event.lines.length - 1) {
      this.storyLineIndex += 1;
      this.storyModalView.render(event, this.storyLineIndex, this.getStoryModalElements());
      return;
    }
    this.finishStoryEvent();
  }

  private skipStoryEvent(): void {
    if (!this.activeStoryEvent) return;
    this.finishStoryEvent();
  }

  private finishStoryEvent(): void {
    const event = this.activeStoryEvent;
    if (!event) return;
    const result = this.store.completeStoryEvent(event.id);
    this.storyOpen = false;
    this.activeStoryEvent = null;
    this.storyLineIndex = 0;
    this.storyModalView.hide(this.getStoryModalElements());
    if (result.ok) {
      this.updateCharacterSelection();
      this.showToast(result.unlockedCharacterId
        ? `${getCharacterDefinition(result.unlockedCharacterId).name} joined your party. Press ${this.store.getMeta().activePartyIds.indexOf(result.unlockedCharacterId) + 1} to tag in.`
        : result.message);
      this.audio.play('upgrade');
    } else this.showToast(result.message);
    this.syncPaused();
    this.updateAutomaticPanels(this.store.getState());
  }

  private updatePartyDock(): void {
    const dock = getElement<HTMLElement>('party-dock');
    const meta = this.store.getMeta();
    const characterId = this.store.getState().player.characterId ?? DEFAULT_CHARACTER_ID;
    const markup = renderPartyDock(meta, characterId, 0);
    if (markup !== this.lastPartyDockMarkup) {
      dock.innerHTML = markup;
      this.lastPartyDockMarkup = markup;
      dock.querySelectorAll<HTMLButtonElement>('[data-party-slot]').forEach((button) => button.addEventListener('click', () => {
        const slot = Number(button.dataset.partySlot);
        const result = this.store.switchActiveCharacter(slot);
        if (result.ok) { this.resetSwapInputState(); this.showToast(result.message); }
        else this.showToast(result.message);
      }));
    }
    dock.classList.toggle('hidden', !this.playing || meta.activePartyIds.length <= 1);
    const cooldown = this.store.getPartySwapCooldown();
    dock.querySelectorAll<HTMLButtonElement>('[data-party-slot]').forEach((button) => {
      const isActive = button.dataset.partyActive === 'true';
      const isDown = button.dataset.partyDown === 'true';
      const locked = !isActive && !isDown && cooldown > 0;
      button.disabled = isActive || isDown || locked;
      button.classList.toggle('cooling', locked);
      const label = button.querySelector<HTMLElement>('[data-party-state]');
      if (label) label.textContent = isDown ? 'DOWN' : isActive ? 'ACTIVE' : locked ? `${(cooldown / 1000).toFixed(1)}s` : `${button.dataset.partyHp ?? '—'} HP`;
      const cooldownRing = button.querySelector<HTMLElement>('.party-dock-cooldown');
      if (cooldownRing) cooldownRing.style.setProperty('--cooldown-progress', `${Math.max(0, Math.min(1, cooldown / 1200)) * 100}%`);
    });
  }

  private updateAutomaticPanels(state: Readonly<GameState>): void {
    if (this.menuOpen || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.choiceOpen || state.combat) return;
    const pendingStory = this.store.getPendingStoryEvent();
    if (pendingStory && !this.storyOpen) { this.openStoryEvent(pendingStory); return; }
    if (this.storyOpen) return;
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
    const signature = `${combat.result}|${combat.log.join('|')}|${enemy.hp}|${state.player.hp}|${enemy.statuses.map((status) => `${status.id}:${status.stacks}`).join(',')}`;
    if (signature === this.lastCombatSignature) return;
    this.lastCombatSignature = signature;
    getElement<HTMLElement>('combat-enemy-name').textContent = enemy.name.toUpperCase();
    getElement<HTMLElement>('combat-overlay').querySelector<HTMLElement>('.combat-header .eyebrow')!.textContent = `ENCOUNTER / ${getBiomeDefinition(state.run.biomeIndex).name.toUpperCase()}`;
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
      const meta = this.store.getMeta();
      getElement<HTMLElement>('combat-result-copy').textContent = `Your party withdraws to the checkpoint. All ${meta.sharedInventory.length} shared relics, equipped items, ${meta.gold} Gold and character progress remain safe.`;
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
        else if (state.enemies.some((enemy) => enemy.hp > 0)) message = 'APPROACH FOE TO ENGAGE';
        else if (room && room.cleared && room.nextRoomIds.length > 0) message = 'M  /  OPEN MAP TO ADVANCE';
      }
    }
    if (message === this.lastPromptText) return;
    this.lastPromptText = message;
    this.interactionPrompt.textContent = message;
    this.interactionPrompt.classList.toggle('hidden', !message);
  }

  private renderMap(state: Readonly<GameState>): void {
    const biome = getBiomeDefinition(state.run.biomeIndex);
    const mapHeading = getElement<HTMLElement>('map-overlay').querySelector<HTMLElement>('.modal-heading h2');
    const mapEyebrow = getElement<HTMLElement>('map-overlay').querySelector<HTMLElement>('.eyebrow');
    const mapCopy = getElement<HTMLElement>('map-overlay').querySelector<HTMLElement>('.modal-heading p');
    if (mapHeading) mapHeading.textContent = biome.name;
    const mapPanel = getElement<HTMLElement>('map-overlay').querySelector<HTMLElement>('.map-panel');
    if (mapPanel) mapPanel.dataset.biome = biome.id;
    if (mapEyebrow) mapEyebrow.textContent = state.run.mode === 'rift' ? `BIOME ${String(biome.index).padStart(2, '0')} / RIFT DEPTH ${String(state.run.riftDepth ?? 1).padStart(2, '0')}` : `BIOME ${String(biome.index).padStart(2, '0')} / ROUTE CHART` ;
    if (mapCopy) mapCopy.textContent = biome.description;
    const board = getElement<HTMLElement>('route-board');
    const current = state.run.rooms.find((room) => room.id === state.run.currentRoomId);
    const available = new Set(getAvailableRooms(state.run.rooms, state.run.currentRoomId).map((room) => room.id));
    const byId = new Map(state.run.rooms.map((room) => [room.id, room]));
    const xAt = (x: number): number => 50 + x * 100;
    const yAt = (y: number): number => 150 + (y - 2) * 65;
    const lineMarkup = state.run.rooms.flatMap((room) => room.nextRoomIds.map((nextId) => {
      const target = byId.get(nextId);
      if (!target) return '';
      const routeClass = room.cleared && target.cleared
        ? 'route-cleared'
        : (room.id === current?.id || available.has(target.id) ? 'route-open' : 'route-locked');
      return `<line class="${routeClass}" x1="${xAt(room.x)}" y1="${yAt(room.y)}" x2="${xAt(target.x)}" y2="${yAt(target.y)}" />`;
    })).join('');
    const nodeMarkup = state.run.rooms.map((room) => {
      const isCurrent = room.id === current?.id;
      const isAvailable = available.has(room.id);
      const isLocked = !isCurrent && !room.cleared && !isAvailable;
      const classes = ['map-node', isCurrent ? 'current' : '', room.cleared ? 'cleared' : '', isAvailable && !room.cleared ? 'available' : '', isLocked ? 'locked' : ''].filter(Boolean).join(' ');
      const x = 8 + room.x * 16.2;
      const y = 50 + (room.y - 2) * 22;
      const status = isCurrent ? 'Current room' : room.cleared ? 'Cleared' : isAvailable ? 'Open path' : 'Unexplored';
      const disabled = !(isAvailable && !state.combat && state.run.status === 'active');
      const icon = ROOM_ICON_PATHS[room.type];
      const symbol = icon ? `<img class="node-icon" src="${icon}" alt="" />` : (ROOM_SYMBOLS[room.type] ?? '◇');
      return `<button class="${classes}" style="left:${x}%;top:${y}%" data-room-id="${escapeHtml(room.id)}" aria-label="${escapeHtml(roomLabel(room.type, state.run.biomeIndex))}, ${status}" ${disabled ? 'disabled' : ''}><span class="node-symbol" aria-hidden="true">${symbol}</span><span class="node-name">${escapeHtml(roomLabel(room.type, state.run.biomeIndex))}</span></button>`;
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
    this.inventoryView.render(state, this.store.getMeta(), {
      equipmentGrid: getElement<HTMLElement>('equipment-grid'),
      inventoryGrid: getElement<HTMLElement>('inventory-grid'),
      inventorySummary: getElement<HTMLElement>('inventory-summary'),
      packCount: getElement<HTMLElement>('pack-count'),
      characterOverview: getElement<HTMLElement>('character-overview'),
      characterTabs: getElement<HTMLElement>('inventory-character-tabs'),
      statSummary: getElement<HTMLElement>('stat-summary'),
    }, {
      onSelectCharacter: (characterId) => { this.inventoryView.selectCharacter(characterId); this.renderInventory(this.store.getState()); },
      onUnequip: (slot, characterId) => this.store.unequipItem(slot, characterId),
      onEquip: (uid, characterId) => this.store.equipItem(uid, characterId),
      onEquipRing: (uid, slot, characterId) => this.store.equipItem(uid, characterId, slot),
      onDiscard: (uid) => this.store.discardInventoryItem(uid),
    });
  }

  private renderRewards(state: Readonly<GameState>): void {
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    const biome = getBiomeDefinition(state.run.biomeIndex);
    const riftSpoils = state.run.mode === 'rift' && room?.type === 'start' && state.run.pendingLoot.length > 0;
    getElement<HTMLElement>('reward-title').textContent = riftSpoils ? `Rift Depth ${Math.max(1, (state.run.riftDepth ?? 1) - 1)} · Sovereign Spoils` : room?.type === 'treasure' ? biome.treasureTitle : room?.type === 'boss' ? biome.bossRewardTitle : 'Relics Recovered';
    getElement<HTMLElement>('reward-copy').textContent = this.store.getMeta().sharedInventory.length >= getMetaInventoryCapacity(this.store.getMeta()) ? 'Your shared inventory is full. Expand its capacity or discard a relic before claiming more.' : 'Claim any relic to keep it permanently across all future expeditions.';
    const list = getElement<HTMLElement>('reward-list');
    list.innerHTML = state.run.pendingLoot.map((item) => {
      const full = this.store.getMeta().sharedInventory.length >= getMetaInventoryCapacity(this.store.getMeta());
      return `<article class="item-card ${getItemRarityClass(item)}">${renderItemDetails(item, state.run.equipment)}<div class="item-actions"><button class="small-action" type="button" data-claim="${escapeHtml(item.uid)}" ${full ? 'disabled' : ''}>TAKE RELIC</button><button class="small-action" type="button" data-open-pack>OPEN PACK</button></div></article>`;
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
      const biome = getBiomeDefinition(state.run.biomeIndex);
      const restName = biome.restAction;
      const restRelicNote = `Purchase a guaranteed Rare relic · Item Level ${biome.minimumItemLevel}+.`;
      getElement<HTMLElement>('choice-eyebrow').textContent = `${biome.name.toUpperCase()} / SAFE PASSAGE`;
      getElement<HTMLElement>('choice-title').textContent = biome.restTitle;
      getElement<HTMLElement>('choice-copy').textContent = `You have ${state.player.hp} of ${state.player.maxHp} vitality and ${this.store.getMeta().gold} account Gold. Rest or trade with the wandering merchant.`;
      const canAfford = this.store.getMeta().gold >= 55;
      const packFull = this.store.getMeta().sharedInventory.length >= getMetaInventoryCapacity(this.store.getMeta());
      const buyDisabled = !canAfford || packFull;
      const buyNote = packFull ? 'Pack is full — make room first.' : !canAfford ? `Need ${55 - this.store.getMeta().gold} more gold.` : restRelicNote;
      actions.innerHTML = `<button class="choice-button" data-rest="heal"><span><strong>${restName}</strong><small>Recover 38 vitality and clear active status effects. Free.</small></span><b>✚</b></button><button class="choice-button" data-buy-rest-relic ${buyDisabled ? 'disabled' : ''}><span><strong>BUY A RARE RELIC</strong><small>${escapeHtml(buyNote)}</small></span><b>55 G</b></button><button class="choice-button" data-rest="leave"><span><strong>LEAVE THE SANCTUARY</strong><small>Keep your current condition and continue onward.</small></span><b>→</b></button>`;
      actions.querySelectorAll<HTMLButtonElement>('[data-rest]').forEach((button) => button.addEventListener('click', () => { this.closeModal('room-choice-overlay'); this.store.resolveRest(button.dataset.rest === 'heal'); }));
      actions.querySelector<HTMLButtonElement>('[data-buy-rest-relic]')?.addEventListener('click', () => {
        const result = this.store.purchaseRestRelic();
        this.showToast(result.message);
        if (result.ok) { this.closeModal('room-choice-overlay'); this.audio.play('chest'); }
      });
    } else {
      getElement<HTMLElement>('choice-eyebrow').textContent = `${getBiomeDefinition(state.run.biomeIndex).name.toUpperCase()} / A FATEFUL CHOICE`;
      const biome = getBiomeDefinition(state.run.biomeIndex);
      getElement<HTMLElement>('choice-title').textContent = biome.eventTitle;
      getElement<HTMLElement>('choice-copy').textContent = biome.eventCopy;
      const blessingLabel = biome.blessingLabel;
      actions.innerHTML = `<button class="choice-button" data-event="blood-price"><span><strong>PAY IN BLOOD</strong><small>Lose 15 vitality to gain 30 gold.</small></span><b>＋30 G</b></button><button class="choice-button" data-event="moss-blessing"><span><strong>${blessingLabel}</strong><small>Recover 22 vitality and offer up to 10 gold.</small></span><b>✚ 22</b></button><button class="choice-button" data-event="ancient-cache"><span><strong>ASK FOR A SEALED RELIC</strong><small>Receive an uncommon item and let the old bargain close.</small></span><b>◇</b></button>`;
      actions.querySelectorAll<HTMLButtonElement>('[data-event]').forEach((button) => button.addEventListener('click', () => { this.closeModal('room-choice-overlay'); this.store.resolveEvent(button.dataset.event as EventChoice); }));
    }
  }

  private showVictory(state: Readonly<GameState>): void {
    const overlay = getElement<HTMLElement>('victory-overlay');
    overlay.classList.remove('hidden');
    const biome = getBiomeDefinition(state.run.biomeIndex);
    getElement<HTMLElement>('victory-overlay').querySelector<HTMLElement>('.eyebrow')!.textContent = `BIOME ${String(biome.index).padStart(2, '0')} / CLEARED`;
    getElement<HTMLElement>('victory-overlay').querySelector<HTMLElement>('h2')!.textContent = `${biome.name} Restored`;
    getElement<HTMLElement>('victory-overlay').querySelector<HTMLElement>('p')!.textContent = `${biome.subtitle}. The path has quieted, and the Sanctum remembers your victory.`;
    const nextBiome = BIOME_DEFINITIONS.find((entry) => entry.index === biome.index + 1);
    if (nextBiome) getElement<HTMLElement>('victory-overlay').querySelector<HTMLElement>('p')!.textContent += ` ${nextBiome.name} is now open in the expedition selection.`;
    if (this.store.getMeta().endgameUnlocked) getElement<HTMLElement>('victory-overlay').querySelector<HTMLElement>('p')!.textContent += ' The Endless Rift is now open from the title screen.';
    getElement<HTMLElement>('victory-stats').innerHTML = `<span>${state.run.kills} FOES DEFEATED</span><span>${state.run.gold} GOLD</span><span>${state.run.xp} XP</span><span>LEVEL ${state.player.level}</span><span>${this.store.getMeta().shards} VEIL SHARDS</span>`;
  }

  private showToast(message: string): void {
    if (!message || message === this.lastToast) return;
    this.lastToast = message;
    const toast = getElement<HTMLElement>('toast');
    toast.textContent = message;
    toast.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => { toast.classList.add('hidden'); this.lastToast = ''; }, 3200);
  }

  private frame = (timestamp: number): void => {
    if (this.destroyed) return;
    const rawDelta = this.previousTimestamp === 0 ? 0 : (timestamp - this.previousTimestamp) / 1000;
    const deltaSeconds = Math.min(rawDelta, 0.05);
    this.previousTimestamp = timestamp;
    this.hitStopRemaining = Math.max(0, this.hitStopRemaining - deltaSeconds);
    this.renderer.updateEffects(deltaSeconds);
    let state = this.store.getState();
    if (timestamp - this.partyDockTimestamp >= 120) {
      this.partyDockTimestamp = timestamp;
      this.updatePartyDock();
    }

    if (this.playing && !state.paused && state.run.status === 'active' && deltaSeconds > 0 && this.hitStopRemaining <= 0) {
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
        cursorWorld: pointerWorld,
        targetPlacement: this.targetPlacement,
      };
      this.pendingSkills = [];
      this.pendingDodge = false;
      this.pendingTargetCycle = false;
      this.pendingTargetPick = false;

      const actionStep = this.actionController.step(state, actionInput, deltaSeconds, this.combatMode);
      const wasDodging = this.lastDodging;
      if (actionStep.swing) {
        this.audio.play('slash');
        const actor = state.player.characterId ?? DEFAULT_CHARACTER_ID;
        const effectByCharacter: Record<CharacterId, Record<ActionSwingType, 'slash' | 'critical' | 'poison' | 'thorn' | 'rift' | 'dodge' | 'burn'>> = {
          'ashen-vanguard': { basic: 'slash', q: 'dodge', e: 'critical', r: 'burn', t: 'rift' },
          veilstrider: { basic: 'slash', q: 'dodge', e: 'critical', r: 'slash', t: 'rift' },
          thornweaver: { basic: 'thorn', q: 'thorn', e: 'thorn', r: 'poison', t: 'rift' },
          'hollow-heir': { basic: 'rift', q: 'rift', e: 'dodge', r: 'rift', t: 'rift' },
        };
        const effectKey = effectByCharacter[actor][actionStep.swing];
        this.renderer.showSkillEffect(actionStep.swingTargetPosition ?? actionStep.player.position, effectKey, Math.atan2(actionStep.aimDirection.y, actionStep.aimDirection.x), actionStep.swing === 'r' || actionStep.swing === 't' ? 1.25 : 0.9);
      }
      if (actionStep.dodging && !wasDodging) { this.renderer.showDodge(state.player.position, getCharacterDefinition(state.player.characterId).accent); this.audio.play('dodge'); }
      this.currentAimDirection = actionStep.aimDirection;
      this.selectedTargetId = actionStep.selectedTargetId;
      this.lastDodging = actionStep.dodging;
      if (actionStep.swing) this.lastSwing = { type: actionStep.swing, direction: actionStep.aimDirection, at: timestamp, targetPosition: actionStep.swingTargetPosition };
      if (actionStep.encounterStarted) this.store.startCombat(actionStep.encounterStarted);
      this.store.setActionFrame(actionStep.player, actionStep.enemies, false);

      const damageScale = getCombatDamageMultiplier(this.combatMode);
      for (const hit of actionStep.enemyHits) {
        const target = this.store.getState().enemies.find((enemy) => enemy.id === hit.enemyId);
        const feedback = this.store.applyRealtimeEnemyHit(hit.enemyId, hit.multiplier, damageScale,
          hit.statusId ? { id: hit.statusId, stacks: hit.statusStacks ?? 1, duration: hit.statusDuration ?? 2 } : undefined);
        if (feedback && target) {
          this.renderer.showDamageNumber(hit.enemyId, feedback.position, feedback.damage, feedback.critical, hit.statusId ? hit.statusId.toUpperCase() : '');
          if (hit.statusId === 'poison') this.renderer.showSkillEffect(feedback.position, 'poison', 0, 0.85);
          else if (hit.statusId === 'burn') this.renderer.showSkillEffect(feedback.position, 'burn', 0, 0.78);
          else if (hit.statusId === 'corrosion') this.renderer.showSkillEffect(feedback.position, 'rift', 0, 0.72);
          this.audio.play(feedback.critical ? 'critical' : 'hit');
          if (feedback.critical && target.tier === 'boss') this.hitStopRemaining = Math.max(this.hitStopRemaining, 0.055);
          if (feedback.defeated) this.renderer.showEnemyDefeat(feedback.position, getCharacterDefinition(this.store.getState().player.characterId).accent);
        }
      }
      for (const hit of actionStep.playerHits) {
        const feedback = this.store.applyRealtimePlayerHit(hit.enemyId, hit.multiplier,
          hit.statusId ? { id: hit.statusId, stacks: hit.statusStacks ?? 1, duration: hit.statusDuration ?? 2 } : undefined);
        if (feedback) { this.lastPlayerHitAt = timestamp; this.renderer.showPlayerDamage(feedback.position, feedback.damage, feedback.critical); this.audio.play(feedback.critical ? 'critical' : 'hit'); }
      }
      const terrainHit = this.store.tickTerrainHazard(deltaSeconds);
      if (terrainHit) { this.renderer.showPlayerDamage(this.store.getState().player.position, terrainHit.damage, false, terrainHit.tile.toUpperCase()); this.audio.play('hit'); }
      const beforeStatusState = actionStep.statusTickDue ? this.store.getState() : null;
      const beforeStatusTick = beforeStatusState ? beforeStatusState.enemies.map((enemy) => ({ id: enemy.id, hp: enemy.hp, status: enemy.statuses[0]?.id ?? 'DOT' })) : [];
      if (actionStep.statusTickDue && this.store.getState().combat?.result !== 'defeat') {
        this.store.tickActionStatuses();
        const afterStatusTick = this.store.getState();
        const playerDotDamage = Math.max(0, (beforeStatusState?.player.hp ?? afterStatusTick.player.hp) - afterStatusTick.player.hp);
        if (playerDotDamage > 0) {
          const playerStatus = beforeStatusState?.player.statuses[0]?.id ?? 'DOT';
          this.lastPlayerHitAt = timestamp;
          this.renderer.showPlayerDamage(afterStatusTick.player.position, playerDotDamage, false, String(playerStatus).toUpperCase());
          this.audio.play('hit');
        }
        for (const previous of beforeStatusTick) {
          const updated = afterStatusTick.enemies.find((enemy) => enemy.id === previous.id);
          if (!updated) continue;
          const damage = Math.max(0, previous.hp - updated.hp);
          if (damage > 0) {
            this.renderer.showDamageNumber(previous.id, updated.position, damage, false, String(previous.status).toUpperCase());
            if (previous.status === 'poison') this.renderer.showSkillEffect(updated.position, 'poison', 0, 0.55);
            if (previous.status === 'burn') this.renderer.showSkillEffect(updated.position, 'burn', 0, 0.5);
          }
        }
      }
      const currentEnemyState = this.store.getState();
      const telegraphing = new Set(currentEnemyState.enemies.filter((enemy) => enemy.actionPhase === 'telegraph').map((enemy) => enemy.id));
      for (const id of telegraphing) if (!this.telegraphingEnemyIds.has(id)) this.audio.play('telegraph');
      this.telegraphingEnemyIds = telegraphing;
      state = currentEnemyState;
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
    const pointerWorld = { x: this.pointerPosition.x + this.currentCamera.x, y: this.pointerPosition.y + this.currentCamera.y };
    const movement = this.input.getMovement();
    const swingActive = Boolean(this.lastSwing && timestamp - this.lastSwing.at < 260);
    const animation: CharacterAnimation = latestState.combat?.result === 'defeat' ? 'death'
      : timestamp - this.lastPlayerHitAt < 150 ? 'hurt'
      : this.lastDodging ? 'dodge'
      : swingActive ? (this.lastSwing?.type === 'basic' ? 'attack' : 'skill')
      : Math.hypot(movement.x, movement.y) > .01 ? 'walk' : 'idle';
    this.renderer.render(latestState, camera, {
      aimDirection: this.currentAimDirection,
      targetId: this.selectedTargetId,
      dodging: this.lastDodging,
      guarding: Boolean(latestState.player.guarding),
      activeCombat: Boolean(latestState.combat && !latestState.combat.result),
      swing: this.lastSwing && timestamp - this.lastSwing.at < 260 ? this.lastSwing.type : null,
      swingDirection: this.lastSwing?.direction,
      swingProgress: this.lastSwing ? Math.max(0, 1 - (timestamp - this.lastSwing.at) / 260) : 0,
      swingTargetPosition: this.lastSwing?.targetPosition ?? null,
      characterId: latestState.player.characterId ?? DEFAULT_CHARACTER_ID,
      animation,
      animationTime: timestamp / 1000,
      targetPreview: this.getSkillTargetPreview(latestState, pointerWorld),
    });
    this.animationFrame = requestAnimationFrame(this.frame);
  };

  private onCanvasPointerMove = (event: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerPosition = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  private onCanvasPointerDown = (event: PointerEvent): void => {
    this.unlockAudio();
    if (!this.playing || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen) return;
    this.canvas.focus({ preventScroll: true });
    this.onCanvasPointerMove(event);
    if (event.button === 0 && this.pendingTargetingSkill) {
      this.pendingSkills.push(this.pendingTargetingSkill);
      this.pendingTargetingSkill = null;
      for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
      this.attackHeld = false;
      event.preventDefault();
      return;
    }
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
    this.pendingTargetingSkill = null;
    for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
  };

  private onCanvasContextMenu = (event: MouseEvent): void => { event.preventDefault(); };

  private onActionHotkeys = (event: KeyboardEvent): void => {
    if (!this.playing || this.settingsOpen || this.mapOpen || this.inventoryOpen || this.rewardOpen || this.choiceOpen || this.storyOpen || event.repeat) return;
    const state = this.store.getState();
    const key = event.key.toLowerCase();
    if (['1', '2', '3', '4'].includes(key)) {
      const result = this.store.switchActiveCharacter(Number(key) - 1);
      if (result.ok) { this.resetSwapInputState(); this.showToast(result.message); }
      else if (this.store.getMeta().activePartyIds.length > 1) this.showToast(result.message);
      event.preventDefault();
      return;
    }
    if (key === 'q' || key === 'e' || key === 'r' || key === 't') {
      if (state.combat && !state.combat.result) {
        if (key === 't' && state.player.characterId !== 'hollow-heir') return;
        this.queueSkill(key as ActionSkillId);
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

  private queueSkill(skill: ActionSkillId): void {
    const state = this.store.getState();
    if (!this.playing || state.paused || !state.combat || state.combat.result) return;
    if (this.castBehavior === 'confirm') {
      this.pendingTargetingSkill = skill;
      this.pendingSkills = [];
      for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.toggle('targeting-pending', candidate === skill);
      this.attackHeld = false;
      this.showToast(`${skill.toUpperCase()} ready · move cursor and click to confirm`);
      return;
    }
    this.pendingSkills.push(skill);
  }

  private setTargetPlacement(mode: TargetPlacementSetting): void {
    this.targetPlacement = mode;
    try { localStorage.setItem(TARGETING_STORAGE_KEY, mode); } catch { /* Session preference still applies. */ }
    this.showToast(`Skill targeting: ${mode === 'smart' ? 'per-skill defaults' : mode}.`);
  }

  private setCastBehavior(mode: CastBehavior): void {
    this.castBehavior = mode;
    this.pendingTargetingSkill = null;
    for (const candidate of ['q', 'e', 'r', 't']) getElement<HTMLElement>(`skill-${candidate}`).classList.remove('targeting-pending');
    try { localStorage.setItem(CAST_BEHAVIOR_STORAGE_KEY, mode); } catch { /* Session preference still applies. */ }
    this.showToast(mode === 'confirm' ? 'Confirm Cast enabled.' : 'Quick Cast enabled.');
  }

  private setTargetPreviewEnabled(enabled: boolean): void {
    this.targetPreviewEnabled = enabled;
    try { localStorage.setItem(TARGET_PREVIEW_STORAGE_KEY, String(enabled)); } catch { /* Session preference still applies. */ }
  }

  private getSkillTargetPreview(state: Readonly<GameState>, cursorWorld: { x: number; y: number }): TargetPreviewState | null {
    if (!this.pendingTargetingSkill || !this.targetPreviewEnabled || !state.combat || state.combat.result) return null;
    const characterId = state.player.characterId ?? DEFAULT_CHARACTER_ID;
    const spec = getSkillTargetingSpec(characterId, this.pendingTargetingSkill, this.targetPlacement);
    const target = state.enemies.find((enemy) => enemy.id === this.selectedTargetId && enemy.hp > 0)
      ?? state.enemies.find((enemy) => enemy.id === state.combat?.enemyId && enemy.hp > 0)
      ?? state.enemies.filter((enemy) => enemy.hp > 0).sort((a, b) => Math.hypot(a.position.x - state.player.position.x, a.position.y - state.player.position.y) - Math.hypot(b.position.x - state.player.position.x, b.position.y - state.player.position.y))[0];
    const cursor = this.combatMode === 'beginner' && this.targetPlacement !== 'cursor' ? (target?.position ?? cursorWorld) : cursorWorld;
    const direction = this.currentAimDirection;
    const position = resolveSkillTargetPosition(state.player.position, cursor, direction, target?.position, spec);
    const validationPoint = spec.kind === 'entity' && target ? target.position : cursor;
    const distance = Math.hypot(validationPoint.x - state.player.position.x, validationPoint.y - state.player.position.y);
    return { mode: spec.kind, origin: state.player.position, position: spec.kind === 'directional' ? state.player.position : position, direction, range: spec.range, radius: spec.radius, valid: spec.kind === 'self' || distance <= spec.range };
  }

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
      getElement<HTMLElement>('boss-health-tier').textContent = target.tier === 'boss' ? 'BOSS PRESENCE' : 'ELITE PRESENCE';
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
      const currentCharacterId = state.player.characterId ?? DEFAULT_CHARACTER_ID;
      const needsSkillRefresh = this.lastActionHudCharacterId !== currentCharacterId;
      if (needsSkillRefresh) {
        this.lastActionHudCharacterId = currentCharacterId;
        for (const key of ['q', 'e', 'r'] as const) {
          const skill = character.skills[key];
          const slot = getElement<HTMLElement>(`skill-${key}`);
          if (skill) {
            const iconKey = key === 'q' ? (state.player.characterId === 'thornweaver' ? 'skill-thorn' : state.player.characterId === 'hollow-heir' ? 'skill-arcane' : 'skill-dash')
              : key === 'e' ? (state.player.characterId === 'ashen-vanguard' ? 'skill-guard' : state.player.characterId === 'thornweaver' ? 'skill-thorn' : 'skill-arcane')
              : (state.player.characterId === 'thornweaver' ? 'skill-thorn' : state.player.characterId === 'hollow-heir' ? 'skill-arcane' : 'skill-basic');
            slot.querySelector<HTMLElement>('.skill-symbol')!.innerHTML = `<img src="/assets/ui/skills/${iconKey}.svg" alt="" />`;
            slot.title = `${skill.name} · ${skill.description} · ${skill.key}`;
            slot.setAttribute('aria-label', `${skill.name}. ${skill.description}`);
          }
        }
      }
      const special = character.skills.t;
      const specialSlot = getElement<HTMLElement>('skill-t');
      specialSlot.classList.toggle('hidden', !special);
      if (special) {
        if (needsSkillRefresh) {
          specialSlot.querySelector<HTMLElement>('.skill-symbol')!.innerHTML = '<img src="/assets/ui/skills/skill-arcane.svg" alt="" />';
          specialSlot.title = `${special.name} · ${special.description} · T`;
        }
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
