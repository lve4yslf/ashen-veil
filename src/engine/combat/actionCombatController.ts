import type { Enemy, EnemyActionPhase, GameState, Player, StatusId, Vector2 } from '../../core/types';
import { canOccupy } from '../map';
import { movePlayer } from '../playerMovement';
import { hasStatus } from './statusSystem';

export type CombatMode = 'beginner' | 'advanced';
export type ActionSkillId = 'q' | 'e' | 'r';
export type ActionSwingType = 'basic' | 'q' | 'e' | 'r';

export interface ActionInputFrame {
  readonly movement: Vector2;
  readonly aimDirection: Vector2;
  readonly attackHeld: boolean;
  readonly skillPressed: readonly ActionSkillId[];
  readonly dodgePressed: boolean;
  readonly cycleTarget: boolean;
  readonly pickTargetWorld?: Vector2 | null;
}

export interface ActionHitIntent {
  readonly enemyId: string;
  readonly multiplier: number;
  readonly statusId?: StatusId;
  readonly statusStacks?: number;
  readonly statusDuration?: number;
}

export interface PlayerHitIntent {
  readonly enemyId: string;
  readonly multiplier: number;
  readonly statusId?: StatusId;
  readonly statusStacks?: number;
  readonly statusDuration?: number;
}

export interface ActionCooldowns {
  readonly basic: number;
  readonly q: number;
  readonly e: number;
  readonly r: number;
  readonly dodge: number;
}

export interface ActionCombatStep {
  readonly player: Player;
  readonly enemies: readonly Enemy[];
  readonly enemyHits: readonly ActionHitIntent[];
  readonly playerHits: readonly PlayerHitIntent[];
  readonly encounterStarted: string | null;
  readonly statusTickDue: boolean;
  readonly cooldowns: ActionCooldowns;
  readonly aimDirection: Vector2;
  readonly selectedTargetId: string | null;
  readonly dodging: boolean;
  readonly guardRemaining: number;
  readonly playerInvulnerable: boolean;
  readonly swing: ActionSwingType | null;
}

interface EnemyProfile {
  readonly speed: number;
  readonly range: number;
  readonly halfArc: number;
  readonly windup: number;
  readonly recovery: number;
  readonly damageMultiplier: number;
}

interface EnemyBrain {
  phase: EnemyActionPhase;
  timer: number;
  cooldown: number;
  direction: Vector2;
}

const ENEMY_PROFILES: Record<Enemy['tier'], EnemyProfile> = {
  normal: { speed: 84, range: 82, halfArc: 0.56, windup: 0.72, recovery: 0.62, damageMultiplier: 0.9 },
  elite: { speed: 92, range: 98, halfArc: 0.72, windup: 0.84, recovery: 0.78, damageMultiplier: 1.12 },
  boss: { speed: 74, range: 128, halfArc: 0.86, windup: 1.02, recovery: 0.95, damageMultiplier: 1.28 },
};

const STATUS_ATTACKS: Partial<Record<string, { statusId: StatusId; stacks: number; duration: number }>> = {
  rotling: { statusId: 'poison', stacks: 1, duration: 3 },
  briarStalker: { statusId: 'bleed', stacks: 1, duration: 3 },
  thornMauler: { statusId: 'bleed', stacks: 2, duration: 3 },
  hollowWarden: { statusId: 'corrosion', stacks: 1, duration: 3 },
};

export function normalizeVector(vector: Vector2): Vector2 {
  const magnitude = Math.hypot(vector.x, vector.y);
  return magnitude > 0.0001 ? { x: vector.x / magnitude, y: vector.y / magnitude } : { x: 1, y: 0 };
}

export function getCombatDamageMultiplier(mode: CombatMode): number {
  return mode === 'beginner' ? 0.95 : 1;
}

export function isWithinArc(origin: Vector2, target: Vector2, direction: Vector2, range: number, halfArc: number, targetRadius = 0): boolean {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance > range + targetRadius || distance < 0.001) return false;
  const aim = normalizeVector(direction);
  const dot = (dx / distance) * aim.x + (dy / distance) * aim.y;
  return dot >= Math.cos(halfArc);
}

