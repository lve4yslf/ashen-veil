import type { Player, Vector2, WorldMap } from '../core/types';
import { canOccupy } from './map';

export function movePlayer(player: Player, input: Vector2, deltaSeconds: number, map: WorldMap): Player {
  const maxStep = 0.05;
  const safeDelta = Math.max(0, Math.min(deltaSeconds, maxStep));
  const dx = input.x * player.speed * safeDelta;
  const dy = input.y * player.speed * safeDelta;
  let nextX = player.position.x;
  let nextY = player.position.y;

  // Axis-separated movement allows sliding along walls instead of sticking on corners.
  const candidateX = { x: nextX + dx, y: nextY };
  if (canOccupy(map, candidateX, player.radius)) nextX = candidateX.x;

  const candidateY = { x: nextX, y: nextY + dy };
  if (canOccupy(map, candidateY, player.radius)) nextY = candidateY.y;

  if (nextX === player.position.x && nextY === player.position.y) return player;
  return { ...player, position: { x: nextX, y: nextY } };
}
