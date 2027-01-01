import type {
  BiomeCheckpoint, CharacterProgress, CombatState, Enemy, EquipmentSlot, EquipmentState, GameState, ItemInstance, Player,
  RoomNode, RunState, StatId, StatusId, CharacterId,
} from '../core/types';
import { CHARACTER_IDS, DEFAULT_CHARACTER_ID, STARTER_WEAPON_BY_CHARACTER, createCharacterPlayer, getCharacterDefinition, getCharacterStatsAtLevel, isCharacterId } from '../data/characters';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { BASE_ITEMS, getEquipmentSlotForItem } from '../data/items';
import { isValidItemInstance } from '../data/itemValidation';
import { getItemStatMods } from '../engine/items/itemStats';
import { BIOME_DEFINITIONS, FINAL_BIOME_INDEX, getBiomeDefinition, STARTING_BIOME_INDEX } from '../data/biomes';
import { getLevelFromTotalXp } from '../progression/levelProgression';
import { calculateDamage } from '../engine/combat/damageSystem';
import { applyStatus, tickStatuses } from '../engine/combat/statusSystem';
import { spreadPoisonOnDeath } from '../engine/combat/poisonSpread';
import { createDemoMap, getTile } from '../engine/map';
import { SeededRng, createRandomSeed } from '../core/rng';
import { getRiftEnemyArmorBonus, getRiftEnemyAttackMultiplier, getRiftEnemyHealthMultiplier, getRiftItemLevel, getRiftRewardMultiplier, getRiftXpMultiplier } from '../engine/riftScaling';
import { generateRoomGraph, getAvailableRooms, validateRoomGraph } from '../engine/rooms/roomGraph';
import { rollItem, rollRoomRewards } from '../engine/items/itemGenerator';
import { createDefaultMeta, getMetaInventoryCapacity, getMetaMagicFindBonus, getMetaStatBonuses, getMetaUpgrade, getMetaUpgradeCost, getMetaUpgradeLevel, normalizeMetaProgression, unlockNextBiome, isBiomeUnlocked, type MetaProgression, type MetaUpgradeId } from '../meta/metaProgression';
import { getStoryEvent, getStoryEventForBiomeBoss } from '../data/storyEvents';

export type StoreListener = (state: Readonly<GameState>) => void;
export type EventChoice = 'blood-price' | 'moss-blessing' | 'ancient-cache';

function buildEnemy(definitionId: string, id: string, x: number, y: number): Enemy {
  const definition = ENEMY_DEFINITIONS[definitionId];
  if (!definition) throw new Error(`Missing enemy definition: ${definitionId}`);
  return {
    id, definitionId, name: definition.name, tier: definition.tier, hp: definition.hp, maxHp: definition.hp,
    armor: definition.armor, attack: definition.attack, critChance: definition.critChance, critMultiplier: definition.critMultiplier,
    resistances: definition.resistances, statuses: [], position: { x, y }, radius: definition.tier === 'boss' ? 23 : definition.tier === 'elite' ? 17 : 12,
  };
}

function createRoomEnemies(room: RoomNode, width: number, height: number, tileSize: number, biomeIndex: number): Enemy[] {
  const content = getBiomeDefinition(biomeIndex).combatContent;
  if (!content) throw new Error(`Combat content for ${getBiomeDefinition(biomeIndex).name} has not shipped yet.`);
  const cx = width * tileSize * 0.5;
  const cy = height * tileSize * 0.5;
  if (room.type === 'combat') {
    const first = content.normalEnemyIds[room.id === 'path-a' ? 0 : 1];
    const second = content.normalEnemyIds[room.id === 'path-a' ? 2 : 0] ?? content.normalEnemyIds[1];
    return [buildEnemy(first, `${room.id}-enemy-a`, cx + 190, cy - 90), buildEnemy(second, `${room.id}-enemy-b`, cx - 210, cy + 110)];
  }
  if (room.type === 'elite') return [buildEnemy(content.eliteEnemyId, `${room.id}-elite`, cx + 210, cy - 40)];
  if (room.type === 'boss') return [buildEnemy(content.bossEnemyId, `${room.id}-boss`, cx + 215, cy - 35)];
  return [];
}

function scaleEnemiesForRift(enemies: readonly Enemy[], depth: number): Enemy[] {
  const tier = Math.max(1, Math.floor(depth));
  if (tier <= 1) return [...enemies];
  const healthMultiplier = getRiftEnemyHealthMultiplier(tier);
  const attackMultiplier = getRiftEnemyAttackMultiplier(tier);
  const armorBonus = getRiftEnemyArmorBonus(tier);
  return enemies.map((enemy) => {
    const maxHp = Math.round(enemy.maxHp * healthMultiplier);
    return { ...enemy, maxHp, hp: maxHp, attack: Math.round(enemy.attack * attackMultiplier), armor: enemy.armor + armorBonus };
  });
}

function allEquipmentItems(equipment: EquipmentState): ItemInstance[] {
  return Object.values(equipment).filter((item): item is ItemInstance => item !== null);
}

function calculateEquipmentStats(equipment: EquipmentState, characterId: CharacterId = DEFAULT_CHARACTER_ID, meta: Readonly<MetaProgression> = createDefaultMeta(), level = 1): Pick<Player, 'maxHp' | 'armor' | 'attack' | 'critChance' | 'critMultiplier'> {
  const totals: Partial<Record<StatId, number>> = {};
  const base = getCharacterStatsAtLevel(characterId, level);
  for (const item of allEquipmentItems(equipment)) {
    const mods = getItemStatMods(item);
    for (const stat of Object.keys(mods) as StatId[]) totals[stat] = (totals[stat] ?? 0) + (mods[stat] ?? 0);
  }
  const permanent = getMetaStatBonuses(meta);
  return {
    maxHp: Math.max(1, base.maxHp + permanent.maxHp + (totals.maxHp ?? 0)),
    armor: Math.max(0, base.armor + permanent.armor + (totals.armor ?? 0)),
    attack: Math.max(1, base.attack + permanent.attack + (totals.attack ?? 0)),
    critChance: Math.max(0, Math.min(0.75, base.critChance + (totals.critChance ?? 0))),
    critMultiplier: Math.max(1, base.critMultiplier + (totals.critMultiplier ?? 0)),
  };
}

function withEquipmentStats(player: Player, equipment: EquipmentState, preserveRatio = true, meta: Readonly<MetaProgression> = createDefaultMeta()): Player {
  const characterId = isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID;
  const nextStats = calculateEquipmentStats(equipment, characterId, meta, player.level);
  const oldRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
  const maxHp = nextStats.maxHp;
  return {
    ...player, ...nextStats,
    hp: preserveRatio ? Math.max(1, Math.min(maxHp, Math.round(oldRatio * maxHp))) : Math.min(maxHp, player.hp),
  };
}

function makeCheckpoint(seed: number, player: Player, equipment: EquipmentState, biomeIndex: number): BiomeCheckpoint {
  const biome = getBiomeDefinition(biomeIndex);
  return {
    biomeIndex: biome.index,
    playerSnapshot: { hp: player.hp, maxHp: player.maxHp, armor: player.armor, attack: player.attack, critChance: player.critChance, critMultiplier: player.critMultiplier, level: player.level, characterId: isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID },
    equipment: structuredClone(equipment),
    seed,
  };
}



export class GameStore {
  private state: GameState;
  private meta: MetaProgression = createDefaultMeta();
  private terrainHazardAccumulator = 0;
  private terrainHazardKind: 'scorched' | 'bog' | 'ember-crack' | 'rift' | 'corrupt' | null = null;
  private partySwapCooldownUntil = 0;
  private swapInvulnerableUntil = 0;
  private readonly listeners = new Set<StoreListener>();

