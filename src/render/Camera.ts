import type { CameraState, Player, WorldMap } from '../core/types';

export class Camera {
  private x = 0;
  private y = 0;

  update(player: Player, map: WorldMap, viewportWidth: number, viewportHeight: number, deltaSeconds: number): CameraState {
    const worldWidth = map.width * map.tileSize;
    const worldHeight = map.height * map.tileSize;
    const targetX = player.position.x - viewportWidth / 2;
    const targetY = player.position.y - viewportHeight / 2;
    const maxX = Math.max(0, worldWidth - viewportWidth);
    const maxY = Math.max(0, worldHeight - viewportHeight);
    const clampedX = Math.max(0, Math.min(maxX, targetX));
    const clampedY = Math.max(0, Math.min(maxY, targetY));
    const smoothing = 1 - Math.exp(-Math.max(0, deltaSeconds) * 9);

    this.x += (clampedX - this.x) * smoothing;
    this.y += (clampedY - this.y) * smoothing;
    return { x: this.x, y: this.y };
  }

  snapTo(player: Player, map: WorldMap, viewportWidth: number, viewportHeight: number): CameraState {
    const maxX = Math.max(0, map.width * map.tileSize - viewportWidth);
    const maxY = Math.max(0, map.height * map.tileSize - viewportHeight);
    this.x = Math.max(0, Math.min(maxX, player.position.x - viewportWidth / 2));
    this.y = Math.max(0, Math.min(maxY, player.position.y - viewportHeight / 2));
    return { x: this.x, y: this.y };
  }
}
