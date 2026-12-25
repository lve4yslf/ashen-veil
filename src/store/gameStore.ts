import type { CombatState, Enemy, GameState, Player, PlayerActionId } from '../core/types';
import { EMPTY_RESISTANCES } from '../data/statuses';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { resolvePlayerAction } from '../engine/combat/combatSystem';
import { spreadPoisonOnDeath } from '../engine/combat/poisonSpread';
import { createDemoMap } from '../engine/map';
import { SeededRng } from '../core/rng';

export type StoreListener = (state: Readonly<GameState>) => void;

export class GameStore {
  private state: GameState;
  private readonly listeners = new Set<StoreListener>();

  constructor(seed: number) {
    this.state = createInitialState(seed);
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  setPaused(paused: boolean): void {
    this.commit({ ...this.state, paused });
  }

  setPlayer(player: Player, notify = true): void {
    const next = { ...this.state, player };
    if (notify) this.commit(next);
    else this.state = next;
  }

  startCombat(enemyId: string): void {
    const enemy = this.state.enemies.find((candidate) => candidate.id === enemyId && candidate.hp > 0);
    if (!enemy || this.state.combat) return;
    const combat: CombatState = {
      enemyId,
      turn: 1,
      log: [`${enemy.name} blocks your path. Choose your action.`],
      result: null,
    };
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
      if (spread.infectedIds.length > 0) {
        const message = `Poison spreads to ${spread.infectedIds.length} nearby enemy.`;
        nextCombat = { ...nextCombat, log: [...nextCombat.log, message].slice(-8) };
      }
    }
    this.commit({
      ...this.state,
      player: resolution.player,
      enemies,
      combat: nextCombat,
      rngState: rng.getState(),
    });
  }

  closeVictory(): void {
    if (this.state.combat?.result !== 'victory') return;
    this.commit({ ...this.state, combat: null, paused: false });
  }

  retryAfterDefeat(): void {
    if (this.state.combat?.result !== 'defeat') return;
    const player: Player = {
      ...this.state.player,
      hp: this.state.player.maxHp,
      statuses: [],
      guarding: false,
      position: { x: this.state.map.width * this.state.map.tileSize * 0.5, y: this.state.map.height * this.state.map.tileSize * 0.5 },
    };
    const enemies = this.state.enemies.map((enemy) => {
      const definition = ENEMY_DEFINITIONS[enemy.definitionId];
      return definition ? { ...enemy, hp: definition.hp, statuses: [] } : enemy;
    });
    this.commit({ ...this.state, player, enemies, combat: null, paused: false });
  }

  resetPlayerPosition(): void {
    const player: Player = {
      ...this.state.player,
      position: { x: this.state.map.width * this.state.map.tileSize * 0.5, y: this.state.map.height * this.state.map.tileSize * 0.5 },
    };
    this.commit({ ...this.state, player });
  }

  private commit(next: GameState): void {
    this.state = next;
    for (const listener of this.listeners) listener(this.state);
  }
}

export function createInitialState(seed: number): GameState {
  const map = createDemoMap(seed);
  const spawn = { x: map.width * map.tileSize * 0.5, y: map.height * map.tileSize * 0.5 };
  const player: Player = {
    id: 'wanderer',
    name: 'The Wanderer',
    hp: 100,
    maxHp: 100,
    armor: 2,
    attack: 13,
    critChance: 0.08,
    critMultiplier: 1.6,
    resistances: EMPTY_RESISTANCES,
    statuses: [],
    position: spawn,
    radius: 10,
    speed: 172,
    level: 1,
    guarding: false,
  };

  const enemySpawns = [
    { id: 'sentinel-01', definitionId: 'mossboundSentinel', position: { x: spawn.x + 190, y: spawn.y - 92 }, radius: 12 },
    { id: 'rotling-01', definitionId: 'rotling', position: { x: spawn.x - 235, y: spawn.y + 150 }, radius: 11 },
  ];
  const enemies: Enemy[] = enemySpawns.map((spawnPoint) => {
    const definition = ENEMY_DEFINITIONS[spawnPoint.definitionId];
    if (!definition) throw new Error(`Missing enemy definition: ${spawnPoint.definitionId}`);
    return {
      id: spawnPoint.id,
      definitionId: definition.id,
      name: definition.name,
      tier: definition.tier,
      hp: definition.hp,
      maxHp: definition.hp,
      armor: definition.armor,
      attack: definition.attack,
      critChance: definition.critChance,
      critMultiplier: definition.critMultiplier,
      resistances: definition.resistances,
      statuses: [],
      position: spawnPoint.position,
      radius: spawnPoint.radius,
    };
  });

  return { paused: false, seed, rngState: seed >>> 0, map, player, enemies, combat: null };
}