export function distanceToSegment(point: Vector2, start: Vector2, end: Vector2): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 0.0001) return Math.hypot(point.x - start.x, point.y - start.y);
  const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function moveEnemy(enemy: Enemy, direction: Vector2, deltaSeconds: number, map: GameState['map'], speed: number): Enemy {
  const distance = Math.max(0, Math.min(deltaSeconds, 0.05)) * speed;
  const next = { ...enemy.position };
  const candidateX = { x: next.x + direction.x * distance, y: next.y };
  if (canOccupy(map, candidateX, enemy.radius)) next.x = candidateX.x;
  const candidateY = { x: next.x, y: next.y + direction.y * distance };
  if (canOccupy(map, candidateY, enemy.radius)) next.y = candidateY.y;
  return { ...enemy, position: next };
}

function movePlayerDistance(player: Player, direction: Vector2, distance: number, map: GameState['map']): Player {
  const normalized = normalizeVector(direction);
  const speed = 520;
  let remaining = Math.max(0, distance);
  let next = { ...player, speed };
  while (remaining > 0.01) {
    const stepDistance = Math.min(remaining, speed * 0.05);
    next = movePlayer(next, normalized, stepDistance / speed, map);
    const moved = Math.hypot(next.position.x - player.position.x, next.position.y - player.position.y);
    remaining -= stepDistance;
    if (moved < 0.5) break;
  }
  return { ...next, speed: player.speed };
}

function getNearestEnemy(player: Player, enemies: readonly Enemy[], maxDistance: number): Enemy | null {
  let nearest: Enemy | null = null;
  let nearestDistance = maxDistance;
  for (const enemy of enemies) {
    if (enemy.hp <= 0) continue;
    const distance = Math.hypot(enemy.position.x - player.position.x, enemy.position.y - player.position.y);
    if (distance < nearestDistance) { nearest = enemy; nearestDistance = distance; }
  }
  return nearest;
}

export class ActionCombatController {
  private basicCooldown = 0;
  private skillCooldowns: Record<ActionSkillId, number> = { q: 0, e: 0, r: 0 };
  private dodgeCooldown = 0;
  private dodgeRemaining = 0;
  private invulnerabilityRemaining = 0;
  private guardRemaining = 0;
  private dodgeDirection: Vector2 = { x: 1, y: 0 };
  private statusTickAccumulator = 0;
  private readonly enemyBrains = new Map<string, EnemyBrain>();
  private selectedTargetId: string | null = null;

  reset(): void {
    this.basicCooldown = 0;
    this.skillCooldowns = { q: 0, e: 0, r: 0 };
    this.dodgeCooldown = 0;
    this.dodgeRemaining = 0;
    this.invulnerabilityRemaining = 0;
    this.guardRemaining = 0;
    this.statusTickAccumulator = 0;
    this.enemyBrains.clear();
    this.selectedTargetId = null;
  }

  getCooldowns(): ActionCooldowns {
    return {
      basic: Math.max(0, this.basicCooldown),
      q: Math.max(0, this.skillCooldowns.q),
      e: Math.max(0, this.skillCooldowns.e),
      r: Math.max(0, this.skillCooldowns.r),
      dodge: Math.max(0, this.dodgeCooldown),
    };
  }

  step(state: Readonly<GameState>, input: ActionInputFrame, deltaSeconds: number, mode: CombatMode): ActionCombatStep {
    const delta = Math.max(0, Math.min(deltaSeconds, 0.05));
    this.basicCooldown = Math.max(0, this.basicCooldown - delta);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - delta);
    this.invulnerabilityRemaining = Math.max(0, this.invulnerabilityRemaining - delta);
    this.guardRemaining = Math.max(0, this.guardRemaining - delta);
    for (const skill of ['q', 'e', 'r'] as const) this.skillCooldowns[skill] = Math.max(0, this.skillCooldowns[skill] - delta);

