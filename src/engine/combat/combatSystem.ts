import type { CombatState, Enemy, Player, PlayerActionId } from '../../core/types';
import { ENEMY_DEFINITIONS } from '../../data/enemies';
import { applyStatus, isActionBlocked, tickStatuses } from './statusSystem';
import { calculateDamage } from './damageSystem';
import { chooseEnemyMove } from './enemyAI';
import type { RandomSource } from './damageSystem';

export interface CombatResolution {
  readonly player: Player;
  readonly enemy: Enemy;
  readonly combat: CombatState;
  readonly poisonDeath: boolean;
}

function appendLog(log: string[], message: string): void {
  log.push(message);
  if (log.length > 8) log.splice(0, log.length - 8);
}

export function resolvePlayerAction(
  playerInput: Player,
  enemyInput: Enemy,
  combatInput: CombatState,
  action: PlayerActionId,
  rng: RandomSource,
): CombatResolution {
  let player = { ...playerInput, statuses: playerInput.statuses.map((status) => ({ ...status })) };
  let enemy = { ...enemyInput, statuses: enemyInput.statuses.map((status) => ({ ...status })) };
  const combatLog = [...combatInput.log];

  if (combatInput.result) return { player, enemy, combat: combatInput, poisonDeath: false };

  if (isActionBlocked(player)) {
    appendLog(combatLog, `${player.name} is stunned and loses the turn.`);
  } else {
    switch (action) {
      case 'strike': {
        const result = calculateDamage(player, enemy, rng);
        enemy = result.target;
        appendLog(combatLog, `${player.name} strikes for ${result.damage}${result.critical ? ' critical' : ''} damage.`);
        break;
      }
      case 'heavy-strike': {
        const result = calculateDamage(player, enemy, rng, 1.65);
        enemy = result.target;
        appendLog(combatLog, `${player.name} uses Heavy Strike for ${result.damage}${result.critical ? ' critical' : ''} damage.`);
        break;
      }
      case 'venom-strike': {
        const result = calculateDamage(player, enemy, rng, 0.7);
        enemy = applyStatus(result.target, 'poison', 2, 3, player.id);
        appendLog(combatLog, `Venom Strike deals ${result.damage} damage and applies poison.`);
        break;
      }
      case 'guard':
        player = { ...player, guarding: true };
        appendLog(combatLog, `${player.name} braces and reduces the next incoming hit.`);
        break;
    }
  }

  const playerTick = tickStatuses(player);
  player = playerTick.combatant;
  for (const message of playerTick.messages) appendLog(combatLog, message);
  if (playerTick.died) {
    appendLog(combatLog, `${player.name} has fallen.`);
    return { player, enemy, combat: { ...combatInput, log: combatLog, result: 'defeat' }, poisonDeath: false };
  }

  if (enemy.hp <= 0) {
    return { player, enemy, combat: { ...combatInput, log: combatLog, result: 'victory' }, poisonDeath: false };
  }

  const definition = ENEMY_DEFINITIONS[enemy.definitionId];
  if (!definition) throw new Error(`Missing enemy definition: ${enemy.definitionId}`);

  if (isActionBlocked(enemy)) {
    appendLog(combatLog, `${enemy.name} is stunned and loses the turn.`);
  } else {
    const move = chooseEnemyMove(definition, player, rng);
    if (move.effect === 'damage' || move.effect === 'damage-status') {
      const result = calculateDamage(enemy, player, rng, move.damageMultiplier ?? 1);
      const reducedDamage = player.guarding ? Math.ceil(result.damage * 0.5) : result.damage;
      player = { ...player, hp: Math.max(0, player.hp - reducedDamage), guarding: false };
      appendLog(combatLog, `${enemy.name} uses ${move.label} for ${reducedDamage} damage${result.critical ? ' (critical)' : ''}.`);
    }
    if ((move.effect === 'status' || move.effect === 'damage-status') && move.statusId) {
      player = applyStatus(player, move.statusId, move.statusStacks ?? 1, move.statusDuration ?? 2, enemy.id);
      appendLog(combatLog, `${move.label} applies ${move.statusId}.`);
    }
  }

  const enemyTick = tickStatuses(enemy);
  enemy = enemyTick.combatant;
  for (const message of enemyTick.messages) appendLog(combatLog, message);

  if (player.hp <= 0) {
    appendLog(combatLog, `${player.name} has fallen.`);
    return { player, enemy, combat: { ...combatInput, turn: combatInput.turn + 1, log: combatLog, result: 'defeat' }, poisonDeath: false };
  }
  if (enemy.hp <= 0) {
    appendLog(combatLog, `${enemy.name} is defeated.`);
    return { player, enemy, combat: { ...combatInput, turn: combatInput.turn + 1, log: combatLog, result: 'victory' }, poisonDeath: (enemyTick.damageByStatus.poison ?? 0) > 0 };
  }

  return { player, enemy, combat: { ...combatInput, turn: combatInput.turn + 1, log: combatLog }, poisonDeath: false };
}
