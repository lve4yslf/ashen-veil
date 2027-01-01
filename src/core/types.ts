export interface Vector2 { x: number; y: number }
export type TileType = 'wall' | 'floor' | 'moss' | 'water' | 'stone' | 'iron' | 'shale' | 'scorched' | 'shallow-water' | 'deep-water' | 'bog' | 'reeds' | 'basalt' | 'ash' | 'ember-crack' | 'lava' | 'obsidian' | 'crystal' | 'void' | 'starstone' | 'rift' | 'veilstone' | 'corrupt' | 'null' | 'prism';
export interface WorldMap { readonly width: number; readonly height: number; readonly tileSize: number; readonly tiles: readonly TileType[]; /** Added in Phase 6; absent on legacy Phase 0–5.5 saves. */ readonly biomeId?: string }
export type CharacterId = 'ashen-vanguard' | 'veilstrider' | 'thornweaver' | 'hollow-heir';
export interface CharacterProgress {
  readonly level: number;
  readonly xp: number;
  readonly equipment: EquipmentState;
  readonly currentHp: number;
  readonly statuses: readonly StatusInstance[];
  readonly resonance: number;
  readonly specialUsedThisRoom: boolean;
}
export type StatusId = 'poison' | 'bleed' | 'corrosion' | 'burn' | 'stun';
export type StatusResistances = Readonly<Record<StatusId, number>>;
export interface StatusInstance { readonly id: StatusId; readonly stacks: number; readonly duration: number; readonly sourceId?: string }
export interface Combatant {
  readonly id: string; readonly name: string; readonly hp: number; readonly maxHp: number; readonly armor: number; readonly attack: number;
  readonly critChance: number; readonly critMultiplier: number; readonly resistances: StatusResistances; readonly statuses: readonly StatusInstance[];
}
export interface Player extends Combatant {
  readonly position: Vector2; readonly radius: number; readonly speed: number; readonly level: number; readonly guarding: boolean;
  /** Optional at the type boundary so older Phase 0–3 saves can be migrated safely. */
  readonly characterId?: CharacterId; readonly resonance?: number; readonly specialUsedThisRoom?: boolean;
}
export type EnemyTier = 'normal' | 'elite' | 'boss';
export type EnemyActionPhase = 'chase' | 'telegraph' | 'recover';
export type EnemyTelegraphShape = 'arc' | 'circle' | 'line';
export interface Enemy extends Combatant {
  readonly definitionId: string; readonly tier: EnemyTier; readonly position: Vector2; readonly radius: number;
  /** Ephemeral real-time combat presentation state. These fields are safe to omit from older saves. */
  readonly actionPhase?: EnemyActionPhase; readonly actionTimer?: number; readonly attackDirection?: Vector2;
  readonly attackRange?: number; readonly attackArc?: number; readonly attackShape?: EnemyTelegraphShape;
}
export interface CombatState { readonly enemyId: string; readonly log: readonly string[]; readonly result: 'victory' | 'defeat' | null }

export type RoomType = 'start' | 'combat' | 'elite' | 'treasure' | 'event' | 'rest' | 'boss';
export interface RoomNode {
  readonly id: string; readonly type: RoomType; readonly x: number; readonly y: number; readonly nextRoomIds: readonly string[];
  readonly seed: number; readonly visited: boolean; readonly cleared: boolean;
}
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type ItemSlot = 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'ring' | 'amulet';
export type EquipmentSlot = 'weapon' | 'armor' | 'helm' | 'gloves' | 'boots' | 'ring1' | 'ring2' | 'amulet';
export type StatId = 'attack' | 'armor' | 'maxHp' | 'critChance' | 'critMultiplier';
export interface StatMod { readonly stat: StatId; readonly value: number; readonly percent?: boolean }
export interface ItemInstance {
  readonly uid: string; readonly baseId: string; readonly rarity: Rarity; readonly itemLevel: number;
  readonly affixIds: readonly string[]; readonly curseId?: string;
}
export type EquipmentState = Readonly<Record<EquipmentSlot, ItemInstance | null>>;
export interface PlayerSnapshot {
  readonly hp: number; readonly maxHp: number; readonly armor: number; readonly attack: number;
  readonly critChance: number; readonly critMultiplier: number; readonly level: number; readonly characterId?: CharacterId;
}
export interface BiomeCheckpoint {
  readonly biomeIndex: number; readonly playerSnapshot: PlayerSnapshot; readonly equipment: EquipmentState; readonly seed: number;
}
export interface RunState {
  readonly runId: string; readonly mode?: 'campaign' | 'rift'; readonly riftDepth?: number; readonly biomeIndex: number; readonly biomeName: string; readonly status: 'active' | 'victory';
  readonly rooms: readonly RoomNode[]; readonly currentRoomId: string; readonly inventory: readonly ItemInstance[]; readonly equipment: EquipmentState;
  readonly pendingLoot: readonly ItemInstance[]; readonly gold: number; readonly xp: number; readonly kills: number;
  readonly checkpoint: BiomeCheckpoint; readonly inventoryCapacity: number; readonly securedThisRun?: number; readonly lastMessage: string;
}
export interface GameState {
  paused: boolean; seed: number; rngState: number; map: WorldMap; player: Player; enemies: readonly Enemy[]; combat: CombatState | null; run: RunState;
}
export interface ViewportSize { width: number; height: number; pixelRatio: number }
export interface CameraState { x: number; y: number }
