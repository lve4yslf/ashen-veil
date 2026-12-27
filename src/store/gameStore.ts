import type {
  BiomeCheckpoint, CombatState, Enemy, EquipmentSlot, EquipmentState, GameState, ItemInstance, Player,
  RoomNode, RunState, StatId, StatusId, CharacterId,
} from '../core/types';
import { DEFAULT_CHARACTER_ID, createCharacterPlayer, getCharacterDefinition, getCharacterStatsAtLevel, isCharacterId } from '../data/characters';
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
import { createDefaultMeta, getMetaInventoryCapacity, getMetaSecureSlots, getMetaStatBonuses, getMetaUpgrade, getMetaUpgradeCost, getMetaUpgradeLevel, normalizeMetaProgression, PREPARED_CAPACITY, STASH_CAPACITY, unlockNextBiome, isBiomeUnlocked, type MetaProgression, type MetaUpgradeId } from '../meta/metaProgression';

export type StoreListener = (state: Readonly<GameState>) => void;
export type EventChoice = 'blood-price' | 'moss-blessing' | 'ancient-cache';

const EMPTY_EQUIPMENT: EquipmentState = {
  weapon: null, armor: null, helm: null, gloves: null, boots: null, ring1: null, ring2: null, amulet: null,
};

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


function grantXp(run: RunState, player: Player, xpGain: number, equipment: EquipmentState, meta: Readonly<MetaProgression>): { run: RunState; player: Player; levelsGained: number } {
  const xp = run.xp + Math.max(0, Math.floor(xpGain));
  const level = getLevelFromTotalXp(xp);
  const levelsGained = Math.max(0, level - player.level);
  if (levelsGained === 0) return { run: { ...run, xp }, player, levelsGained: 0 };
  const levelled = withEquipmentStats({ ...player, level }, equipment, true, meta);
  const playerAfterLevelUp = { ...levelled, hp: Math.min(levelled.maxHp, levelled.hp + 10 * levelsGained) };
  return {
    run: { ...run, xp, lastMessage: `${player.name} reached level ${level}.` },
    player: playerAfterLevelUp,
    levelsGained,
  };
}

export class GameStore {
  private state: GameState;
  private meta: MetaProgression = createDefaultMeta();
  private terrainHazardAccumulator = 0;
  private terrainHazardKind: 'scorched' | 'bog' | 'ember-crack' | 'rift' | 'corrupt' | null = null;
  private readonly listeners = new Set<StoreListener>();