    let player: Player = { ...state.player, guarding: this.guardRemaining > 0 };
    let aimDirection = normalizeVector(input.aimDirection);
    const livingEnemies = state.enemies.filter((enemy) => enemy.hp > 0);
    const nearest = getNearestEnemy(player, livingEnemies, 360);
    const encounterStarted = !state.combat && nearest && Math.hypot(nearest.position.x - player.position.x, nearest.position.y - player.position.y) <= 300
      ? nearest.id : null;

    if (input.cycleTarget && livingEnemies.length > 0) {
      const sorted = [...livingEnemies].sort((a, b) => Math.hypot(a.position.x - player.position.x, a.position.y - player.position.y) - Math.hypot(b.position.x - player.position.x, b.position.y - player.position.y));
      const currentIndex = sorted.findIndex((enemy) => enemy.id === this.selectedTargetId);
      this.selectedTargetId = sorted[(currentIndex + 1) % sorted.length]?.id ?? sorted[0]?.id ?? null;
    }
    if (input.pickTargetWorld && livingEnemies.length > 0) {
      let picked: Enemy | null = null;
      let best = 96;
      for (const enemy of livingEnemies) {
        const distance = Math.hypot(enemy.position.x - input.pickTargetWorld.x, enemy.position.y - input.pickTargetWorld.y);
        if (distance < best) { picked = enemy; best = distance; }
      }
      if (picked) this.selectedTargetId = picked.id;
    }
    if (!livingEnemies.some((enemy) => enemy.id === this.selectedTargetId)) this.selectedTargetId = null;

    if (mode === 'beginner' && nearest) {
      aimDirection = normalizeVector({ x: nearest.position.x - player.position.x, y: nearest.position.y - player.position.y });
      this.selectedTargetId = nearest.id;
    }

    const playerStunned = hasStatus(player, 'stun');
    if (playerStunned) this.dodgeRemaining = 0;
    if (input.dodgePressed && this.dodgeCooldown <= 0 && !playerStunned) {
      const movementMagnitude = Math.hypot(input.movement.x, input.movement.y);
      this.dodgeDirection = movementMagnitude > 0.05 ? normalizeVector(input.movement) : aimDirection;
      this.dodgeRemaining = 0.18;
      this.invulnerabilityRemaining = 0.3;
      this.dodgeCooldown = 1.15;
    }

    if (this.dodgeRemaining > 0) {
      player = movePlayerDistance(player, this.dodgeDirection, 94 * Math.min(1, delta / Math.max(this.dodgeRemaining, 0.001)), state.map);
      this.dodgeRemaining = Math.max(0, this.dodgeRemaining - delta);
    } else if (!playerStunned && Math.hypot(input.movement.x, input.movement.y) > 0.001) {
      player = movePlayer(player, input.movement, delta, state.map);
    }

    const enemyHits: ActionHitIntent[] = [];
    const playerHits: PlayerHitIntent[] = [];
    let swing: ActionSwingType | null = null;
    const activeEncounter = Boolean(state.combat || encounterStarted);

    if (activeEncounter && !hasStatus(player, 'stun')) {
      if (input.attackHeld && this.basicCooldown <= 0) {
        const hits = livingEnemies.filter((enemy) => isWithinArc(player.position, enemy.position, aimDirection, 70, 0.62, enemy.radius * 0.5));
        if (hits.length > 0) {
          for (const enemy of hits.slice(0, 2)) enemyHits.push({ enemyId: enemy.id, multiplier: 1 });
          this.basicCooldown = 0.38;
          swing = 'basic';
        }
      }

      for (const skill of input.skillPressed) {
        if (this.skillCooldowns[skill] > 0) continue;
        if (skill === 'q') {
          swing = 'q';
          const start = player.position;
          player = movePlayerDistance(player, aimDirection, 118, state.map);
          const end = player.position;
          const hits = livingEnemies.filter((enemy) => distanceToSegment(enemy.position, start, end) <= enemy.radius + 23);
          for (const enemy of hits) enemyHits.push({ enemyId: enemy.id, multiplier: 1.28, statusId: 'bleed', statusStacks: 1, statusDuration: 2 });
          this.skillCooldowns.q = 4.5;
          this.dodgeDirection = aimDirection;
          this.dodgeRemaining = 0.09;
          this.invulnerabilityRemaining = Math.max(this.invulnerabilityRemaining, 0.12);
        } else if (skill === 'e') {
          swing = 'e';
          this.guardRemaining = 1.45;
          player = { ...player, guarding: true };
          this.skillCooldowns.e = 7.5;
        } else if (skill === 'r') {
          swing = 'r';
          const hits = livingEnemies.filter((enemy) => isWithinArc(player.position, enemy.position, aimDirection, 124, 1.02, enemy.radius));
          for (const enemy of hits) enemyHits.push({ enemyId: enemy.id, multiplier: 1.58, statusId: 'burn', statusStacks: 1, statusDuration: 3 });
          this.skillCooldowns.r = 10;
        }
        break;
      }
    }

