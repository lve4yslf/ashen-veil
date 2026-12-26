import type {
  BiomeCheckpoint, CombatState, Enemy, EquipmentSlot, EquipmentState, GameState, ItemInstance, Player, PlayerActionId,
  RoomNode, RunState, StatId, StatusId, CharacterId,
} from '../core/types';
import { DEFAULT_CHARACTER_ID, createCharacterPlayer, getCharacterDefinition, isCharacterId } from '../data/characters';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { AFFIXES, BASE_ITEMS, CURSES, getEquipmentSlotForItem } from '../data/items';
import { resolvePlayerAction } from '../engine/combat/combatSystem';
import { calculateDamage } from '../engine/combat/damageSystem';
import { applyStatus, tickStatuses } from '../engine/combat/statusSystem';
import { spreadPoisonOnDeath } from '../engine/combat/poisonSpread';
import { createDemoMap } from '../engine/map';
import { SeededRng, createRandomSeed } from '../core/rng';
import { generateRoomGraph, getAvailableRooms, validateRoomGraph } from '../engine/rooms/roomGraph';
import { rollItem, rollRoomRewards } from '../engine/items/itemGenerator';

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

function createRoomEnemies(room: RoomNode, width: number, height: number, tileSize: number): Enemy[] {
  const cx = width * tileSize * 0.5;
  const cy = height * tileSize * 0.5;
  if (room.type === 'combat') {
    const first = room.id === 'path-a' ? 'mossboundSentinel' : 'rotling';
    const second = room.id === 'path-a' ? 'briarStalker' : 'mossboundSentinel';
    return [buildEnemy(first, `${room.id}-enemy-a`, cx + 190, cy - 90), buildEnemy(second, `${room.id}-enemy-b`, cx - 210, cy + 110)];
  }
  if (room.type === 'elite') return [buildEnemy('thornMauler', `${room.id}-elite`, cx + 210, cy - 40)];
  if (room.type === 'boss') return [buildEnemy('hollowWarden', `${room.id}-boss`, cx + 215, cy - 35)];
  return [];
}

function allEquipmentItems(equipment: EquipmentState): ItemInstance[] {
  return Object.values(equipment).filter((item): item is ItemInstance => item !== null);
}

function itemMods(item: ItemInstance): Partial<Record<StatId, number>> {
  const base = BASE_ITEMS[item.baseId];
  if (!base) return {};
  const totals: Partial<Record<StatId, number>> = {};
  const apply = (mods: readonly { stat: StatId; value: number; percent?: boolean }[]): void => {
    for (const mod of mods) totals[mod.stat] = (totals[mod.stat] ?? 0) + mod.value;
  };
  apply(base.baseStats);
  for (const affixId of item.affixIds) {
    const affix = AFFIXES.find((candidate) => candidate.id === affixId);
    if (affix) apply(affix.mods);
  }
  if (item.curseId) {
    const curse = CURSES.find((candidate) => candidate.id === item.curseId);
    if (curse) apply(curse.mods);
  }
  return totals;
}

function calculateEquipmentStats(equipment: EquipmentState, characterId: CharacterId = DEFAULT_CHARACTER_ID): Pick<Player, 'maxHp' | 'armor' | 'attack' | 'critChance' | 'critMultiplier'> {
  const totals: Partial<Record<StatId, number>> = {};
  const base = getCharacterDefinition(characterId).baseStats;
  for (const item of allEquipmentItems(equipment)) {
    const mods = itemMods(item);
    for (const stat of Object.keys(mods) as StatId[]) totals[stat] = (totals[stat] ?? 0) + (mods[stat] ?? 0);
  }
  return {
    maxHp: Math.max(1, base.maxHp + (totals.maxHp ?? 0)),
    armor: Math.max(0, base.armor + (totals.armor ?? 0)),
    attack: Math.max(1, base.attack + (totals.attack ?? 0)),
    critChance: Math.max(0, Math.min(0.75, base.critChance + (totals.critChance ?? 0))),
    critMultiplier: Math.max(1, base.critMultiplier + (totals.critMultiplier ?? 0)),
  };
}