  constructor(seed: number) { this.state = createInitialState(seed); }
  getState(): Readonly<GameState> { return this.state; }
  getMeta(): Readonly<MetaProgression> { return this.meta; }
  restoreMeta(value: unknown): void {
    this.meta = normalizeMetaProgression(value);
    const player = withEquipmentStats(this.state.player, this.state.run.equipment, true, this.meta);
    const checkpointCharacterId = isCharacterId(this.state.run.checkpoint.playerSnapshot.characterId) ? this.state.run.checkpoint.playerSnapshot.characterId : DEFAULT_CHARACTER_ID;
    const checkpointBase = createCharacterPlayer(checkpointCharacterId, { x: 0, y: 0 }, this.state.run.checkpoint.playerSnapshot.level);
    const checkpointPlayer = withEquipmentStats(checkpointBase, this.state.run.checkpoint.equipment, false, this.meta);
    const snapshot = { hp: checkpointPlayer.hp, maxHp: checkpointPlayer.maxHp, armor: checkpointPlayer.armor, attack: checkpointPlayer.attack, critChance: checkpointPlayer.critChance, critMultiplier: checkpointPlayer.critMultiplier, level: checkpointBase.level, characterId: checkpointCharacterId };
    this.commit({ ...this.state, player, run: { ...this.state.run, checkpoint: { ...this.state.run.checkpoint, playerSnapshot: snapshot }, inventoryCapacity: getMetaInventoryCapacity(this.meta) } });
  }
  subscribe(listener: StoreListener): () => void { this.listeners.add(listener); listener(this.state); return () => this.listeners.delete(listener); }
  restore(state: GameState): void {
    const validation = validateRoomGraph(state.run.rooms);
    if (!validation.valid) throw new Error(`Saved room graph is invalid: ${validation.errors.join(' ')}`);
    const characterId = isCharacterId(state.player.characterId) ? state.player.characterId : DEFAULT_CHARACTER_ID;
    const character = getCharacterDefinition(characterId);
    const normalizedPlayer: Player = {
      ...state.player,
      id: characterId,
      characterId,
      name: character.name,
      speed: character.baseStats.speed,
      resonance: Number.isFinite(state.player.resonance) ? Math.max(0, Math.min(100, state.player.resonance ?? 0)) : 0,
      specialUsedThisRoom: state.player.specialUsedThisRoom === true,
    };
    const playerWithEquipment = withEquipmentStats(normalizedPlayer, state.run.equipment, true, this.meta);
    const player = state.player.hp <= 0 ? { ...playerWithEquipment, hp: 0 } : playerWithEquipment;
    const oldSnapshot = state.run.checkpoint.playerSnapshot;
    const checkpointCharacterId = isCharacterId(oldSnapshot.characterId) ? oldSnapshot.characterId : characterId;
    const checkpointBase = {
      ...createCharacterPlayer(checkpointCharacterId, { x: 0, y: 0 }, oldSnapshot.level),
      hp: oldSnapshot.hp,
      maxHp: oldSnapshot.maxHp,
    };
    const checkpointPlayer = withEquipmentStats(checkpointBase, state.run.checkpoint.equipment, true, this.meta);
    const snapshot = {
      hp: checkpointPlayer.hp,
      maxHp: checkpointPlayer.maxHp,
      armor: checkpointPlayer.armor,
      attack: checkpointPlayer.attack,
      critChance: checkpointPlayer.critChance,
      critMultiplier: checkpointPlayer.critMultiplier,
      level: oldSnapshot.level,
      characterId: checkpointCharacterId,
    };
    const biome = getBiomeDefinition(state.run.biomeIndex);
    const normalizedMap = { ...state.map, biomeId: state.map.biomeId ?? biome.id };
    this.commit({ ...state, map: normalizedMap, player, run: { ...state.run, inventoryCapacity: getMetaInventoryCapacity(this.meta), securedThisRun: state.run.securedThisRun ?? 0, checkpoint: { ...state.run.checkpoint, playerSnapshot: snapshot } } });
  }
  newRun(seed = createRandomSeed(), characterId: CharacterId = DEFAULT_CHARACTER_ID, biomeIndex = STARTING_BIOME_INDEX): void {
    if (!isBiomeUnlocked(this.meta, biomeIndex)) throw new Error(`Biome ${biomeIndex} is still sealed. Defeat the previous biome boss first.`);
    const prepared = [...this.meta.preparedItems].slice(0, PREPARED_CAPACITY);
    this.meta = { ...this.meta, preparedItems: [], totalRuns: this.meta.totalRuns + 1 };
    const state = createInitialState(seed, characterId, this.meta, biomeIndex);
    const run: RunState = { ...state.run, mode: 'campaign', inventory: prepared.slice(0, state.run.inventoryCapacity), inventoryCapacity: getMetaInventoryCapacity(this.meta), securedThisRun: 0, lastMessage: prepared.length ? `${prepared.length} prepared relic${prepared.length === 1 ? '' : 's'} carried into the expedition.` : state.run.lastMessage };
    this.commit({ ...state, run });
  }

  newRiftRun(seed = createRandomSeed(), characterId: CharacterId = DEFAULT_CHARACTER_ID): void {
    if (!this.meta.endgameUnlocked || !isBiomeUnlocked(this.meta, FINAL_BIOME_INDEX)) throw new Error('The Endless Rift remains sealed. Defeat The Unwritten King first.');
    const prepared = [...this.meta.preparedItems].slice(0, PREPARED_CAPACITY);
    this.meta = { ...this.meta, preparedItems: [], totalRuns: this.meta.totalRuns + 1 };
    const state = createInitialState(seed, characterId, this.meta, FINAL_BIOME_INDEX);
    const run: RunState = {
      ...state.run, mode: 'rift', riftDepth: 1,
      biomeName: `${getBiomeDefinition(FINAL_BIOME_INDEX).name} · Rift Depth 1`,
      inventory: prepared.slice(0, state.run.inventoryCapacity), inventoryCapacity: getMetaInventoryCapacity(this.meta), securedThisRun: 0,
      lastMessage: prepared.length ? `The Endless Rift opens at Depth 1. ${prepared.length} prepared relic${prepared.length === 1 ? '' : 's'} carried into the fracture.` : 'The Endless Rift is open. Every depth remembers the last.',
    };
    this.commit({ ...state, run });
  }
  setPaused(paused: boolean): void { this.commit({ ...this.state, paused }); }
  setPlayer(player: Player, notify = true): void {
    const next = { ...this.state, player };
    if (notify) this.commit(next); else this.state = next;
  }