  constructor(seed: number) { this.state = createInitialState(seed); }
  getState(): Readonly<GameState> { return this.state; }
  getMeta(): Readonly<MetaProgression> { return this.meta; }
  restoreMeta(value: unknown): void {
    this.meta = normalizeMetaProgression(value);
    const leaderId = this.meta.activePartyIds.includes(this.meta.activeLeaderId) ? this.meta.activeLeaderId : DEFAULT_CHARACTER_ID;
    const progress = this.meta.characters[leaderId];
    const base = createCharacterPlayer(leaderId, this.state.player.position, progress.level);
    const player = withEquipmentStats({ ...base, hp: Math.max(0, progress.currentHp), statuses: [...progress.statuses], resonance: progress.resonance, specialUsedThisRoom: progress.specialUsedThisRoom }, progress.equipment, false, this.meta);
    const checkpoint = makeCheckpoint(this.state.run.checkpoint.seed, player, progress.equipment, this.state.run.biomeIndex);
    const run = this.mirrorPersistentAssets(this.state.run, leaderId);
    this.commit({ ...this.state, player, run: { ...run, checkpoint } });
  }
  subscribe(listener: StoreListener): () => void { this.listeners.add(listener); listener(this.state); return () => this.listeners.delete(listener); }
  setPaused(paused: boolean): void {
    if (this.state.paused === paused) return;
    this.commit({ ...this.state, paused });
  }
  restore(state: GameState): void {
    const validation = validateRoomGraph(state.run.rooms);
    if (!validation.valid) throw new Error(`Saved room graph is invalid: ${validation.errors.join(' ')}`);
    const requestedId = isCharacterId(state.player.characterId) ? state.player.characterId : DEFAULT_CHARACTER_ID;
    const characterId = this.meta.activePartyIds.includes(this.meta.activeLeaderId) ? this.meta.activeLeaderId : (this.meta.unlockedCharacterIds.includes(requestedId) ? requestedId : DEFAULT_CHARACTER_ID);
    if (!this.meta.unlockedCharacterIds.includes(characterId)) throw new Error(`Character ${characterId} is not unlocked in this profile.`);
    const progress = this.meta.characters[characterId];
    const character = getCharacterDefinition(characterId);
    const base = createCharacterPlayer(characterId, state.player.position, progress.level);
    const normalizedPlayer: Player = {
      ...base,
      hp: Math.max(0, progress.currentHp),
      statuses: [...progress.statuses],
      resonance: progress.resonance,
      specialUsedThisRoom: progress.specialUsedThisRoom,
      name: character.name,
      guarding: false,
    };
    const player = withEquipmentStats(normalizedPlayer, progress.equipment, false, this.meta);
    const biome = getBiomeDefinition(state.run.biomeIndex);
    const normalizedMap = { ...state.map, biomeId: state.map.biomeId ?? biome.id };
    const mirroredRun = this.mirrorPersistentAssets(state.run, characterId);
    const oldSnapshot = state.run.checkpoint.playerSnapshot;
    const checkpointBase = createCharacterPlayer(characterId, { x: 0, y: 0 }, progress.level);
    const checkpointPlayer = withEquipmentStats(checkpointBase, progress.equipment, false, this.meta);
    const checkpointSnapshot = { hp: checkpointPlayer.maxHp, maxHp: checkpointPlayer.maxHp, armor: checkpointPlayer.armor, attack: checkpointPlayer.attack, critChance: checkpointPlayer.critChance, critMultiplier: checkpointPlayer.critMultiplier, level: progress.level, characterId };
    const checkpoint: BiomeCheckpoint = { ...state.run.checkpoint, equipment: progress.equipment, playerSnapshot: checkpointSnapshot, biomeIndex: oldSnapshot ? state.run.checkpoint.biomeIndex : state.run.biomeIndex };
    this.commit({ ...state, map: normalizedMap, player, run: { ...mirroredRun, checkpoint, inventoryCapacity: getMetaInventoryCapacity(this.meta) } });
  }
  newRun(seed = createRandomSeed(), characterId: CharacterId = this.meta.activeLeaderId, biomeIndex = STARTING_BIOME_INDEX): void {
    if (!isBiomeUnlocked(this.meta, biomeIndex)) throw new Error(`Biome ${biomeIndex} is still sealed. Defeat the previous biome boss first.`);
    if (this.meta.pendingStoryEventIds.length > 0) throw new Error('Complete the pending story conversation before starting another expedition.');
    const leader = this.meta.unlockedCharacterIds.includes(characterId) && this.meta.activePartyIds.includes(characterId) ? characterId : this.meta.activeLeaderId;
    this.restorePartyForExpedition();
    this.meta = { ...this.meta, activeLeaderId: leader, totalRuns: this.meta.totalRuns + 1 };
    const state = createInitialState(seed, leader, this.meta, biomeIndex);
    const run = this.mirrorPersistentAssets(state.run, leader);
    this.commit({ ...state, run, player: this.buildPlayerFromProgress(leader, state.player.position, this.meta.characters[leader].currentHp, false) });
  }

  newRiftRun(seed = createRandomSeed(), characterId: CharacterId = this.meta.activeLeaderId): void {
    if (!this.meta.endgameUnlocked || !isBiomeUnlocked(this.meta, FINAL_BIOME_INDEX)) throw new Error('The Endless Rift remains sealed. Defeat The Unwritten King first.');
    if (this.meta.pendingStoryEventIds.length > 0) throw new Error('Complete the pending story conversation before entering the Rift.');
    const leader = this.meta.unlockedCharacterIds.includes(characterId) && this.meta.activePartyIds.includes(characterId) ? characterId : this.meta.activeLeaderId;
    this.restorePartyForExpedition();
    this.meta = { ...this.meta, activeLeaderId: leader, totalRuns: this.meta.totalRuns + 1 };
    const state = createInitialState(seed, leader, this.meta, FINAL_BIOME_INDEX);
    const run: RunState = { ...this.mirrorPersistentAssets(state.run, leader), mode: 'rift', riftDepth: 1, biomeName: `${getBiomeDefinition(FINAL_BIOME_INDEX).name} · Rift Depth 1`, lastMessage: 'The Endless Rift is open. Your account inventory and equipment are ready.' };
    this.commit({ ...state, run, player: this.buildPlayerFromProgress(leader, state.player.position, this.meta.characters[leader].currentHp, false) });
  }

  private restorePartyForExpedition(): void {
    const characters = { ...this.meta.characters };
    for (const id of this.meta.activePartyIds) {
      const progress = characters[id];
      const stats = calculateEquipmentStats(progress.equipment, id, this.meta, progress.level);
      characters[id] = { ...progress, currentHp: stats.maxHp, statuses: [], resonance: 0, specialUsedThisRoom: false };
    }
    this.meta = { ...this.meta, characters };
  }

  private mirrorPersistentAssets(run: RunState, characterId: CharacterId): RunState {
    const progress = this.meta.characters[characterId];
    return { ...run, inventory: [...this.meta.sharedInventory], equipment: progress.equipment, gold: this.meta.gold, xp: progress.xp, inventoryCapacity: getMetaInventoryCapacity(this.meta), securedThisRun: 0 };
  }

  private buildPlayerFromProgress(characterId: CharacterId, position: Player['position'], hp?: number, resetStatuses = false): Player {
    const progress = this.meta.characters[characterId];
    const base = createCharacterPlayer(characterId, position, progress.level);
    const player: Player = {
      ...base,
      hp: hp === undefined ? progress.currentHp : hp,
      statuses: resetStatuses ? [] : [...progress.statuses],
      resonance: progress.resonance,
      specialUsedThisRoom: progress.specialUsedThisRoom,
      guarding: false,
    };
    return withEquipmentStats(player, progress.equipment, false, this.meta);
  }
  /** Updates a player snapshot through the normal persistence path (useful for safe recovery and tests). */
  setPlayer(player: Player): void { this.commit({ ...this.state, player }); }

  /** Updates frame-level simulation state without notifying UI subscribers every animation frame. */
  setActionFrame(player: Player, enemies: readonly Enemy[], notify = false): void {
    const next = { ...this.state, player, enemies: [...enemies] };
    if (notify) this.commit(next); else this.state = next;
  }

  /** Copies the live character snapshot into MetaProgression immediately before an autosave. */
  syncActiveCharacterProgress(): void {
    const id = isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID;
    const progress = this.captureProgress(this.state.player, this.state.run);
    this.meta = { ...this.meta, activeLeaderId: id, characters: { ...this.meta.characters, [id]: progress } };
  }

