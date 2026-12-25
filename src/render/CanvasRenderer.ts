import type { CameraState, Enemy, GameState, ViewportSize, WorldMap } from '../core/types';
import { getTile } from '../engine/map';

const COLORS = {
  wall: '#26372b',
  floorA: '#263a2b',
  floorB: '#2a3d2e',
  moss: '#354634',
  stone: '#4c5142',
  water: '#263d3c',
  grid: 'rgba(8, 14, 10, .12)',
  player: '#d2dda9',
  playerShadow: 'rgba(5, 10, 6, .45)',
};

export class CanvasRenderer {
  private readonly context: CanvasRenderingContext2D;
  private viewport: ViewportSize = { width: 1, height: 1, pixelRatio: 1 };

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This browser does not support Canvas 2D.');
    this.context = context;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.viewport = { width, height, pixelRatio };
    this.canvas.width = Math.floor(width * pixelRatio);
    this.canvas.height = Math.floor(height * pixelRatio);
    this.context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.context.imageSmoothingEnabled = false;
  };

  render(state: Readonly<GameState>, camera: CameraState): void {
    const ctx = this.context;
    const { width, height } = this.viewport;
    ctx.setTransform(this.viewport.pixelRatio, 0, 0, this.viewport.pixelRatio, 0, 0);
    ctx.fillStyle = '#172319';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(-Math.round(camera.x), -Math.round(camera.y));
    this.drawMap(ctx, state.map, camera, width, height);
    this.drawAmbientMarks(ctx, state.map);
    for (const enemy of state.enemies) {
      if (enemy.hp > 0) this.drawEnemy(ctx, enemy, state.combat?.enemyId === enemy.id);
    }
    this.drawPlayer(ctx, state.player.position.x, state.player.position.y);
    ctx.restore();
    this.drawWorldFrame(ctx, width, height);
  }

  destroy(): void {
    window.removeEventListener('resize', this.resize);
  }

  private drawMap(ctx: CanvasRenderingContext2D, map: WorldMap, camera: CameraState, width: number, height: number): void {
    const tile = map.tileSize;
    const startX = Math.max(0, Math.floor(camera.x / tile) - 1);
    const startY = Math.max(0, Math.floor(camera.y / tile) - 1);
    const endX = Math.min(map.width, Math.ceil((camera.x + width) / tile) + 1);
    const endY = Math.min(map.height, Math.ceil((camera.y + height) / tile) + 1);

    for (let y = startY; y < endY; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const type = getTile(map, x, y);
        const px = x * tile;
        const py = y * tile;
        if (type === 'wall') {
          ctx.fillStyle = COLORS.wall;
          ctx.fillRect(px, py, tile, tile);
          ctx.fillStyle = 'rgba(4, 9, 6, .24)';
          ctx.fillRect(px, py + tile - 4, tile, 4);
          ctx.fillStyle = 'rgba(160, 180, 132, .07)';
          ctx.fillRect(px, py, tile, 2);
        } else {
          const variation = (x * 13 + y * 7) % 2 === 0;
          ctx.fillStyle = variation ? COLORS.floorA : COLORS.floorB;
          ctx.fillRect(px, py, tile, tile);
          if (type === 'moss') {
            ctx.fillStyle = COLORS.moss;
            ctx.fillRect(px + 5, py + 6, 8, 4);
            ctx.fillRect(px + 16, py + 17, 10, 5);
            ctx.fillStyle = 'rgba(160, 181, 129, .13)';
            ctx.fillRect(px + 7, py + 5, 3, 2);
          } else if (type === 'stone') {
            ctx.fillStyle = COLORS.stone;
            ctx.fillRect(px + 4, py + 5, 23, 20);
            ctx.fillStyle = 'rgba(13, 20, 14, .34)';
            ctx.fillRect(px + 6, py + 22, 21, 3);
            ctx.fillStyle = 'rgba(214, 216, 183, .1)';
            ctx.fillRect(px + 7, py + 7, 8, 2);
          } else if (type === 'water') {
            ctx.fillStyle = COLORS.water;
            ctx.fillRect(px, py, tile, tile);
          }
          ctx.strokeStyle = COLORS.grid;
          ctx.strokeRect(px + .5, py + .5, tile - 1, tile - 1);
        }
      }
    }
  }

  private drawAmbientMarks(ctx: CanvasRenderingContext2D, map: WorldMap): void {
    const tile = map.tileSize;
    for (let y = 2; y < map.height - 2; y += 3) {
      for (let x = 2; x < map.width - 2; x += 4) {
        const code = (x * 29 + y * 17) % 11;
        if (code > 2) continue;
        const px = x * tile + (code * 5) % 18 + 5;
        const py = y * tile + (code * 7) % 18 + 5;
        ctx.fillStyle = 'rgba(192, 207, 153, .12)';
        ctx.fillRect(px, py, 2, 2);
      }
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = COLORS.playerShadow;
    ctx.beginPath(); ctx.ellipse(1, 7, 12, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9cab7c'; ctx.fillRect(-7, -5, 14, 13);
    ctx.fillStyle = '#1a251b'; ctx.fillRect(-5, -3, 10, 9);
    ctx.fillStyle = COLORS.player; ctx.fillRect(-4, -11, 8, 7);
    ctx.fillStyle = '#eff0d1'; ctx.fillRect(1, -9, 2, 2);
    ctx.fillStyle = '#687c57'; ctx.fillRect(-9, -2, 3, 8); ctx.fillRect(6, -2, 3, 8);
    ctx.strokeStyle = 'rgba(213, 226, 177, .45)'; ctx.strokeRect(-7.5, -11.5, 15, 20);
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, targeted: boolean): void {
    const { x, y } = enemy.position;
    const radius = enemy.radius;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = 'rgba(5, 10, 6, .42)';
    ctx.beginPath(); ctx.ellipse(1, 7, radius + 4, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = enemy.definitionId === 'rotling' ? '#576c45' : '#665143';
    ctx.fillRect(-radius, -radius + 3, radius * 2, radius + 6);
    ctx.fillStyle = enemy.definitionId === 'rotling' ? '#8d9d61' : '#a56e4e';
    ctx.fillRect(-radius + 3, -radius, radius * 2 - 6, radius + 2);
    ctx.fillStyle = enemy.definitionId === 'rotling' ? '#d1dc8a' : '#d39467';
    ctx.fillRect(-5, -radius + 2, 3, 3); ctx.fillRect(3, -radius + 2, 3, 3);
    ctx.fillStyle = '#2a251d'; ctx.fillRect(-4, -radius + 3, 2, 2); ctx.fillRect(4, -radius + 3, 2, 2);
    ctx.strokeStyle = targeted ? 'rgba(211, 224, 166, .85)' : 'rgba(231, 178, 133, .28)';
    ctx.lineWidth = targeted ? 2 : 1;
    ctx.strokeRect(-radius + .5, -radius + .5, radius * 2 - 1, radius + 9);
    ctx.restore();
  }

  private drawWorldFrame(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(5, 10, 6, .12)');
    gradient.addColorStop(1, 'rgba(5, 10, 6, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(217, 229, 198, .1)';
    ctx.strokeRect(.5, .5, width - 1, height - 1);
  }
}