  /** Updates frame-level simulation state without notifying UI subscribers every animation frame. */
  setActionFrame(player: Player, enemies: readonly Enemy[], notify = false): void {
    const next = { ...this.state, player, enemies: [...enemies] };
    if (notify) this.commit(next); else this.state = next;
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
      const drops = rollRoomRewards(rng, this.currentRoom().type, damagedEnemy.tier, this.getCurrentItemLevel(damagedEnemy.tier), this.state.run.biomeIndex);
      const xpGain = this.getEnemyXpReward(damagedEnemy.tier);
      const reward = grantXp(run, this.state.player, xpGain, this.state.run.equipment, this.meta);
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
    const rng = new SeededRng(this.state.rngState);
    const damageResult = calculateDamage(enemy, this.state.player, rng, multiplier);
    const characterId = isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID;
    const passiveDamage = characterId === 'ashen-vanguard' ? 0.88 : 1;
    const passiveAdjusted = Math.max(1, Math.ceil(damageResult.damage * passiveDamage));
    const guardedDamage = this.state.player.guarding ? Math.max(1, Math.ceil(passiveAdjusted * 0.45)) : passiveAdjusted;
    let player: Player = { ...damageResult.target, hp: Math.max(0, this.state.player.hp - guardedDamage), guarding: this.state.player.guarding };
    if (status) player = applyStatus(player, status.id, status.stacks, status.duration, enemy.id);
    const currentCombat = this.state.combat ?? { enemyId, log: [], result: null as 'victory' | 'defeat' | null };
    const combat = player.hp <= 0 ? { ...currentCombat, result: 'defeat' as const, log: [...currentCombat.log, `${player.name} has fallen.`].slice(-8) } : currentCombat;
    this.commit({ ...this.state, player, combat, paused: player.hp <= 0, rngState: rng.getState() });
    return { damage: guardedDamage, critical: damageResult.critical, position: this.state.player.position };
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
    const player = { ...this.state.player, hp: Math.max(0, this.state.player.hp - damage) };
    const nextCombat: CombatState = player.hp <= 0
      ? { ...combat, result: 'defeat', log: [...combat.log, tile === 'scorched' || tile === 'ember-crack' ? 'The ground burns through your guard.' : tile === 'rift' ? 'The rift tears at your presence.' : tile === 'corrupt' ? 'The corruption seeps into your armour.' : 'The mire draws the last of your strength.'].slice(-8) }
      : combat;
    this.commit({ ...this.state, player, combat: nextCombat, paused: player.hp <= 0 });
    return { damage, tile };
  }