  switchActiveCharacter(slotIndex: number, nowMs = Date.now()): { ok: boolean; message: string } {
    if (this.state.paused || this.state.run.status !== 'active') return { ok: false, message: 'Character swapping is unavailable right now.' };
    if (this.meta.pendingStoryEventIds.length > 0) return { ok: false, message: 'Finish the story conversation before changing characters.' };
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= this.meta.activePartyIds.length) return { ok: false, message: 'That party slot is empty.' };
    if (nowMs < this.partySwapCooldownUntil) return { ok: false, message: `Swap is recharging for ${((this.partySwapCooldownUntil - nowMs) / 1000).toFixed(1)}s.` };
    const targetId = this.meta.activePartyIds[slotIndex];
    if (!targetId) return { ok: false, message: 'That party slot is empty.' };
    if (targetId === this.state.player.characterId) return { ok: false, message: 'That character is already active.' };
    if (this.meta.characters[targetId].currentHp <= 0) return { ok: false, message: `${getCharacterDefinition(targetId).name} is down.` };
    this.partySwapCooldownUntil = nowMs + 1200;
    this.swapToCharacter(targetId, nowMs, false);
    return { ok: true, message: `${getCharacterDefinition(targetId).name} enters the fight.` };
  }

  getPartySwapCooldown(nowMs = Date.now()): number { return Math.max(0, this.partySwapCooldownUntil - nowMs); }

  getPendingStoryEvent() {
    const id = this.meta.pendingStoryEventIds[0];
    return id ? getStoryEvent(id) ?? null : null;
  }

  completeStoryEvent(eventId: string): { ok: boolean; message: string; unlockedCharacterId?: CharacterId } {
    if (!this.meta.pendingStoryEventIds.includes(eventId) || this.meta.seenStoryEventIds.includes(eventId)) return { ok: false, message: 'This story event has already been completed.' };
    const event = getStoryEvent(eventId);
    if (!event) return { ok: false, message: 'The story event could not be found.' };
    const characterId = event.unlockCharacterId;
    const alreadyUnlocked = this.meta.unlockedCharacterIds.includes(characterId);
    const characters = { ...this.meta.characters };
    if (!alreadyUnlocked) {
      const starter: ItemInstance = { uid: `starter-${characterId}`, baseId: STARTER_WEAPON_BY_CHARACTER[characterId], rarity: 'common', itemLevel: 1, affixIds: [] };
      const equipment = { ...characters[characterId].equipment, weapon: starter };
      const stats = calculateEquipmentStats(equipment, characterId, this.meta, characters[characterId].level);
      characters[characterId] = { ...characters[characterId], equipment, currentHp: stats.maxHp, statuses: [], resonance: 0, specialUsedThisRoom: false };
    }
    const unlockedCharacterIds = alreadyUnlocked ? [...this.meta.unlockedCharacterIds] : [...this.meta.unlockedCharacterIds, characterId];
    const activePartyIds = alreadyUnlocked || this.meta.activePartyIds.length >= 4 ? [...this.meta.activePartyIds] : [...this.meta.activePartyIds, characterId];
    this.meta = {
      ...this.meta,
      characters,
      unlockedCharacterIds,
      activePartyIds,
      shards: this.meta.shards + (event.rewardShards ?? 0),
      gold: this.meta.gold + (event.rewardGold ?? 0),
      pendingStoryEventIds: this.meta.pendingStoryEventIds.filter((id) => id !== eventId),
      seenStoryEventIds: [...this.meta.seenStoryEventIds, eventId],
    };
    this.commit({ ...this.state, run: { ...this.state.run, lastMessage: alreadyUnlocked ? `${event.title} concluded.` : `${getCharacterDefinition(characterId).name} joined your party.` } });
    return { ok: true, message: alreadyUnlocked ? 'Story event completed.' : `${getCharacterDefinition(characterId).name} joined your party.`, ...(alreadyUnlocked ? {} : { unlockedCharacterId: characterId }) };
  }

  private captureProgress(player: Player, run: RunState): CharacterProgress {
    const id = isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID;
    return {
      ...this.meta.characters[id],
      level: player.level,
      xp: run.xp,
      equipment: run.equipment,
      currentHp: Math.max(0, Math.min(player.maxHp, player.hp)),
      statuses: [...player.statuses],
      resonance: Math.max(0, Math.min(100, player.resonance ?? 0)),
      specialUsedThisRoom: player.specialUsedThisRoom === true,
    };
  }

  private swapToCharacter(characterId: CharacterId, nowMs: number, grantInvulnerability: boolean): void {
    const current = this.state.player;
    const oldId = isCharacterId(current.characterId) ? current.characterId : DEFAULT_CHARACTER_ID;
    const characters = { ...this.meta.characters, [oldId]: this.captureProgress(current, this.state.run) };
    this.meta = { ...this.meta, characters, activeLeaderId: characterId };
    const progress = this.meta.characters[characterId];
    const player = this.buildPlayerFromProgress(characterId, current.position, progress.currentHp);
    this.state = { ...this.state, player, run: this.mirrorPersistentAssets(this.state.run, characterId), paused: false };
    if (grantInvulnerability) this.swapInvulnerableUntil = nowMs + 1000;
    this.commit({ ...this.state, run: { ...this.state.run, lastMessage: `${getCharacterDefinition(characterId).name} takes the field.` } });
  }

  private tryAutoPartySwap(downedPlayer: Player, nowMs = Date.now()): boolean {
    const oldId = isCharacterId(downedPlayer.characterId) ? downedPlayer.characterId : DEFAULT_CHARACTER_ID;
    const oldProgress = this.captureProgress(downedPlayer, this.state.run);
    this.meta = { ...this.meta, characters: { ...this.meta.characters, [oldId]: { ...oldProgress, currentHp: 0 } } };
    this.state = { ...this.state, player: { ...downedPlayer, hp: 0 } };
    const startIndex = this.meta.activePartyIds.indexOf(oldId);
    for (let offset = 1; offset < this.meta.activePartyIds.length; offset += 1) {
      const index = (startIndex + offset) % this.meta.activePartyIds.length;
      const candidate = this.meta.activePartyIds[index];
      if (candidate && this.meta.characters[candidate].currentHp > 0) {
        this.partySwapCooldownUntil = nowMs + 1200;
        this.swapToCharacter(candidate, nowMs, true);
        return true;
      }
    }
    return false;
  }

  private grantPartyXp(run: RunState, player: Player, xpGain: number): { run: RunState; player: Player; levelsGained: number } {
    const activeId = isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID;
    const characters = { ...this.meta.characters };
    let activePlayer = player;
    let activeLevelsGained = 0;
    for (const id of this.meta.activePartyIds) {
      const progress = characters[id];
      const gain = id === activeId ? Math.max(0, Math.floor(xpGain)) : Math.max(0, Math.floor(xpGain * 0.5));
      if (gain <= 0) continue;
      const nextXp = progress.xp + gain;
      const nextLevel = getLevelFromTotalXp(nextXp);
      const levelsGained = Math.max(0, nextLevel - progress.level);
      if (id === activeId) {
        const levelled = withEquipmentStats({ ...player, level: nextLevel }, progress.equipment, true, this.meta);
        activePlayer = { ...levelled, hp: Math.min(levelled.maxHp, levelled.hp + levelsGained * 10) };
        activeLevelsGained = levelsGained;
        characters[id] = { ...progress, level: nextLevel, xp: nextXp, currentHp: activePlayer.hp };
      } else {
        const nextStats = calculateEquipmentStats(progress.equipment, id, this.meta, nextLevel);
        const healed = levelsGained * 10;
        characters[id] = { ...progress, level: nextLevel, xp: nextXp, currentHp: Math.min(nextStats.maxHp, progress.currentHp + healed), statuses: [...progress.statuses] };
      }
    }
    this.meta = { ...this.meta, characters };
    const activeProgress = characters[activeId];
    return {
      run: { ...run, xp: activeProgress.xp, lastMessage: activeLevelsGained ? `${player.name} reached level ${activePlayer.level}.` : run.lastMessage },
      player: activePlayer,
      levelsGained: activeLevelsGained,
    };
  }

  applyRealtimeEnemyHit(enemyId: string, multiplier: number, damageMultiplier = 1, status?: { id: StatusId; stacks: number; duration: number }): { damage: number; critical: boolean; position: { x: number; y: number }; defeated: boolean } | null {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.paused || this.state.run.status !== 'active') return null;
    const rng = new SeededRng(this.state.rngState);
    const damage = calculateDamage(this.state.player, enemy, rng, multiplier * damageMultiplier);
    let damagedEnemy = damage.target;
    if (status) damagedEnemy = applyStatus(damagedEnemy, status.id, status.stacks, status.duration, this.state.player.id);
    let enemies = this.state.enemies.map((candidate) => candidate.id === enemyId ? damagedEnemy : candidate);
    let run = this.state.run;
    if (damagedEnemy.hp <= 0) {
      const poisonSpread = spreadPoisonOnDeath(damagedEnemy, enemies, this.state.map.tileSize);
      enemies = [...poisonSpread.enemies];
      const drops = rollRoomRewards(rng, this.currentRoom().type, damagedEnemy.tier, this.getCurrentItemLevel(damagedEnemy.tier), this.state.run.biomeIndex, getMetaMagicFindBonus(this.meta));
      const xpGain = this.getEnemyXpReward(damagedEnemy.tier);
      const reward = this.grantPartyXp(run, this.state.player, xpGain);
      run = { ...reward.run, pendingLoot: [...reward.run.pendingLoot, ...drops], kills: reward.run.kills + 1,
        lastMessage: `${damagedEnemy.name} defeated · +${xpGain} XP${reward.levelsGained ? ` · LEVEL ${reward.player.level}` : ''}. ${drops.length ? 'A reward has fallen.' : 'No equipment found.'}` };
      const livingAfterReward = enemies.filter((candidate) => candidate.hp > 0);
      const nextState = { ...this.state, player: reward.player, enemies, run, rngState: rng.getState() };
      const combat = livingAfterReward.length === 0 ? null : this.state.combat && !livingAfterReward.some((candidate) => candidate.id === this.state.combat?.enemyId) && livingAfterReward[0] ? { ...this.state.combat, enemyId: livingAfterReward[0].id } : this.state.combat;
      let finalState: GameState = { ...nextState, combat };
      if (livingAfterReward.length === 0) finalState = this.clearCurrentRoom(finalState);
      this.commit(finalState);
      return { damage: damage.damage, critical: damage.critical, position: enemy.position, defeated: damagedEnemy.hp <= 0 };
    }
    const living = enemies.filter((candidate) => candidate.hp > 0);
    let combat = this.state.combat;
    if (living.length === 0) combat = null;
    else if (combat && !living.some((candidate) => candidate.id === combat?.enemyId) && living[0]) combat = { ...combat, enemyId: living[0].id };
    let next: GameState = { ...this.state, enemies, combat, run, rngState: rng.getState() };
    if (living.length === 0) next = this.clearCurrentRoom(next);
    this.commit(next);
    return { damage: damage.damage, critical: damage.critical, position: enemy.position, defeated: damagedEnemy.hp <= 0 };
  }

  applyRealtimePlayerHit(enemyId: string, multiplier: number, status?: { id: StatusId; stacks: number; duration: number }): { damage: number; critical: boolean; position: { x: number; y: number } } | null {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.paused || this.state.player.hp <= 0) return null;
    if (Date.now() < this.swapInvulnerableUntil) return { damage: 0, critical: false, position: this.state.player.position };
    const rng = new SeededRng(this.state.rngState);
    const damageResult = calculateDamage(enemy, this.state.player, rng, multiplier);
    const characterId = isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID;
    const passiveDamage = characterId === 'ashen-vanguard' ? 0.88 : 1;
    const passiveAdjusted = Math.max(1, Math.ceil(damageResult.damage * passiveDamage));
    const guardedDamage = this.state.player.guarding ? Math.max(1, Math.ceil(passiveAdjusted * 0.45)) : passiveAdjusted;
    let player: Player = { ...damageResult.target, hp: Math.max(0, this.state.player.hp - guardedDamage), guarding: this.state.player.guarding };
    if (status) player = applyStatus(player, status.id, status.stacks, status.duration, enemy.id);
    this.state = { ...this.state, rngState: rng.getState() };
    if (player.hp <= 0 && this.tryAutoPartySwap(player)) {
      return { damage: guardedDamage, critical: damageResult.critical, position: this.state.player.position };
    }
    const currentCombat = this.state.combat ?? { enemyId, log: [], result: null as 'victory' | 'defeat' | null };
    const combat = player.hp <= 0 ? { ...currentCombat, result: 'defeat' as const, log: [...currentCombat.log, `${player.name} has fallen. No party members remain.`].slice(-8) } : currentCombat;
    this.commit({ ...this.state, player, combat, paused: player.hp <= 0, rngState: rng.getState() });
    return { damage: guardedDamage, critical: damageResult.critical, position: player.position };
  }

  tickTerrainHazard(deltaSeconds: number): { damage: number; tile: 'scorched' | 'bog' | 'ember-crack' | 'rift' | 'corrupt' } | null {
    const combat = this.state.combat;
    if (this.state.paused || !combat || combat.result || this.state.run.status !== 'active' || this.state.player.hp <= 0) {
      this.terrainHazardAccumulator = 0; this.terrainHazardKind = null; return null;
    }
    const tileX = Math.floor(this.state.player.position.x / this.state.map.tileSize);
    const tileY = Math.floor(this.state.player.position.y / this.state.map.tileSize);
    const tile = getTile(this.state.map, tileX, tileY);
    if (tile !== 'scorched' && tile !== 'bog' && tile !== 'ember-crack' && tile !== 'rift' && tile !== 'corrupt') { this.terrainHazardAccumulator = 0; this.terrainHazardKind = null; return null; }
    if (this.terrainHazardKind !== tile) { this.terrainHazardKind = tile; this.terrainHazardAccumulator = 0; }
    this.terrainHazardAccumulator += Math.max(0, Math.min(deltaSeconds, 0.05));
    const interval = tile === 'scorched' || tile === 'ember-crack' ? 1.15 : tile === 'rift' ? 1.25 : tile === 'corrupt' ? 1.45 : 1.55;
    if (this.terrainHazardAccumulator < interval) return null;
    this.terrainHazardAccumulator -= interval;
    const damage = tile === 'scorched' || tile === 'ember-crack' ? 4 : tile === 'rift' ? 4 : tile === 'corrupt' ? 3 : 2;
    if (Date.now() < this.swapInvulnerableUntil) return null;
    const player = { ...this.state.player, hp: Math.max(0, this.state.player.hp - damage) };
    if (player.hp <= 0 && this.tryAutoPartySwap(player)) return { damage, tile };
    const nextCombat: CombatState = player.hp <= 0
      ? { ...combat, result: 'defeat', log: [...combat.log, tile === 'scorched' || tile === 'ember-crack' ? 'The ground burns through your guard.' : tile === 'rift' ? 'The rift tears at your presence.' : tile === 'corrupt' ? 'The corruption seeps into your armour.' : 'The mire draws the last of your strength.'].slice(-8) }
      : combat;
    this.commit({ ...this.state, player, combat: nextCombat, paused: player.hp <= 0 });
    return { damage, tile };
  }

  tickActionStatuses(): void {
    if (this.state.player.statuses.length === 0 && this.state.enemies.every((enemy) => enemy.statuses.length === 0 || enemy.hp <= 0)) return;
    const playerTick = Date.now() < this.swapInvulnerableUntil
      ? { combatant: this.state.player, damageByStatus: {} as Record<StatusId, number> }
      : tickStatuses(this.state.player);
    let player = playerTick.combatant as Player;
    const enemiesAtTickStart = [...this.state.enemies];
    let enemies: Enemy[] = [...enemiesAtTickStart];
    let run = this.state.run;
    const poisonDeaths: Enemy[] = [];
    const rng = new SeededRng(this.state.rngState);
    for (let index = 0; index < enemiesAtTickStart.length; index += 1) {
      const original = enemiesAtTickStart[index];
      if (!original || original.hp <= 0) continue;
      const tick = tickStatuses(original);
      const updated = tick.combatant as Enemy;
      enemies[index] = updated;
      if (updated.hp <= 0 && original.hp > 0) {
        if ((tick.damageByStatus.poison ?? 0) > 0) poisonDeaths.push(updated);
        const drops = rollRoomRewards(rng, this.currentRoom().type, updated.tier, this.getCurrentItemLevel(updated.tier), this.state.run.biomeIndex, getMetaMagicFindBonus(this.meta));
        const xpGain = this.getEnemyXpReward(updated.tier);
        const reward = this.grantPartyXp(run, player, xpGain);
        player = reward.player;
        run = { ...reward.run, pendingLoot: [...reward.run.pendingLoot, ...drops], kills: reward.run.kills + 1,
          lastMessage: `${updated.name} succumbed to its wounds · +${xpGain} XP${reward.levelsGained ? ` · LEVEL ${reward.player.level}` : ''}.` };
      }
    }
    // Apply spreads after every enemy has taken its tick so fresh poison cannot tick immediately.
    for (const defeated of poisonDeaths) {
      const spread = spreadPoisonOnDeath(defeated, enemies, this.state.map.tileSize);
      enemies = [...spread.enemies];
    }
    const living = enemies.filter((enemy) => enemy.hp > 0);
    const currentCombat = this.state.combat;
    let combat = currentCombat;
    if (player.hp <= 0 && this.tryAutoPartySwap(player)) {
      player = this.state.player;
      combat = this.state.combat;
    }
    if (player.hp <= 0) {
      const lastEnemyId = currentCombat?.enemyId ?? enemiesAtTickStart[0]?.id;
      if (lastEnemyId) combat = { enemyId: lastEnemyId, log: [...(currentCombat?.log ?? []), `${player.name} has fallen.`].slice(-8), result: 'defeat' as const };
    } else if (living.length === 0) combat = null;
    else if (combat && !living.some((candidate) => candidate.id === combat?.enemyId) && living[0]) combat = { ...combat, enemyId: living[0].id };
    let next: GameState = { ...this.state, player, enemies, run, combat, paused: player.hp <= 0, rngState: rng.getState() };
    if (living.length === 0 && player.hp > 0) next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  completeRealtimeEncounter(): void {
    if (this.state.enemies.some((enemy) => enemy.hp > 0)) return;
    const next = this.clearCurrentRoom({ ...this.state, combat: null, paused: false });
    this.commit(next);
  }

  startCombat(enemyId: string): void {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.combat || this.state.run.status !== 'active') return;
    const combat: CombatState = { enemyId, log: [`${enemy.name} has entered striking distance.`], result: null };
    this.commit({ ...this.state, paused: false, combat });
  }


  closeVictory(): void {
    if (this.state.combat?.result !== 'victory') return;
    const enemiesRemain = this.state.enemies.some((enemy) => enemy.hp > 0);
    let next: GameState = { ...this.state, combat: null, paused: false };
    if (!enemiesRemain) next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  retryAfterDefeat(): void {
    if (this.state.combat?.result !== 'defeat') return;
    this.resetToCheckpoint();
  }

  resetToCheckpoint(): void {
    this.terrainHazardAccumulator = 0; this.terrainHazardKind = null;
    this.partySwapCooldownUntil = 0; this.swapInvulnerableUntil = 0;
    this.meta = { ...this.meta, totalDeaths: this.meta.totalDeaths + 1 };
    const seedRng = new SeededRng(this.state.rngState ^ 0x9e3779b9);
    const seed = (seedRng.next() * 0xffffffff) >>> 0;
    const checkpoint = { ...this.state.run.checkpoint, seed };
    const rooms = generateRoomGraph(seed);
    const map = createDemoMap(rooms[0]?.seed ?? seed, checkpoint.biomeIndex);
    for (const id of this.meta.activePartyIds) {
      const progress = this.meta.characters[id];
      const stats = calculateEquipmentStats(progress.equipment, id, this.meta, progress.level);
      this.meta = { ...this.meta, characters: { ...this.meta.characters, [id]: { ...progress, currentHp: stats.maxHp, statuses: [], resonance: 0, specialUsedThisRoom: false } } };
    }
    const leaderId = this.meta.activeLeaderId;
    const center = { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 };
    const leaderProgress = this.meta.characters[leaderId];
    const player = this.buildPlayerFromProgress(leaderId, center, undefined, true);
    const freshCheckpoint = makeCheckpoint(seed, player, leaderProgress.equipment, checkpoint.biomeIndex);
    const run: RunState = {
      ...this.mirrorPersistentAssets(this.state.run, leaderId), runId: `run-${seed.toString(16)}`,
      biomeIndex: checkpoint.biomeIndex,
      biomeName: this.state.run.mode === 'rift' ? `${getBiomeDefinition(checkpoint.biomeIndex).name} · Rift Depth ${this.state.run.riftDepth ?? 1}` : getBiomeDefinition(checkpoint.biomeIndex).name,
      status: 'active', rooms, currentRoomId: 'start', pendingLoot: [], kills: this.state.run.kills,
      checkpoint: freshCheckpoint,
      lastMessage: 'Your party has withdrawn to the checkpoint. All items, equipment, Gold and character progress remain safe.',
    };
    this.commit({ paused: false, seed, rngState: seedRng.getState(), map, player, enemies: [], combat: null, run });
  }

  resetPlayerPosition(): void {
    const player: Player = { ...this.state.player, position: { x: this.state.map.width * this.state.map.tileSize * 0.5, y: this.state.map.height * this.state.map.tileSize * 0.5 } };
    this.commit({ ...this.state, player });
  }

  enterRoom(roomId: string): void {
    this.terrainHazardAccumulator = 0; this.terrainHazardKind = null;
    if (this.state.combat || this.state.run.status !== 'active') return;
    const available = getAvailableRooms(this.state.run.rooms, this.state.run.currentRoomId);
    const target = available.find((room) => room.id === roomId);
    if (!target) return;
    const map = createDemoMap(target.seed, this.state.run.biomeIndex);
    const rooms = this.state.run.rooms.map((room) => room.id === target.id ? { ...room, visited: true } : room);
    const run: RunState = { ...this.state.run, rooms, currentRoomId: target.id, pendingLoot: [], lastMessage: `Entered ${target.type.toUpperCase()} room.` };
    const baseEnemies = createRoomEnemies(target, map.width, map.height, map.tileSize, this.state.run.biomeIndex);
    const enemies = this.state.run.mode === 'rift' ? scaleEnemiesForRift(baseEnemies, this.state.run.riftDepth ?? 1) : baseEnemies;
    const player = { ...this.state.player, position: { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 }, guarding: false, specialUsedThisRoom: false };
    let next: GameState = { ...this.state, map, player, enemies, combat: null, run, seed: target.seed, rngState: target.seed };

    if (target.type === 'treasure') {
      const rng = new SeededRng(target.seed);
      const loot = rollRoomRewards(rng, 'treasure', undefined, this.getCurrentItemLevel('normal'), this.state.run.biomeIndex, getMetaMagicFindBonus(this.meta));
      next = { ...next, run: { ...run, pendingLoot: loot, lastMessage: getBiomeDefinition(this.state.run.biomeIndex).treasureMessage }, rngState: rng.getState() };
    } else if (target.type === 'rest') {
      next = { ...next, run: { ...run, lastMessage: `A quiet refuge in ${getBiomeDefinition(this.state.run.biomeIndex).name}. Recover before the next passage.` } };
    } else if (target.type === 'event') {
      next = { ...next, run: { ...run, lastMessage: getBiomeDefinition(this.state.run.biomeIndex).eventCopy } };
    }
    if (enemies.length === 0 && target.type !== 'treasure' && target.type !== 'rest' && target.type !== 'event') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  claimLoot(uid: string): void {
    const item = this.state.run.pendingLoot.find((candidate) => candidate.uid === uid);
    if (!item) return;
    if (this.meta.sharedInventory.some((stored) => stored.uid === item.uid) || CHARACTER_IDS.some((id) => Object.values(this.meta.characters[id].equipment).some((equipped) => equipped?.uid === item.uid))) {
      this.commit({ ...this.state, run: { ...this.state.run, pendingLoot: this.state.run.pendingLoot.filter((candidate) => candidate.uid !== uid), lastMessage: 'This relic is already recorded in the account inventory.' } });
      return;
    }
    if (this.meta.sharedInventory.length >= getMetaInventoryCapacity(this.meta)) {
      this.commit({ ...this.state, run: { ...this.state.run, lastMessage: 'Shared inventory is full. Expand Wayfarer’s Harness or discard an item before claiming this reward.' } });
      return;
    }
    const sharedInventory = [...this.meta.sharedInventory, item];
    this.meta = { ...this.meta, sharedInventory };
    const pendingLoot = this.state.run.pendingLoot.filter((candidate) => candidate.uid !== uid);
    let next: GameState = { ...this.state, run: { ...this.state.run, inventory: sharedInventory, pendingLoot, lastMessage: `${BASE_ITEMS[item.baseId]?.name ?? 'Item'} added to your permanent inventory.` } };
    if (pendingLoot.length === 0 && ['treasure', 'event'].includes(this.currentRoomFrom(next).type)) next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  equipItem(uid: string, characterId: CharacterId = this.meta.activeLeaderId, preferredRing?: 'ring1' | 'ring2'): void {
    if (!this.meta.unlockedCharacterIds.includes(characterId)) return;
    const item = this.meta.sharedInventory.find((candidate) => candidate.uid === uid);
    if (!item) return;
    const definition = BASE_ITEMS[item.baseId];
    if (!definition) return;
    const progress = this.meta.characters[characterId];
    const slot = getEquipmentSlotForItem(definition.slot, preferredRing);
    const equipment = { ...progress.equipment, [slot]: item } as EquipmentState;
    const previous = progress.equipment[slot];
    const sharedInventory = this.meta.sharedInventory.filter((candidate) => candidate.uid !== uid);
    if (previous) sharedInventory.push(previous);
    this.meta = { ...this.meta, sharedInventory, characters: { ...this.meta.characters, [characterId]: { ...progress, equipment } } };
    if (characterId === this.meta.activeLeaderId) {
      const player = withEquipmentStats(this.state.player, equipment, true, this.meta);
      this.commit({ ...this.state, player, run: { ...this.state.run, inventory: sharedInventory, equipment, lastMessage: `${definition.name} equipped by ${getCharacterDefinition(characterId).name}.` } });
    } else {
      this.commit({ ...this.state, run: { ...this.state.run, inventory: sharedInventory, lastMessage: `${definition.name} equipped by ${getCharacterDefinition(characterId).name}.` } });
    }
  }

  unequipItem(slot: EquipmentSlot, characterId: CharacterId = this.meta.activeLeaderId): void {
    if (!this.meta.unlockedCharacterIds.includes(characterId) || this.meta.sharedInventory.length >= getMetaInventoryCapacity(this.meta)) return;
    const progress = this.meta.characters[characterId];
    const item = progress.equipment[slot];
    if (!item) return;
    const equipment = { ...progress.equipment, [slot]: null } as EquipmentState;
    const sharedInventory = [...this.meta.sharedInventory, item];
    this.meta = { ...this.meta, sharedInventory, characters: { ...this.meta.characters, [characterId]: { ...progress, equipment } } };
    if (characterId === this.meta.activeLeaderId) {
      const player = withEquipmentStats(this.state.player, equipment, true, this.meta);
      this.commit({ ...this.state, player, run: { ...this.state.run, inventory: sharedInventory, equipment, lastMessage: 'Equipment returned to the shared inventory.' } });
    } else this.commit({ ...this.state, run: { ...this.state.run, inventory: sharedInventory, lastMessage: 'Equipment returned to the shared inventory.' } });
  }

  discardInventoryItem(uid: string): void {
    const sharedInventory = this.meta.sharedInventory.filter((item) => item.uid !== uid);
    if (sharedInventory.length === this.meta.sharedInventory.length) return;
    this.meta = { ...this.meta, sharedInventory };
    this.commit({ ...this.state, run: { ...this.state.run, inventory: sharedInventory, lastMessage: 'Item permanently discarded.' } });
  }

  /** Legacy API: all inventory items are now protected account-wide, so no manual SECURE action is needed. */
  secureInventoryItem(_uid: string): { ok: boolean; message: string } {
    return { ok: false, message: 'All claimed items are already protected in your permanent inventory.' };
  }

  /** Legacy APIs remain as gentle migration redirects; prepared relics are no longer required. */
  prepareStashItem(_uid: string): { ok: boolean; message: string } { return { ok: false, message: 'Prepared relics are no longer used. Your entire inventory enters every expedition.' }; }
  returnPreparedItem(_uid: string): { ok: boolean; message: string } { return { ok: false, message: 'Your relics are already in the shared inventory.' }; }

  resolveEvent(choice: EventChoice): void {
    if (this.currentRoom().type !== 'event' || this.currentRoom().cleared) return;
    let player = this.state.player;
    let run = this.state.run;
    const rng = new SeededRng(this.state.rngState);
    if (choice === 'blood-price') {
      player = { ...player, hp: Math.max(1, player.hp - 15) };
      this.meta = { ...this.meta, gold: this.meta.gold + 30 };
      run = { ...run, gold: this.meta.gold, lastMessage: 'The briars take their price. You gain 30 permanent gold.' };
    } else if (choice === 'moss-blessing') {
      const offered = Math.min(10, this.meta.gold);
      player = { ...player, hp: Math.min(player.maxHp, player.hp + 22) };
      this.meta = { ...this.meta, gold: this.meta.gold - offered };
      run = { ...run, gold: this.meta.gold, lastMessage: offered > 0 ? `A green light mends your wounds. ${offered} gold was offered.` : 'A green light mends your wounds.' };
    } else {
      run = { ...run, pendingLoot: [...run.pendingLoot, rollItem(rng, this.getCurrentItemLevel('normal'), 'uncommon', 0, this.state.run.biomeIndex, getMetaMagicFindBonus(this.meta))], lastMessage: 'The old stones reveal a modest relic.' };
    }
    let next: GameState = { ...this.state, player, run, rngState: rng.getState() };
    if (choice !== 'ancient-cache') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  resolveRest(heal: boolean): void {
    if (this.currentRoom().type !== 'rest' || this.currentRoom().cleared) return;
    if (heal) {
      const characters = { ...this.meta.characters };
      for (const id of this.meta.activePartyIds) {
        const progress = characters[id];
        const stats = calculateEquipmentStats(progress.equipment, id, this.meta, progress.level);
        characters[id] = { ...progress, currentHp: progress.currentHp <= 0 ? Math.ceil(stats.maxHp * 0.5) : stats.maxHp, statuses: [], resonance: progress.resonance };
      }
      this.meta = { ...this.meta, characters };
    }
    const player = heal ? this.buildPlayerFromProgress(this.meta.activeLeaderId, this.state.player.position, undefined, true) : this.state.player;
    const next = this.clearCurrentRoom({ ...this.state, player, run: { ...this.mirrorPersistentAssets(this.state.run, this.meta.activeLeaderId), lastMessage: heal ? 'The party rests. Living members recover fully; fallen members return at half vitality.' : 'The party leaves the sanctuary.' } });
    this.commit(next);
  }

  purchaseRestRelic(): { ok: boolean; message: string } {
    if (this.currentRoom().type !== 'rest' || this.currentRoom().cleared) return { ok: false, message: 'The merchant is no longer here.' };
    if (this.meta.gold < 55) return { ok: false, message: 'You need 55 account Gold for the merchant relic.' };
    if (this.meta.sharedInventory.length >= getMetaInventoryCapacity(this.meta)) return { ok: false, message: 'Your shared inventory is full. Expand capacity or discard an item.' };
    const rng = new SeededRng(this.state.rngState);
    const level = Math.max(2, this.getCurrentItemLevel('normal'));
    const item = rollItem(rng, level, 'rare', 0.04, this.state.run.biomeIndex, getMetaMagicFindBonus(this.meta));
    const sharedInventory = [...this.meta.sharedInventory, item];
    this.meta = { ...this.meta, gold: this.meta.gold - 55, sharedInventory };
    const run = { ...this.mirrorPersistentAssets(this.state.run, this.meta.activeLeaderId), lastMessage: 'A rare relic was purchased for 55 permanent Gold.' };
    const next = this.clearCurrentRoom({ ...this.state, run, rngState: rng.getState() });
    this.commit(next);
    return { ok: true, message: 'Rare relic purchased for 55 Gold and added to the shared inventory.' };
  }

  abandonPendingLoot(): void {
    if (this.state.run.pendingLoot.length === 0) return;
    const room = this.currentRoom();
    let next: GameState = { ...this.state, run: { ...this.state.run, pendingLoot: [], lastMessage: 'Unclaimed relics were left behind.' } };
    if (room.type === 'treasure' || room.type === 'event') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  purchaseMetaUpgrade(id: MetaUpgradeId): { ok: boolean; message: string } {
    const definition = getMetaUpgrade(id);
    const level = getMetaUpgradeLevel(this.meta, id);
    const cost = getMetaUpgradeCost(id, level);
    if (cost === null) return { ok: false, message: `${definition.name} is already at maximum rank.` };
    if (this.meta.shards < cost) return { ok: false, message: `Not enough Veil Shards. ${cost} required.` };
    const nextLevel = level + 1;
    const inventoryCapacity = id === 'pack' ? Math.min(120, 60 + nextLevel * 15) : this.meta.inventoryCapacity;
    this.meta = { ...this.meta, shards: this.meta.shards - cost, upgrades: { ...this.meta.upgrades, [id]: nextLevel }, inventoryCapacity };
    const leaderId = this.meta.activeLeaderId;
    const player = withEquipmentStats(this.state.player, this.meta.characters[leaderId].equipment, true, this.meta);
    const run = this.mirrorPersistentAssets(this.state.run, leaderId);
    this.commit({ ...this.state, player, run: { ...run, lastMessage: `${definition.name} improved to rank ${nextLevel}.` } });
    return { ok: true, message: `${definition.name} improved to rank ${nextLevel}.` };
  }

  private getEnemyXpReward(tier: Enemy['tier']): number {
    const base = getBiomeDefinition(this.state.run.biomeIndex).xpRewards[tier];
    const depth = this.state.run.mode === 'rift' ? this.state.run.riftDepth ?? 1 : 1;
    return Math.round(base * getRiftXpMultiplier(depth));
  }

  private getCurrentItemLevel(tier: Enemy['tier']): number {
    const biome = getBiomeDefinition(this.state.run.biomeIndex);
    const base = tier === 'boss' ? biome.bossItemLevel : tier === 'elite' ? biome.eliteItemLevel : biome.minimumItemLevel;
    if (this.state.run.mode !== 'rift') return base;
    const depth = this.state.run.riftDepth ?? 1;
    return getRiftItemLevel(base, depth);
  }

  private currentRoom(): RoomNode { return this.currentRoomFrom(this.state); }
  private currentRoomFrom(state: GameState): RoomNode {
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    if (!room) throw new Error(`Current room ${state.run.currentRoomId} is missing.`);
    return room;
  }

  private clearCurrentRoom(state: GameState): GameState {
    const room = this.currentRoomFrom(state);
    if (room.cleared) return state;
    const rooms = state.run.rooms.map((candidate) => candidate.id === room.id ? { ...candidate, cleared: true } : candidate);
    const biome = getBiomeDefinition(state.run.biomeIndex);
    const isBoss = room.type === 'boss';
    const riftDepth = state.run.riftDepth ?? 1;
    const rewardScale = state.run.mode === 'rift' ? getRiftRewardMultiplier(riftDepth) : 1;
    const gainedShards = Math.round(biome.rewards.shards[room.type] * rewardScale);
    const gainedGold = Math.round(biome.rewards.gold[room.type] * rewardScale);
    const previousUnlocks = this.meta.unlockedBiomeIndices ?? [1];
    this.meta = { ...this.meta, shards: this.meta.shards + gainedShards, gold: this.meta.gold + gainedGold, totalRoomsCleared: this.meta.totalRoomsCleared + 1, totalBossesDefeated: this.meta.totalBossesDefeated + (isBoss ? 1 : 0) };
    if (isBoss && state.run.mode !== 'rift') {
      this.meta = unlockNextBiome(this.meta, biome.index);
      const storyEvent = getStoryEventForBiomeBoss(biome.index);
      if (storyEvent && !this.meta.seenStoryEventIds.includes(storyEvent.id) && !this.meta.pendingStoryEventIds.includes(storyEvent.id)) {
        this.meta = { ...this.meta, pendingStoryEventIds: [...this.meta.pendingStoryEventIds, storyEvent.id] };
      }
    }
    const nextBiome = isBoss && biome.index < FINAL_BIOME_INDEX ? BIOME_DEFINITIONS.find((candidate) => candidate.index === biome.index + 1) ?? null : null;
    const unlockedNext = Boolean(nextBiome && !previousUnlocks.includes(nextBiome.index) && (this.meta.unlockedBiomeIndices ?? []).includes(nextBiome.index));
    const bossName = ENEMY_DEFINITIONS[biome.combatContent.bossEnemyId]?.name ?? 'The Warden';
    const finalBossUnlock = isBoss && biome.index === FINAL_BIOME_INDEX && state.run.mode !== 'rift';
    const completionMessage = isBoss
      ? `${bossName} has fallen. ${biome.name} is free.${unlockedNext ? ` ${nextBiome?.name} is now unlocked.` : ''}${finalBossUnlock ? ' The Endless Rift is now open from the title screen.' : ''}`
      : `${room.type.toUpperCase()} room cleared. The way forward is open.`;
    const run: RunState = {
      ...state.run, rooms, status: isBoss ? 'victory' : state.run.status,
      gold: this.meta.gold,
      lastMessage: `${completionMessage} +${gainedShards} Veil Shards · +${gainedGold} permanent Gold.`,
    };

    if (isBoss && state.run.mode === 'rift') {
      const nextDepth = riftDepth + 1;
      this.meta = { ...this.meta, bestRiftDepth: Math.max(this.meta.bestRiftDepth ?? 0, nextDepth) };
      const seedRng = new SeededRng(state.rngState ^ (0x6d2b79f5 + nextDepth * 0x1f123bb5));
      const nextSeed = (seedRng.next() * 0xffffffff) >>> 0;
      const nextRooms = generateRoomGraph(nextSeed);
      const nextMap = createDemoMap(nextRooms[0]?.seed ?? nextSeed, FINAL_BIOME_INDEX);
      const center = { x: nextMap.width * nextMap.tileSize * 0.5, y: nextMap.height * nextMap.tileSize * 0.5 };
      const checkpointPlayer = this.buildPlayerFromProgress(this.meta.activeLeaderId, center, Math.min(state.player.maxHp, state.player.hp + Math.ceil(state.player.maxHp * 0.3)), true);
      const checkpoint = makeCheckpoint(nextSeed, checkpointPlayer, this.meta.characters[this.meta.activeLeaderId].equipment, FINAL_BIOME_INDEX);
      const nextRun: RunState = this.mirrorPersistentAssets({
        ...run, status: 'active', mode: 'rift', riftDepth: nextDepth, biomeName: `${biome.name} · Rift Depth ${nextDepth}`,
        rooms: nextRooms, currentRoomId: 'start', checkpoint,
        lastMessage: `Rift Depth ${riftDepth} sealed. +${gainedShards} Veil Shards and +${gainedGold} permanent Gold. Depth ${nextDepth} is opening.`,
      }, this.meta.activeLeaderId);
      const nextPlayer = this.buildPlayerFromProgress(this.meta.activeLeaderId, center, Math.min(state.player.maxHp, state.player.hp + Math.ceil(state.player.maxHp * 0.3)), true);
      return { ...state, seed: nextSeed, rngState: seedRng.getState(), map: nextMap, player: nextPlayer, enemies: [], combat: null, paused: false, run: nextRun };
    }

    return { ...state, run: this.mirrorPersistentAssets(run, this.meta.activeLeaderId) };
  }

  private commit(next: GameState): void {
    const characterId = isCharacterId(next.player.characterId) ? next.player.characterId : DEFAULT_CHARACTER_ID;
    const current = this.meta.characters[characterId];
    const progress: CharacterProgress = {
      ...current,
      level: next.player.level,
      xp: Math.max(0, next.run.xp),
      equipment: next.run.equipment,
      currentHp: Math.max(0, Math.min(next.player.maxHp, next.player.hp)),
      statuses: [...next.player.statuses],
      resonance: Math.max(0, Math.min(100, next.player.resonance ?? 0)),
      specialUsedThisRoom: next.player.specialUsedThisRoom === true,
    };
    this.meta = { ...this.meta, activeLeaderId: characterId, characters: { ...this.meta.characters, [characterId]: progress } };
    this.state = {
      ...next,
      run: {
        ...next.run,
        inventoryCapacity: getMetaInventoryCapacity(this.meta),
        inventory: [...this.meta.sharedInventory],
        equipment: this.meta.characters[characterId].equipment,
        gold: this.meta.gold,
        xp: this.meta.characters[characterId].xp,
      },
    };
    for (const listener of this.listeners) listener(this.state);
  }

}

export function createInitialState(seed: number, characterId: CharacterId = DEFAULT_CHARACTER_ID, meta: Readonly<MetaProgression> = createDefaultMeta(), biomeIndex = STARTING_BIOME_INDEX): GameState {
  const rooms = generateRoomGraph(seed);
  const validation = validateRoomGraph(rooms);
  if (!validation.valid) throw new Error(`Generated map failed validation: ${validation.errors.join(' ')}`);
  const start = rooms.find((room) => room.id === 'start');
  if (!start) throw new Error('Room graph has no start node.');
  if (!isBiomeUnlocked(meta, biomeIndex)) throw new Error(`Biome ${biomeIndex} is locked.`);
  const leaderId = meta.unlockedCharacterIds.includes(characterId) && meta.activePartyIds.includes(characterId) ? characterId : meta.activeLeaderId;
  const biome = getBiomeDefinition(biomeIndex);
  if (!biome.combatContent) throw new Error(`Biome ${biome.name} has no combat content.`);
  const map = createDemoMap(start.seed, biomeIndex);
  const position = { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 };
  const progress = meta.characters[leaderId];
  const playerBase = createCharacterPlayer(leaderId, position, progress.level);
  const player = withEquipmentStats({ ...playerBase, hp: Math.max(0, progress.currentHp), statuses: [...progress.statuses], resonance: progress.resonance, specialUsedThisRoom: progress.specialUsedThisRoom }, progress.equipment, false, meta);
  const checkpoint = makeCheckpoint(seed, player, progress.equipment, biome.index);
  const run: RunState = {
    runId: `run-${seed.toString(16)}`, mode: 'campaign', biomeIndex: biome.index, biomeName: biome.name, status: 'active', rooms, currentRoomId: 'start',
    inventory: [...meta.sharedInventory], equipment: progress.equipment, pendingLoot: [], gold: meta.gold, xp: progress.xp, kills: 0,
    checkpoint, inventoryCapacity: getMetaInventoryCapacity(meta), securedThisRun: 0,
    lastMessage: `The paths of ${biome.name} stir. Your shared inventory and character equipment are ready.`,
  };
  return { paused: false, seed, rngState: seed >>> 0, map, player, enemies: [], combat: null, run };
}

export function isValidRunState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<GameState>;
  const isFiniteNumber = (candidate: unknown): candidate is number => typeof candidate === 'number' && Number.isFinite(candidate);
  if (!isFiniteNumber(state.seed) || !isFiniteNumber(state.rngState) || !state.player || !state.map || !state.run || !Array.isArray(state.enemies)) return false;
  const player = state.player;
  if (![player.hp, player.maxHp, player.armor, player.attack, player.critChance, player.critMultiplier, player.level, player.position?.x, player.position?.y].every(isFiniteNumber)) return false;
  if (player.maxHp <= 0 || player.hp < 0 || player.hp > player.maxHp || player.critChance < 0 || player.critChance > 1 || !Number.isInteger(player.level) || player.level < 1 || player.level > 20) return false;
  if ((player.characterId !== undefined && !isCharacterId(player.characterId)) || (player.resonance !== undefined && (!isFiniteNumber(player.resonance) || player.resonance < 0 || player.resonance > 100)) || (player.specialUsedThisRoom !== undefined && typeof player.specialUsedThisRoom !== 'boolean')) return false;
  if (!isFiniteNumber(state.map.width) || !isFiniteNumber(state.map.height) || !isFiniteNumber(state.map.tileSize) || !Array.isArray(state.map.tiles)) return false;
  if (state.map.width <= 0 || state.map.height <= 0 || state.map.tileSize <= 0 || state.map.tiles.length !== state.map.width * state.map.height) return false;
  if (!state.map.tiles.every((tile) => ['wall', 'floor', 'moss', 'water', 'stone', 'iron', 'shale', 'scorched', 'shallow-water', 'deep-water', 'bog', 'reeds', 'basalt', 'ash', 'ember-crack', 'lava', 'obsidian', 'crystal', 'void', 'starstone', 'rift', 'veilstone', 'corrupt', 'null', 'prism'].includes(tile))) return false;
  if (state.map.biomeId !== undefined && typeof state.map.biomeId !== 'string') return false;
  const run = state.run;
  if (typeof run.runId !== 'string' || !isFiniteNumber(run.biomeIndex) || run.biomeIndex < 1 || typeof run.biomeName !== 'string' || !['active', 'victory'].includes(run.status) || !Array.isArray(run.rooms)) return false;
  if (run.mode !== undefined && !['campaign', 'rift'].includes(run.mode)) return false;
  if (run.mode === 'rift' && (run.biomeIndex !== FINAL_BIOME_INDEX || !isFiniteNumber(run.riftDepth) || !Number.isInteger(run.riftDepth) || run.riftDepth < 1)) return false;
  if (run.riftDepth !== undefined && (!isFiniteNumber(run.riftDepth) || !Number.isInteger(run.riftDepth) || run.riftDepth < 1)) return false;
  try {
    const runBiome = getBiomeDefinition(run.biomeIndex);
    if (!runBiome.combatContent || (state.map.biomeId !== undefined && state.map.biomeId !== runBiome.id)) return false;
  } catch { return false; }
  try { if (!validateRoomGraph(run.rooms).valid || !run.rooms.some((room) => room.id === run.currentRoomId)) return false; } catch { return false; }
  if (!run.rooms.every((room) => room && typeof room.id === 'string' && ['start', 'combat', 'elite', 'treasure', 'event', 'rest', 'boss'].includes(room.type) &&
    isFiniteNumber(room.x) && isFiniteNumber(room.y) && isFiniteNumber(room.seed) && Array.isArray(room.nextRoomIds) &&
    room.nextRoomIds.every((id: unknown) => typeof id === 'string') && typeof room.visited === 'boolean' && typeof room.cleared === 'boolean')) return false;
  if (!isFiniteNumber(run.gold) || !isFiniteNumber(run.xp) || !isFiniteNumber(run.kills) || typeof run.lastMessage !== 'string') return false;
  if (!Array.isArray(run.inventory) || !Array.isArray(run.pendingLoot) || !run.inventory.every(isValidItemInstance) || !run.pendingLoot.every(isValidItemInstance)) return false;
  if (!isFiniteNumber(run.inventoryCapacity) || run.inventoryCapacity < 1 || run.inventory.length > run.inventoryCapacity || (run.securedThisRun !== undefined && (!isFiniteNumber(run.securedThisRun) || !Number.isInteger(run.securedThisRun) || run.securedThisRun < 0 || run.securedThisRun > 4))) return false;
  const validEquipment = (equipment: unknown): equipment is EquipmentState => {
    if (!equipment || typeof equipment !== 'object' || !['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring1', 'ring2', 'amulet'].every((slot) => slot in equipment)) return false;
    for (const slot of Object.keys(equipment) as EquipmentSlot[]) {
      const item = (equipment as EquipmentState)[slot];
      if (item === null) continue;
      if (!isValidItemInstance(item)) return false;
      const itemSlot = BASE_ITEMS[item.baseId]?.slot;
      if (itemSlot !== (slot === 'ring1' || slot === 'ring2' ? 'ring' : slot)) return false;
    }
    return true;
  };
  if (!validEquipment(run.equipment)) return false;
  if (!run.checkpoint || !isFiniteNumber(run.checkpoint.seed) || !isFiniteNumber(run.checkpoint.biomeIndex) || !run.checkpoint.playerSnapshot || !validEquipment(run.checkpoint.equipment)) return false;
  try { if (!getBiomeDefinition(run.checkpoint.biomeIndex).combatContent) return false; } catch { return false; }
  const snapshot = run.checkpoint.playerSnapshot;
  if (![snapshot.hp, snapshot.maxHp, snapshot.armor, snapshot.attack, snapshot.critChance, snapshot.critMultiplier, snapshot.level].every(isFiniteNumber) || snapshot.maxHp <= 0 || snapshot.hp < 0 || snapshot.hp > snapshot.maxHp || !Number.isInteger(snapshot.level) || snapshot.level < 1 || snapshot.level > 20 || (snapshot.characterId !== undefined && !isCharacterId(snapshot.characterId))) return false;
  if (!run.rooms.some((room) => room.id === run.currentRoomId)) return false;
  for (const enemy of state.enemies) {
    if (!enemy || typeof enemy.id !== 'string' || !ENEMY_DEFINITIONS[enemy.definitionId] || !isFiniteNumber(enemy.hp) || !isFiniteNumber(enemy.maxHp) || enemy.maxHp <= 0 || enemy.hp < 0 || enemy.hp > enemy.maxHp || !isFiniteNumber(enemy.position?.x) || !isFiniteNumber(enemy.position?.y) || !Array.isArray(enemy.statuses)) return false;
  }
  if (state.combat && (!state.enemies.some((enemy) => enemy.id === state.combat?.enemyId) || !['victory', 'defeat', null].includes(state.combat.result))) return false;
  return true;
}
