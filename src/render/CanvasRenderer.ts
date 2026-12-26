import type { CameraState, Enemy, GameState, ViewportSize, WorldMap } from '../core/types';
import { getTile } from '../engine/map';

const COLORS = {
  wall: '#202d23',
  floorA: '#293a2b',
  floorB: '#2d3e2f',
  moss: '#3d5134',
  stone: '#535746',
  water: '#243c3b',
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
          // Subtle floor grain keeps the chamber from reading as a flat grid.
          const grain = (x * 17 + y * 31) % 7;
          ctx.fillStyle = grain < 3 ? 'rgba(190, 199, 147, .045)' : 'rgba(5, 10, 6, .04)';
          ctx.fillRect(px + 4 + grain * 2, py + 8 + (grain % 3) * 5, 2 + (grain % 2), 1);
          ctx.strokeStyle = COLORS.grid;
          ctx.strokeRect(px + .5, py + .5, tile - 1, tile - 1);
        }
      }
    }
  }

  private drawAmbientMarks(ctx: CanvasRenderingContext2D, map: WorldMap): void {
    const tile = map.tileSize;
    for (let y = 2; y < map.height - 2; y += 2) {
      for (let x = 2; x < map.width - 2; x += 3) {
        const code = (x * 29 + y * 17) % 17;
        if (code > 3) continue;
        const px = x * tile + (code * 5) % 18 + 5;
        const py = y * tile + (code * 7) % 18 + 5;
        if (code === 0) {
          ctx.fillStyle = 'rgba(146, 170, 102, .18)';
          ctx.beginPath(); ctx.ellipse(px, py, 6, 2, -.55, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(193, 207, 146, .16)'; ctx.fillRect(px - 1, py - 3, 1, 4);
        } else if (code === 1) {
          ctx.fillStyle = 'rgba(165, 181, 112, .2)';
          ctx.beginPath(); ctx.arc(px, py, 2 + (x % 2), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(212, 217, 154, .35)'; ctx.fillRect(px - 1, py - 1, 2, 1);
        } else {
          ctx.fillStyle = 'rgba(194, 207, 153, .11)'; ctx.fillRect(px, py, 2, 2);
          ctx.fillStyle = 'rgba(194, 207, 153, .07)'; ctx.fillRect(px + 3, py + 2, 1, 1);
        }
      }
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = COLORS.playerShadow;
    ctx.beginPath(); ctx.ellipse(1, 8, 15, 7, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak and leather silhouette.
    ctx.fillStyle = '#526348';
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(-7, 9); ctx.lineTo(0, 14); ctx.lineTo(8, 9); ctx.lineTo(10, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a9d70'; ctx.fillRect(-7, -4, 14, 13);
    ctx.fillStyle = '#354632'; ctx.fillRect(-5, -2, 10, 10);
    ctx.fillStyle = '#c9c69c'; ctx.beginPath(); ctx.arc(0, -8, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e7e1bb'; ctx.fillRect(2, -9, 2, 2);
    ctx.strokeStyle = 'rgba(219, 226, 174, .5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-7, 1); ctx.lineTo(0, 11); ctx.lineTo(7, 1); ctx.stroke();
    ctx.fillStyle = '#aeb88a'; ctx.fillRect(-11, -2, 3, 8); ctx.fillRect(8, -2, 3, 8);
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, targeted: boolean): void {
    const { x, y } = enemy.position;
    const radius = enemy.radius;
    const boss = enemy.tier === 'boss';
    const elite = enemy.tier === 'elite';
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = 'rgba(5, 10, 6, .48)';
    ctx.beginPath(); ctx.ellipse(1, radius * .55, radius + 7, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (targeted) {
      ctx.strokeStyle = 'rgba(218, 198, 132, .68)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(0, 3, radius + 8, radius * .62 + 4, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (boss || elite) {
      ctx.strokeStyle = boss ? 'rgba(194, 117, 77, .55)' : 'rgba(174, 158, 101, .5)';
      ctx.lineWidth = boss ? 3 : 2;
      ctx.beginPath(); ctx.arc(0, -2, radius + (boss ? 8 : 5), -.2, Math.PI * 1.8); ctx.stroke();
    }
    const body = boss ? '#493d38' : elite ? '#594a34' : enemy.definitionId === 'rotling' ? '#576c45' : '#665143';
    const highlight = boss ? '#987052' : elite ? '#9b8050' : enemy.definitionId === 'rotling' ? '#8d9d61' : '#a56e4e';
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, radius + 1, radius + (boss ? 8 : 4), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = highlight;
    ctx.beginPath(); ctx.ellipse(-1, -4, radius * .72, radius * .76, -.15, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = boss ? '#d49c69' : elite ? '#d0b479' : '#c8c18c';
    ctx.lineWidth = boss ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(-radius * .75, -radius * .55); ctx.lineTo(-radius * 1.05, -radius - (boss ? 16 : 8));
    ctx.moveTo(radius * .75, -radius * .55); ctx.lineTo(radius * 1.05, -radius - (boss ? 16 : 8));
    ctx.stroke();
    ctx.fillStyle = boss ? '#f0b77d' : '#d1dc8a';
    const eye = boss ? 4 : 3;
    ctx.fillRect(-radius * .42, -radius * .2, eye, eye);
    ctx.fillRect(radius * .22, -radius * .2, eye, eye);
    ctx.fillStyle = '#211d17'; ctx.fillRect(-radius * .42 + 1, -radius * .2 + 1, 1, 1); ctx.fillRect(radius * .22 + 1, -radius * .2 + 1, 1, 1);
    if (boss) {
      ctx.strokeStyle = 'rgba(225, 171, 111, .7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-6, 9); ctx.lineTo(0, 13); ctx.lineTo(7, 9); ctx.stroke();
    }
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