  tickActionStatuses(): void {
    if (this.state.player.statuses.length === 0 && this.state.enemies.every((enemy) => enemy.statuses.length === 0 || enemy.hp <= 0)) return;
    const playerTick = tickStatuses(this.state.player);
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
        const drops = rollRoomRewards(rng, this.currentRoom().type, updated.tier, this.getCurrentItemLevel(updated.tier), this.state.run.biomeIndex);
        const xpGain = this.getEnemyXpReward(updated.tier);
        const reward = grantXp(run, player, xpGain, this.state.run.equipment, this.meta);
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
    this.meta = { ...this.meta, totalDeaths: this.meta.totalDeaths + 1 };
    const seedRng = new SeededRng(this.state.rngState ^ 0x9e3779b9);
    const seed = (seedRng.next() * 0xffffffff) >>> 0;
    const checkpoint = { ...this.state.run.checkpoint, seed };
    const rooms = generateRoomGraph(seed);
    const map = createDemoMap(rooms[0]?.seed ?? seed, checkpoint.biomeIndex);
    const biome = getBiomeDefinition(checkpoint.biomeIndex);
    const equipment = structuredClone(checkpoint.equipment);
    const p = checkpoint.playerSnapshot;
    const player: Player = {
      ...createCharacterPlayer(isCharacterId(p.characterId) ? p.characterId : (isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID), { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 }, p.level),
      hp: p.maxHp, maxHp: p.maxHp, armor: p.armor, attack: p.attack, critChance: p.critChance, critMultiplier: p.critMultiplier,
    };
    const run: RunState = {
      ...this.state.run, runId: `run-${seed.toString(16)}`, biomeIndex: biome.index, biomeName: this.state.run.mode === 'rift' ? `${biome.name} · Rift Depth ${this.state.run.riftDepth ?? 1}` : biome.name, status: 'active', rooms, currentRoomId: 'start', inventory: [], equipment,
      pendingLoot: [], gold: 0, xp: 0, kills: 0, checkpoint, inventoryCapacity: getMetaInventoryCapacity(this.meta), securedThisRun: 0, lastMessage: this.state.run.mode === 'rift' ? `Rift Depth ${this.state.run.riftDepth ?? 1} collapsed. You returned to its checkpoint; unsecured relics were lost.` : 'The path folds back to the biome checkpoint. Unsecured items have been lost.',
    };
    const nextPlayer = withEquipmentStats(player, equipment, false, this.meta);
    this.commit({ paused: false, seed, rngState: seed, map, player: nextPlayer, enemies: [], combat: null, run });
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
      const loot = rollRoomRewards(rng, 'treasure', undefined, this.getCurrentItemLevel('normal'), this.state.run.biomeIndex);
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
    if (this.state.run.inventory.length >= this.state.run.inventoryCapacity) {
      this.commit({ ...this.state, run: { ...this.state.run, lastMessage: 'Inventory full. Discard an item before claiming this reward.' } });
      return;
    }
    const pendingLoot = this.state.run.pendingLoot.filter((candidate) => candidate.uid !== uid);
    let next: GameState = { ...this.state, run: { ...this.state.run, inventory: [...this.state.run.inventory, item], pendingLoot, lastMessage: `${BASE_ITEMS[item.baseId]?.name ?? 'Item'} added to inventory.` } };
    if (pendingLoot.length === 0 && ['treasure', 'event'].includes(this.currentRoomFrom(next).type)) next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  equipItem(uid: string, preferredRing?: 'ring1' | 'ring2'): void {
    const item = this.state.run.inventory.find((candidate) => candidate.uid === uid);
    if (!item) return;
    const definition = BASE_ITEMS[item.baseId];
    if (!definition) return;
    const slot = getEquipmentSlotForItem(definition.slot, preferredRing);
    const equipment = { ...this.state.run.equipment, [slot]: item } as EquipmentState;
    const previous = this.state.run.equipment[slot];
    const inventory = this.state.run.inventory.filter((candidate) => candidate.uid !== uid);
    if (previous) inventory.push(previous);
    const run = { ...this.state.run, inventory, equipment, lastMessage: `${definition.name} equipped.` };
    const player = withEquipmentStats(this.state.player, equipment, true, this.meta);
    this.commit({ ...this.state, player, run });
  }

  unequipItem(slot: EquipmentSlot): void {
    const item = this.state.run.equipment[slot];
    if (!item || this.state.run.inventory.length >= this.state.run.inventoryCapacity) return;
    const equipment = { ...this.state.run.equipment, [slot]: null } as EquipmentState;
    const inventory = [...this.state.run.inventory, item];
    const player = withEquipmentStats(this.state.player, equipment, true, this.meta);
    this.commit({ ...this.state, player, run: { ...this.state.run, inventory, equipment, lastMessage: 'Equipment moved to inventory.' } });
  }

  discardInventoryItem(uid: string): void {
    const inventory = this.state.run.inventory.filter((item) => item.uid !== uid);
    if (inventory.length === this.state.run.inventory.length) return;
    this.commit({ ...this.state, run: { ...this.state.run, inventory, lastMessage: 'Item discarded.' } });
  }

  resolveEvent(choice: EventChoice): void {
    if (this.currentRoom().type !== 'event' || this.currentRoom().cleared) return;
    let player = this.state.player;
    let run = this.state.run;
    const rng = new SeededRng(this.state.rngState);
    if (choice === 'blood-price') {
      player = { ...player, hp: Math.max(1, player.hp - 15) };
      run = { ...run, gold: run.gold + 30, lastMessage: 'The briars take their price. You gain 30 gold.' };
    } else if (choice === 'moss-blessing') {
      const offered = Math.min(10, run.gold);
      player = { ...player, hp: Math.min(player.maxHp, player.hp + 22) };
      run = { ...run, gold: run.gold - offered, lastMessage: offered > 0 ? `A green light mends your wounds. ${offered} gold was offered.` : 'A green light mends your wounds.' };
    } else {
      run = { ...run, pendingLoot: [...run.pendingLoot, rollItem(rng, this.getCurrentItemLevel('normal'), 'uncommon', 0, this.state.run.biomeIndex)], lastMessage: 'The old stones reveal a modest relic.' };
    }
    let next: GameState = { ...this.state, player, run, rngState: rng.getState() };
    if (choice !== 'ancient-cache') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  resolveRest(heal: boolean): void {
    if (this.currentRoom().type !== 'rest' || this.currentRoom().cleared) return;
    const player = heal ? { ...this.state.player, hp: Math.min(this.state.player.maxHp, this.state.player.hp + 38), statuses: [] } : this.state.player;
    const next = this.clearCurrentRoom({ ...this.state, player, run: { ...this.state.run, lastMessage: heal ? 'You rest and recover 38 vitality.' : 'You leave the sanctuary.' } });
    this.commit(next);
  }

  purchaseRestRelic(): { ok: boolean; message: string } {
    if (this.currentRoom().type !== 'rest' || this.currentRoom().cleared) return { ok: false, message: 'The merchant is no longer here.' };
    if (this.state.run.gold < 55) return { ok: false, message: 'You need 55 gold for the merchant relic.' };
    if (this.state.run.inventory.length >= this.state.run.inventoryCapacity) return { ok: false, message: 'Your pack is full. Make room before purchasing.' };
    const rng = new SeededRng(this.state.rngState);
    const level = Math.max(2, this.getCurrentItemLevel('normal'));
    const item = rollItem(rng, level, 'rare', 0.04, this.state.run.biomeIndex);
    const run = { ...this.state.run, gold: this.state.run.gold - 55, inventory: [...this.state.run.inventory, item], lastMessage: 'A rare relic was purchased from the wandering merchant.' };
    const next = this.clearCurrentRoom({ ...this.state, run, rngState: rng.getState() });
    this.commit(next);
    return { ok: true, message: 'Rare relic purchased for 55 gold.' };
  }

  abandonPendingLoot(): void {
    if (this.state.run.pendingLoot.length === 0) return;
    const room = this.currentRoom();
    let next: GameState = { ...this.state, run: { ...this.state.run, pendingLoot: [], lastMessage: 'Unclaimed relics were left behind.' } };
    if (room.type === 'treasure' || room.type === 'event') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  secureInventoryItem(uid: string): { ok: boolean; message: string } {
    if (this.state.combat && !this.state.combat.result) return { ok: false, message: 'Relics can only be secured after the encounter.' };
    const item = this.state.run.inventory.find((candidate) => candidate.uid === uid);
    if (!item) return { ok: false, message: 'That relic is no longer in your pack.' };
    if (this.meta.stash.length >= STASH_CAPACITY) return { ok: false, message: 'The persistent stash is full.' };
    const used = this.state.run.securedThisRun ?? 0;
    const allowance = getMetaSecureSlots(this.meta);
    if (used >= allowance) return { ok: false, message: `All ${allowance} secure slots for this expedition have been used.` };
    this.meta = { ...this.meta, stash: [...this.meta.stash, item] };
    const inventory = this.state.run.inventory.filter((candidate) => candidate.uid !== uid);
    const run = { ...this.state.run, inventory, securedThisRun: used + 1, lastMessage: `${BASE_ITEMS[item.baseId]?.name ?? 'Relic'} secured in the Veil Sanctum.` };
    this.commit({ ...this.state, run });
    return { ok: true, message: `${BASE_ITEMS[item.baseId]?.name ?? 'Relic'} secured. It will survive a failed expedition.` };
  }

  prepareStashItem(uid: string): { ok: boolean; message: string } {
    const item = this.meta.stash.find((candidate) => candidate.uid === uid);
    if (!item) return { ok: false, message: 'That relic is not in the stash.' };
    if (this.meta.preparedItems.length >= PREPARED_CAPACITY) return { ok: false, message: `Only ${PREPARED_CAPACITY} relics can be prepared for one expedition.` };
    this.meta = { ...this.meta, stash: this.meta.stash.filter((candidate) => candidate.uid !== uid), preparedItems: [...this.meta.preparedItems, item] };
    this.commit({ ...this.state, run: { ...this.state.run, lastMessage: `${BASE_ITEMS[item.baseId]?.name ?? 'Relic'} prepared for your next expedition.` } });
    return { ok: true, message: 'Relic prepared for your next expedition.' };
  }

  returnPreparedItem(uid: string): { ok: boolean; message: string } {
    const item = this.meta.preparedItems.find((candidate) => candidate.uid === uid);
    if (!item) return { ok: false, message: 'That prepared relic was not found.' };
    if (this.meta.stash.length >= STASH_CAPACITY) return { ok: false, message: 'The persistent stash is full.' };
    this.meta = { ...this.meta, preparedItems: this.meta.preparedItems.filter((candidate) => candidate.uid !== uid), stash: [...this.meta.stash, item] };
    this.commit({ ...this.state, run: { ...this.state.run, lastMessage: 'Relic returned to the persistent stash.' } });
    return { ok: true, message: 'Relic returned to the stash.' };
  }

  purchaseMetaUpgrade(id: MetaUpgradeId): { ok: boolean; message: string } {
    const definition = getMetaUpgrade(id);
    const level = getMetaUpgradeLevel(this.meta, id);
    const cost = getMetaUpgradeCost(id, level);
    if (cost === null) return { ok: false, message: `${definition.name} is already at maximum rank.` };
    if (this.meta.shards < cost) return { ok: false, message: `Not enough Veil Shards. ${cost} required.` };
    this.meta = { ...this.meta, shards: this.meta.shards - cost, upgrades: { ...this.meta.upgrades, [id]: level + 1 } };
    const player = withEquipmentStats(this.state.player, this.state.run.equipment, true, this.meta);
    const snapshotCharacter = isCharacterId(this.state.run.checkpoint.playerSnapshot.characterId) ? this.state.run.checkpoint.playerSnapshot.characterId : DEFAULT_CHARACTER_ID;
    const checkpointBase = createCharacterPlayer(snapshotCharacter, { x: 0, y: 0 }, this.state.run.checkpoint.playerSnapshot.level);
    const checkpointPlayer = withEquipmentStats(checkpointBase, this.state.run.checkpoint.equipment, false, this.meta);
    const checkpointSnapshot = { hp: checkpointPlayer.hp, maxHp: checkpointPlayer.maxHp, armor: checkpointPlayer.armor, attack: checkpointPlayer.attack, critChance: checkpointPlayer.critChance, critMultiplier: checkpointPlayer.critMultiplier, level: checkpointBase.level, characterId: snapshotCharacter };
    const run = { ...this.state.run, inventoryCapacity: getMetaInventoryCapacity(this.meta), checkpoint: { ...this.state.run.checkpoint, playerSnapshot: checkpointSnapshot } };
    this.commit({ ...this.state, player, run: { ...run, lastMessage: `${definition.name} improved to rank ${level + 1}.` } });
    return { ok: true, message: `${definition.name} improved to rank ${level + 1}.` };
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
    this.meta = { ...this.meta, shards: this.meta.shards + gainedShards, totalRoomsCleared: this.meta.totalRoomsCleared + 1, totalBossesDefeated: this.meta.totalBossesDefeated + (isBoss ? 1 : 0) };
    if (isBoss && state.run.mode !== 'rift') this.meta = unlockNextBiome(this.meta, biome.index);
    const nextBiome = isBoss && biome.index < FINAL_BIOME_INDEX ? BIOME_DEFINITIONS.find((candidate) => candidate.index === biome.index + 1) ?? null : null;
    const unlockedNext = Boolean(nextBiome && !previousUnlocks.includes(nextBiome.index) && (this.meta.unlockedBiomeIndices ?? []).includes(nextBiome.index));
    const bossName = ENEMY_DEFINITIONS[biome.combatContent.bossEnemyId]?.name ?? 'The Warden';
    const finalBossUnlock = isBoss && biome.index === FINAL_BIOME_INDEX && state.run.mode !== 'rift';
    const completionMessage = isBoss
      ? `${bossName} has fallen. ${biome.name} is free.${unlockedNext ? ` ${nextBiome?.name} is now unlocked.` : ''}${finalBossUnlock ? ' The Endless Rift is now open from the title screen.' : ''}`
      : `${room.type.toUpperCase()} room cleared. The way forward is open.`;
    const run: RunState = {
      ...state.run, rooms, status: isBoss ? 'victory' : state.run.status,
      gold: state.run.gold + gainedGold,
      lastMessage: `${completionMessage} +${gainedShards} Veil Shards.`,
    };

    if (isBoss && state.run.mode === 'rift') {
      const nextDepth = riftDepth + 1;
      this.meta = { ...this.meta, bestRiftDepth: Math.max(this.meta.bestRiftDepth ?? 0, nextDepth) };
      const seedRng = new SeededRng(state.rngState ^ (0x6d2b79f5 + nextDepth * 0x1f123bb5));
      const nextSeed = (seedRng.next() * 0xffffffff) >>> 0;
      const nextRooms = generateRoomGraph(nextSeed);
      const nextMap = createDemoMap(nextRooms[0]?.seed ?? nextSeed, FINAL_BIOME_INDEX);
      const center = { x: nextMap.width * nextMap.tileSize * 0.5, y: nextMap.height * nextMap.tileSize * 0.5 };
      const nextPlayer: Player = {
        ...state.player,
        hp: Math.min(state.player.maxHp, state.player.hp + Math.ceil(state.player.maxHp * 0.3)),
        statuses: [], guarding: false, position: center, resonance: 0, specialUsedThisRoom: false,
      };
      const checkpoint = makeCheckpoint(nextSeed, nextPlayer, state.run.equipment, FINAL_BIOME_INDEX);
      const nextRun: RunState = {
        ...run, status: 'active', mode: 'rift', riftDepth: nextDepth, biomeName: `${biome.name} · Rift Depth ${nextDepth}`,
        rooms: nextRooms, currentRoomId: 'start', checkpoint,
        lastMessage: `Rift Depth ${riftDepth} sealed. +${gainedShards} Veil Shards and +${gainedGold} Gold. Depth ${nextDepth} is opening. You recover 30% vitality.`,
      };
      return { ...state, seed: nextSeed, rngState: seedRng.getState(), map: nextMap, player: nextPlayer, enemies: [], combat: null, paused: false, run: nextRun };
    }

    return { ...state, run };
  }

  private commit(next: GameState): void { this.state = next; for (const listener of this.listeners) listener(this.state); }
}

export function createInitialState(seed: number, characterId: CharacterId = DEFAULT_CHARACTER_ID, meta: Readonly<MetaProgression> = createDefaultMeta(), biomeIndex = STARTING_BIOME_INDEX): GameState {
  const rooms = generateRoomGraph(seed);
  const validation = validateRoomGraph(rooms);
  if (!validation.valid) throw new Error(`Generated map failed validation: ${validation.errors.join(' ')}`);
  const start = rooms.find((room) => room.id === 'start');
  if (!start) throw new Error('Room graph has no start node.');
  if (!isBiomeUnlocked(meta, biomeIndex)) throw new Error(`Biome ${biomeIndex} is locked.`);
  const biome = getBiomeDefinition(biomeIndex);
  if (!biome.combatContent) throw new Error(`Biome ${biome.name} has no combat content.`);
  const map = createDemoMap(start.seed, biomeIndex);
  const position = { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 };
  const starterBaseId = biome.index === 2 ? 'basaltBreaker' : biome.index === 3 ? 'drownedEdge' : biome.index === 4 ? 'cinderfang' : biome.index === 5 ? 'starforgedLance' : biome.index === 6 ? 'unmakingEdge' : 'ironwoodBlade';
  const starter: ItemInstance = { uid: `starter-${starterBaseId}`, baseId: starterBaseId, rarity: 'common', itemLevel: biome.minimumItemLevel, affixIds: [] };
  const equipment: EquipmentState = { ...EMPTY_EQUIPMENT, weapon: starter };
  const playerBase: Player = createCharacterPlayer(isCharacterId(characterId) ? characterId : DEFAULT_CHARACTER_ID, position);
  const player = withEquipmentStats(playerBase, equipment, false, meta);
  const checkpoint = makeCheckpoint(seed, player, equipment, biome.index);
  const run: RunState = {
    runId: `run-${seed.toString(16)}`, mode: 'campaign', biomeIndex: biome.index, biomeName: biome.name, status: 'active', rooms, currentRoomId: 'start',
    inventory: [], equipment, pendingLoot: [], gold: 0, xp: 0, kills: 0, checkpoint, inventoryCapacity: getMetaInventoryCapacity(meta), securedThisRun: 0,
    lastMessage: `The paths of ${biome.name} stir. Choose a route from the map.`,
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
