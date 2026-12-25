export interface Vector2 {
  x: number;
  y: number;
}

export type TileType = 'wall' | 'floor' | 'moss' | 'water' | 'stone';

export interface WorldMap {
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly tiles: readonly TileType[];
}

export type StatusId = 'poison' | 'bleed' | 'corrosion' | 'burn' | 'stun';

export type StatusResistances = Readonly<Record<StatusId, number>>;

export interface StatusInstance {
  readonly id: StatusId;
  readonly stacks: number;
  readonly duration: number;
  readonly sourceId?: string;
}

export interface Combatant {
  readonly id: string;
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  readonly armor: number;
  readonly attack: number;
  readonly critChance: number;
  readonly critMultiplier: number;
  readonly resistances: StatusResistances;
  readonly statuses: readonly StatusInstance[];
}

export interface Player extends Combatant {
  readonly position: Vector2;
  readonly radius: number;
  readonly speed: number;
  readonly level: number;
  readonly guarding: boolean;
}

export type EnemyTier = 'normal' | 'elite' | 'boss';

export interface Enemy extends Combatant {
  readonly definitionId: string;
  readonly tier: EnemyTier;
  readonly position: Vector2;
  readonly radius: number;
}

export type PlayerActionId = 'strike' | 'heavy-strike' | 'venom-strike' | 'guard';

export interface CombatState {
  readonly enemyId: string;
  readonly turn: number;
  readonly log: readonly string[];
  readonly result: 'victory' | 'defeat' | null;
}

export interface GameState {
  paused: boolean;
  seed: number;
  rngState: number;
  map: WorldMap;
  player: Player;
  enemies: readonly Enemy[];
  combat: CombatState | null;
}

export interface ViewportSize {
  width: number;
  height: number;
  pixelRatio: number;
}

export interface CameraState {
  x: number;
  y: number;
}