function withEquipmentStats(player: Player, equipment: EquipmentState, preserveRatio = true): Player {
  const characterId = isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID;
  const nextStats = calculateEquipmentStats(equipment, characterId);
  const oldRatio = player.maxHp > 0 ? player.hp / player.maxHp : 1;
  const maxHp = nextStats.maxHp;
  return {
    ...player, ...nextStats,
    hp: preserveRatio ? Math.max(1, Math.min(maxHp, Math.round(oldRatio * maxHp))) : Math.min(maxHp, player.hp),
  };
}

function makeCheckpoint(seed: number, player: Player, equipment: EquipmentState): BiomeCheckpoint {
  return {
    biomeIndex: 1,
    playerSnapshot: { hp: player.hp, maxHp: player.maxHp, armor: player.armor, attack: player.attack, critChance: player.critChance, critMultiplier: player.critMultiplier, level: player.level, characterId: isCharacterId(player.characterId) ? player.characterId : DEFAULT_CHARACTER_ID },
    equipment: structuredClone(equipment),
    seed,
  };
}

export class GameStore {
  private state: GameState;
  private readonly listeners = new Set<StoreListener>();

  constructor(seed: number) { this.state = createInitialState(seed); }
  getState(): Readonly<GameState> { return this.state; }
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
    const playerWithEquipment = withEquipmentStats(normalizedPlayer, state.run.equipment, true);
    const player = state.player.hp <= 0 ? { ...playerWithEquipment, hp: 0 } : playerWithEquipment;
    const oldSnapshot = state.run.checkpoint.playerSnapshot;
    const checkpointCharacterId = isCharacterId(oldSnapshot.characterId) ? oldSnapshot.characterId : characterId;
    const checkpointBase = {
      ...createCharacterPlayer(checkpointCharacterId, { x: 0, y: 0 }, oldSnapshot.level),
      hp: oldSnapshot.hp,
      maxHp: oldSnapshot.maxHp,
    };
    const checkpointPlayer = withEquipmentStats(checkpointBase, state.run.checkpoint.equipment, true);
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
    this.commit({ ...state, player, run: { ...state.run, checkpoint: { ...state.run.checkpoint, playerSnapshot: snapshot } } });
  }
  newRun(seed = createRandomSeed(), characterId: CharacterId = DEFAULT_CHARACTER_ID): void { this.commit(createInitialState(seed, characterId)); }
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

  applyRealtimeEnemyHit(enemyId: string, multiplier: number, damageMultiplier = 1, status?: { id: StatusId; stacks: number; duration: number }): void {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.paused || this.state.run.status !== 'active') return;
    const rng = new SeededRng(this.state.rngState);
    const damage = calculateDamage(this.state.player, enemy, rng, multiplier * damageMultiplier);
    let damagedEnemy = damage.target;
    if (status) damagedEnemy = applyStatus(damagedEnemy, status.id, status.stacks, status.duration, this.state.player.id);
    let enemies = this.state.enemies.map((candidate) => candidate.id === enemyId ? damagedEnemy : candidate);
    let run = this.state.run;
    if (damagedEnemy.hp <= 0) {
      const poisonSpread = spreadPoisonOnDeath(damagedEnemy, enemies, this.state.map.tileSize);
      enemies = [...poisonSpread.enemies];
      const drops = rollRoomRewards(rng, this.currentRoom().type, damagedEnemy.tier);
      const xpGain = damagedEnemy.tier === 'boss' ? 180 : damagedEnemy.tier === 'elite' ? 70 : 24;
      run = { ...run, pendingLoot: [...run.pendingLoot, ...drops], xp: run.xp + xpGain, kills: run.kills + 1,
        lastMessage: `${damagedEnemy.name} defeated. ${drops.length ? 'A reward has fallen.' : 'No equipment found.'}` };
    }
    const living = enemies.filter((candidate) => candidate.hp > 0);
    let combat = this.state.combat;
    if (living.length === 0) combat = null;
    else if (combat && !living.some((candidate) => candidate.id === combat?.enemyId) && living[0]) combat = { ...combat, enemyId: living[0].id };
    let next: GameState = { ...this.state, enemies, combat, run, rngState: rng.getState() };
    if (living.length === 0) next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  applyRealtimePlayerHit(enemyId: string, multiplier: number, status?: { id: StatusId; stacks: number; duration: number }): void {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.paused || this.state.player.hp <= 0) return;
    const rng = new SeededRng(this.state.rngState);
    const damageResult = calculateDamage(enemy, this.state.player, rng, multiplier);
    const characterId = isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID;
    const passiveDamage = characterId === 'ashen-vanguard' ? 0.88 : 1;
    const passiveAdjusted = Math.max(1, Math.ceil(damageResult.damage * passiveDamage));
    const guardedDamage = this.state.player.guarding ? Math.max(1, Math.ceil(passiveAdjusted * 0.45)) : passiveAdjusted;
    let player: Player = { ...damageResult.target, hp: Math.max(0, this.state.player.hp - guardedDamage), guarding: this.state.player.guarding };
    if (status) player = applyStatus(player, status.id, status.stacks, status.duration, enemy.id);
    const currentCombat = this.state.combat ?? { enemyId, turn: 0, log: [], result: null as 'victory' | 'defeat' | null };
    const combat = player.hp <= 0 ? { ...currentCombat, result: 'defeat' as const, log: [...currentCombat.log, `${player.name} has fallen.`].slice(-8) } : currentCombat;
    this.commit({ ...this.state, player, combat, paused: player.hp <= 0, rngState: rng.getState() });
  }

  tickActionStatuses(): void {
    if (this.state.player.statuses.length === 0 && this.state.enemies.every((enemy) => enemy.statuses.length === 0 || enemy.hp <= 0)) return;
    const playerTick = tickStatuses(this.state.player);
    const player = playerTick.combatant as Player;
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
        const drops = rollRoomRewards(rng, this.currentRoom().type, updated.tier);
        const xpGain = updated.tier === 'boss' ? 180 : updated.tier === 'elite' ? 70 : 24;
        run = { ...run, pendingLoot: [...run.pendingLoot, ...drops], xp: run.xp + xpGain, kills: run.kills + 1,
          lastMessage: `${updated.name} succumbed to its wounds.` };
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
      if (lastEnemyId) combat = { enemyId: lastEnemyId, turn: 0, log: [...(currentCombat?.log ?? []), `${player.name} has fallen.`].slice(-8), result: 'defeat' as const };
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
    const combat: CombatState = { enemyId, turn: 0, log: [`${enemy.name} has entered striking distance.`], result: null };
    this.commit({ ...this.state, paused: false, combat });
  }

  performCombatAction(action: PlayerActionId): void {
    const combat = this.state.combat;
    if (!combat || combat.result || this.state.paused) return;
    const enemy = this.state.enemies.find((candidate) => candidate.id === combat.enemyId);
    if (!enemy || enemy.hp <= 0) return;

    const rng = new SeededRng(this.state.rngState);
    const resolution = resolvePlayerAction(this.state.player, enemy, combat, action, rng);
    let enemies = this.state.enemies.map((candidate) => candidate.id === enemy.id ? resolution.enemy : candidate);
    let nextCombat = resolution.combat;
    if (resolution.poisonDeath) {
      const spread = spreadPoisonOnDeath(resolution.enemy, enemies, this.state.map.tileSize);
      enemies = [...spread.enemies];
      if (spread.infectedIds.length > 0) nextCombat = { ...nextCombat, log: [...nextCombat.log, `Poison spreads to ${spread.infectedIds.length} nearby enemy.`].slice(-8) };
    }

    let run = this.state.run;
    if (resolution.enemy.hp <= 0 && enemy.hp > 0) {
      const drops = rollRoomRewards(rng, this.currentRoom().type, resolution.enemy.tier);
      const xpGain = resolution.enemy.tier === 'boss' ? 180 : resolution.enemy.tier === 'elite' ? 70 : 24;
      run = { ...run, pendingLoot: [...run.pendingLoot, ...drops], xp: run.xp + xpGain, kills: run.kills + 1,
        lastMessage: `${resolution.enemy.name} defeated. ${drops.length ? 'A reward has fallen.' : 'No equipment found.'}` };
    }
    this.commit({ ...this.state, player: resolution.player, enemies, combat: nextCombat, run, rngState: rng.getState() });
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
    const seedRng = new SeededRng(this.state.rngState ^ 0x9e3779b9);
    const seed = (seedRng.next() * 0xffffffff) >>> 0;
    const checkpoint = { ...this.state.run.checkpoint, seed };
    const rooms = generateRoomGraph(seed);
    const map = createDemoMap(rooms[0]?.seed ?? seed);
    const equipment = structuredClone(checkpoint.equipment);
    const p = checkpoint.playerSnapshot;
    const player: Player = {
      ...createCharacterPlayer(isCharacterId(p.characterId) ? p.characterId : (isCharacterId(this.state.player.characterId) ? this.state.player.characterId : DEFAULT_CHARACTER_ID), { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 }, p.level),
      hp: p.maxHp, maxHp: p.maxHp, armor: p.armor, attack: p.attack, critChance: p.critChance, critMultiplier: p.critMultiplier,
    };
    const run: RunState = {
      ...this.state.run, runId: `run-${seed.toString(16)}`, status: 'active', rooms, currentRoomId: 'start', inventory: [], equipment,
      pendingLoot: [], gold: 0, xp: 0, kills: 0, checkpoint, lastMessage: 'The path folds back to the biome checkpoint. Unsecured items have been lost.',
    };
    const nextPlayer = withEquipmentStats(player, equipment, false);
    this.commit({ paused: false, seed, rngState: seed, map, player: nextPlayer, enemies: [], combat: null, run });
  }

  resetPlayerPosition(): void {
    const player: Player = { ...this.state.player, position: { x: this.state.map.width * this.state.map.tileSize * 0.5, y: this.state.map.height * this.state.map.tileSize * 0.5 } };
    this.commit({ ...this.state, player });
  }

  enterRoom(roomId: string): void {
    if (this.state.combat || this.state.run.status !== 'active') return;
    const available = getAvailableRooms(this.state.run.rooms, this.state.run.currentRoomId);
    const target = available.find((room) => room.id === roomId);
    if (!target) return;
    const map = createDemoMap(target.seed);
    const rooms = this.state.run.rooms.map((room) => room.id === target.id ? { ...room, visited: true } : room);
    const run: RunState = { ...this.state.run, rooms, currentRoomId: target.id, pendingLoot: [], lastMessage: `Entered ${target.type.toUpperCase()} room.` };
    const enemies = createRoomEnemies(target, map.width, map.height, map.tileSize);
    const player = { ...this.state.player, position: { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 }, guarding: false, specialUsedThisRoom: false };
    let next: GameState = { ...this.state, map, player, enemies, combat: null, run, seed: target.seed, rngState: target.seed };

    if (target.type === 'treasure') {
      const rng = new SeededRng(target.seed);
      const loot = rollRoomRewards(rng, 'treasure');
      next = { ...next, run: { ...run, pendingLoot: loot, lastMessage: 'An untouched cache rests beneath the roots.' }, rngState: rng.getState() };
    } else if (target.type === 'rest') {
      next = { ...next, run: { ...run, lastMessage: 'A quiet sanctuary. Recover before the next passage.' } };
    } else if (target.type === 'event') {
      next = { ...next, run: { ...run, lastMessage: 'A whisper rises from the old stones. Choose what you are willing to trade.' } };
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
    const player = withEquipmentStats(this.state.player, equipment, true);
    this.commit({ ...this.state, player, run });
  }

  unequipItem(slot: EquipmentSlot): void {
    const item = this.state.run.equipment[slot];
    if (!item || this.state.run.inventory.length >= this.state.run.inventoryCapacity) return;
    const equipment = { ...this.state.run.equipment, [slot]: null } as EquipmentState;
    const inventory = [...this.state.run.inventory, item];
    const player = withEquipmentStats(this.state.player, equipment, true);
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
      player = { ...player, hp: Math.min(player.maxHp, player.hp + 22) };
      run = { ...run, gold: Math.max(0, run.gold - 10), lastMessage: 'A green light mends your wounds. 10 gold was offered.' };
    } else {
      run = { ...run, pendingLoot: [...run.pendingLoot, rollItem(rng, 1, 'uncommon', 0)], lastMessage: 'The old stones reveal a modest relic.' };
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

  abandonPendingLoot(): void {
    if (this.state.run.pendingLoot.length === 0) return;
    const room = this.currentRoom();
    let next: GameState = { ...this.state, run: { ...this.state.run, pendingLoot: [], lastMessage: 'Unclaimed relics were left behind.' } };
    if (room.type === 'treasure' || room.type === 'event') next = this.clearCurrentRoom(next);
    this.commit(next);
  }

  private currentRoom(): RoomNode { return this.currentRoomFrom(this.state); }
  private currentRoomFrom(state: GameState): RoomNode {
    const room = state.run.rooms.find((candidate) => candidate.id === state.run.currentRoomId);
    if (!room) throw new Error(`Current room ${state.run.currentRoomId} is missing.`);
    return room;
  }

  private clearCurrentRoom(state: GameState): GameState {
    const room = this.currentRoomFrom(state);
    const rooms = state.run.rooms.map((candidate) => candidate.id === room.id ? { ...candidate, cleared: true } : candidate);
    const isBoss = room.type === 'boss';
    const run: RunState = {
      ...state.run, rooms, status: isBoss ? 'victory' : state.run.status,
      gold: state.run.gold + (room.type === 'boss' ? 100 : room.type === 'elite' ? 35 : room.type === 'combat' ? 12 : 0),
      lastMessage: isBoss ? 'The Hollow Warden has fallen. The Verdant Verge is free.' : `${room.type.toUpperCase()} room cleared. The way forward is open.`,
    };
    return { ...state, run };
  }

  private commit(next: GameState): void { this.state = next; for (const listener of this.listeners) listener(this.state); }
}

export function createInitialState(seed: number, characterId: CharacterId = DEFAULT_CHARACTER_ID): GameState {
  const rooms = generateRoomGraph(seed);
  const validation = validateRoomGraph(rooms);
  if (!validation.valid) throw new Error(`Generated map failed validation: ${validation.errors.join(' ')}`);
  const start = rooms.find((room) => room.id === 'start');
  if (!start) throw new Error('Room graph has no start node.');
  const map = createDemoMap(start.seed);
  const position = { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 };
  const starter: ItemInstance = { uid: 'starter-ironwood-blade', baseId: 'ironwoodBlade', rarity: 'common', itemLevel: 1, affixIds: [] };
  const equipment: EquipmentState = { ...EMPTY_EQUIPMENT, weapon: starter };
  const playerBase: Player = createCharacterPlayer(isCharacterId(characterId) ? characterId : DEFAULT_CHARACTER_ID, position);
  const player = withEquipmentStats(playerBase, equipment, false);
  const checkpoint = makeCheckpoint(seed, player, equipment);
  const run: RunState = {
    runId: `run-${seed.toString(16)}`, biomeIndex: 1, biomeName: 'The Verdant Verge', status: 'active', rooms, currentRoomId: 'start',
    inventory: [], equipment, pendingLoot: [], gold: 0, xp: 0, kills: 0, checkpoint, inventoryCapacity: 12,
    lastMessage: 'The forest stirs. Choose a path from the sanctuary.',
  };
  return { paused: false, seed, rngState: seed >>> 0, map, player, enemies: [], combat: null, run };
}

export function isValidRunState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<GameState>;
  const isFiniteNumber = (candidate: unknown): candidate is number => typeof candidate === 'number' && Number.isFinite(candidate);
  const validItem = (candidate: unknown): candidate is ItemInstance => {
    if (!candidate || typeof candidate !== 'object') return false;
    const item = candidate as Partial<ItemInstance>;
    const validRarities = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
    const base = typeof item.baseId === 'string' ? BASE_ITEMS[item.baseId] : undefined;
    return typeof item.uid === 'string' && item.uid.length > 0 && Boolean(base) &&
      typeof item.rarity === 'string' && validRarities.includes(item.rarity) && isFiniteNumber(item.itemLevel) && item.itemLevel >= 1 &&
      Array.isArray(item.affixIds) && new Set(item.affixIds).size === item.affixIds.length &&
      item.affixIds.every((id) => {
        const affix = typeof id === 'string' ? AFFIXES.find((candidate) => candidate.id === id) : undefined;
        return Boolean(affix && base && affix.allowedSlots.includes(base.slot) && affix.minItemLevel <= item.itemLevel!);
      }) &&
      (item.curseId === undefined || (typeof item.curseId === 'string' && CURSES.some((curse) => curse.id === item.curseId)));
  };
  if (!isFiniteNumber(state.seed) || !isFiniteNumber(state.rngState) || !state.player || !state.map || !state.run || !Array.isArray(state.enemies)) return false;
  const player = state.player;
  if (![player.hp, player.maxHp, player.armor, player.attack, player.critChance, player.critMultiplier, player.level, player.position?.x, player.position?.y].every(isFiniteNumber)) return false;
  if (player.maxHp <= 0 || player.hp < 0 || player.hp > player.maxHp || player.critChance < 0 || player.critChance > 1) return false;
  if ((player.characterId !== undefined && !isCharacterId(player.characterId)) || (player.resonance !== undefined && (!isFiniteNumber(player.resonance) || player.resonance < 0 || player.resonance > 100)) || (player.specialUsedThisRoom !== undefined && typeof player.specialUsedThisRoom !== 'boolean')) return false;
  if (!isFiniteNumber(state.map.width) || !isFiniteNumber(state.map.height) || !isFiniteNumber(state.map.tileSize) || !Array.isArray(state.map.tiles)) return false;
  if (state.map.width <= 0 || state.map.height <= 0 || state.map.tileSize <= 0 || state.map.tiles.length !== state.map.width * state.map.height) return false;
  if (!state.map.tiles.every((tile) => ['wall', 'floor', 'moss', 'water', 'stone'].includes(tile))) return false;
  const run = state.run;
  if (typeof run.runId !== 'string' || !isFiniteNumber(run.biomeIndex) || run.biomeIndex < 1 || !['active', 'victory'].includes(run.status) || !Array.isArray(run.rooms)) return false;
  try { if (!validateRoomGraph(run.rooms).valid || !run.rooms.some((room) => room.id === run.currentRoomId)) return false; } catch { return false; }
  if (!run.rooms.every((room) => room && typeof room.id === 'string' && ['start', 'combat', 'elite', 'treasure', 'event', 'rest', 'boss'].includes(room.type) &&
    isFiniteNumber(room.x) && isFiniteNumber(room.y) && isFiniteNumber(room.seed) && Array.isArray(room.nextRoomIds) &&
    room.nextRoomIds.every((id: unknown) => typeof id === 'string') && typeof room.visited === 'boolean' && typeof room.cleared === 'boolean')) return false;
  if (!isFiniteNumber(run.gold) || !isFiniteNumber(run.xp) || !isFiniteNumber(run.kills) || typeof run.lastMessage !== 'string') return false;
  if (!Array.isArray(run.inventory) || !Array.isArray(run.pendingLoot) || !run.inventory.every(validItem) || !run.pendingLoot.every(validItem)) return false;
  if (!isFiniteNumber(run.inventoryCapacity) || run.inventoryCapacity < 1 || run.inventory.length > run.inventoryCapacity) return false;
  const validEquipment = (equipment: unknown): equipment is EquipmentState => {
    if (!equipment || typeof equipment !== 'object' || !['weapon', 'armor', 'helm', 'gloves', 'boots', 'ring1', 'ring2', 'amulet'].every((slot) => slot in equipment)) return false;
    for (const slot of Object.keys(equipment) as EquipmentSlot[]) {
      const item = (equipment as EquipmentState)[slot];
      if (item === null) continue;
      if (!validItem(item)) return false;
      const itemSlot = BASE_ITEMS[item.baseId]?.slot;
      if (itemSlot !== (slot === 'ring1' || slot === 'ring2' ? 'ring' : slot)) return false;
    }
    return true;
  };
  if (!validEquipment(run.equipment)) return false;
  if (!run.checkpoint || !isFiniteNumber(run.checkpoint.seed) || !run.checkpoint.playerSnapshot || !validEquipment(run.checkpoint.equipment)) return false;
  const snapshot = run.checkpoint.playerSnapshot;
  if (![snapshot.hp, snapshot.maxHp, snapshot.armor, snapshot.attack, snapshot.critChance, snapshot.critMultiplier, snapshot.level].every(isFiniteNumber) || snapshot.maxHp <= 0 || snapshot.hp < 0 || snapshot.hp > snapshot.maxHp || (snapshot.characterId !== undefined && !isCharacterId(snapshot.characterId))) return false;
  if (!run.rooms.some((room) => room.id === run.currentRoomId)) return false;
  for (const enemy of state.enemies) {
    if (!enemy || typeof enemy.id !== 'string' || !ENEMY_DEFINITIONS[enemy.definitionId] || !isFiniteNumber(enemy.hp) || !isFiniteNumber(enemy.maxHp) || enemy.maxHp <= 0 || enemy.hp < 0 || enemy.hp > enemy.maxHp || !isFiniteNumber(enemy.position?.x) || !isFiniteNumber(enemy.position?.y) || !Array.isArray(enemy.statuses)) return false;
  }
  if (state.combat && (!state.enemies.some((enemy) => enemy.id === state.combat?.enemyId) || !['victory', 'defeat', null].includes(state.combat.result))) return false;
  return true;
}