    const nextEnemies = state.enemies.map((original) => {
      if (original.hp <= 0) return original;
      const distance = Math.hypot(original.position.x - player.position.x, original.position.y - player.position.y);
      if (!activeEncounter && distance > 320) return original;

      const profile = ENEMY_PROFILES[original.tier];
      const brain = this.enemyBrains.get(original.id) ?? { phase: 'chase' as EnemyActionPhase, timer: 0, cooldown: 0, direction: { x: 1, y: 0 } };
      brain.cooldown = Math.max(0, brain.cooldown - delta);
      let enemy: Enemy = original;

      if (hasStatus(enemy, 'stun')) {
        brain.phase = 'recover';
        brain.timer = Math.max(brain.timer, 0.2);
      } else if (brain.phase === 'chase') {
        const direction = normalizeVector({ x: player.position.x - enemy.position.x, y: player.position.y - enemy.position.y });
        if (distance <= profile.range && brain.cooldown <= 0) {
          brain.phase = 'telegraph';
          brain.timer = profile.windup;
          brain.direction = direction;
        } else if (distance > profile.range * 0.82) {
          enemy = moveEnemy(enemy, direction, delta, state.map, profile.speed);
        }
      } else if (brain.phase === 'telegraph') {
        brain.timer = Math.max(0, brain.timer - delta);
        if (brain.timer <= 0) {
          const toPlayer = normalizeVector({ x: player.position.x - enemy.position.x, y: player.position.y - enemy.position.y });
          const currentDistance = Math.hypot(player.position.x - enemy.position.x, player.position.y - enemy.position.y);
          const facingDot = toPlayer.x * brain.direction.x + toPlayer.y * brain.direction.y;
          if (currentDistance <= profile.range + player.radius && facingDot >= Math.cos(profile.halfArc) && this.invulnerabilityRemaining <= 0) {
            const status = STATUS_ATTACKS[enemy.definitionId];
            playerHits.push({ enemyId: enemy.id, multiplier: profile.damageMultiplier, ...(status ? { statusId: status.statusId, statusStacks: status.stacks, statusDuration: status.duration } : {}) });
          }
          brain.phase = 'recover';
          brain.timer = profile.recovery;
          brain.cooldown = 0.22;
        }
      } else if (brain.phase === 'recover') {
        brain.timer = Math.max(0, brain.timer - delta);
        if (brain.timer <= 0) brain.phase = 'chase';
      }

      const visuals: Enemy = {
        ...enemy,
        actionPhase: brain.phase,
        actionTimer: brain.timer,
        attackDirection: brain.direction,
        attackRange: profile.range,
        attackArc: profile.halfArc,
      };
      this.enemyBrains.set(enemy.id, brain);
      return visuals;
    });

    this.statusTickAccumulator += delta;
    let statusTickDue = false;
    if (this.statusTickAccumulator >= 1) {
      this.statusTickAccumulator -= 1;
      statusTickDue = true;
    }

    return {
      player: { ...player, guarding: this.guardRemaining > 0 || player.guarding },
      enemies: nextEnemies,
      enemyHits,
      playerHits,
      encounterStarted,
      statusTickDue,
      cooldowns: this.getCooldowns(),
      aimDirection,
      selectedTargetId: this.selectedTargetId,
      dodging: this.dodgeRemaining > 0,
      guardRemaining: this.guardRemaining,
      playerInvulnerable: this.invulnerabilityRemaining > 0,
      swing,
    };
  }
}
