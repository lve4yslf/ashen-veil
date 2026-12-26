import type { CameraState, CharacterId, Enemy, GameState, Vector2, ViewportSize, WorldMap } from '../core/types';
import { getTile } from '../engine/map';

export interface ActionRenderState { readonly aimDirection?: Vector2; readonly targetId?: string | null; readonly dodging?: boolean; readonly activeCombat?: boolean; readonly swing?: 'basic' | 'q' | 'e' | 'r' | 't' | null; readonly swingDirection?: Vector2; readonly swingProgress?: number; readonly characterId?: CharacterId }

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

  render(state: Readonly<GameState>, camera: CameraState, action: ActionRenderState = {}): void {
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
      if (enemy.hp > 0) this.drawEnemy(ctx, enemy, action.targetId === enemy.id || state.combat?.enemyId === enemy.id, Boolean(action.activeCombat));
    }
    this.drawPlayer(ctx, state.player.position.x, state.player.position.y, action);
    if (action.activeCombat && action.aimDirection) this.drawAimGuide(ctx, state.player.position, action.aimDirection);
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

  private drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, action: ActionRenderState): void {
    const characterId = action.characterId ?? 'ashen-vanguard';
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = COLORS.playerShadow;
    ctx.beginPath(); ctx.ellipse(1, 8, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (action.dodging) {
      ctx.strokeStyle = characterId === 'hollow-heir' ? 'rgba(181,153,227,.9)' : 'rgba(213,193,132,.82)';
      ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 3, 20, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }

    if (characterId === 'ashen-vanguard') {
      // Heavy plated shoulders, a long ash cloak and the unmistakable shield silhouette.
      ctx.fillStyle = '#38433e';
      ctx.beginPath(); ctx.moveTo(-11,-2); ctx.lineTo(-9,10); ctx.lineTo(0,15); ctx.lineTo(9,10); ctx.lineTo(11,-2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7b8980'; ctx.fillRect(-8,-6,16,15);
      ctx.fillStyle = '#a6b0a2'; ctx.fillRect(-7,-7,14,5);
      ctx.fillStyle = '#4d5c54'; ctx.fillRect(-5,-1,10,10);
      ctx.fillStyle = '#b2b7a5'; ctx.beginPath(); ctx.arc(0,-10,6,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = '#d1c69c'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-9,-3); ctx.lineTo(-13,6); ctx.lineTo(-10,12); ctx.stroke();
      ctx.fillStyle = '#87958a'; ctx.beginPath(); ctx.moveTo(9,-4); ctx.lineTo(19,-1); ctx.lineTo(18,13); ctx.lineTo(10,16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d2c39a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(14,1); ctx.lineTo(14,10); ctx.moveTo(11,5); ctx.lineTo(17,5); ctx.stroke();
    } else if (characterId === 'veilstrider') {
      // Narrow hood and twin blades for the faster duelist.
      ctx.fillStyle = '#29302b'; ctx.beginPath(); ctx.moveTo(-11,-3); ctx.lineTo(-8,10); ctx.lineTo(0,15); ctx.lineTo(8,10); ctx.lineTo(11,-3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#485247'; ctx.beginPath(); ctx.moveTo(-9,-6); ctx.lineTo(-5,-16); ctx.lineTo(5,-16); ctx.lineTo(10,-5); ctx.lineTo(6,2); ctx.lineTo(-7,2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c7b99e'; ctx.fillRect(-4,-8,8,3);
      ctx.fillStyle = '#7c8b72'; ctx.fillRect(-6,0,12,11);
      ctx.strokeStyle = '#b6c1a3'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-10,-1); ctx.lineTo(-19,9); ctx.moveTo(10,-1); ctx.lineTo(19,9); ctx.stroke();
      ctx.strokeStyle = '#e1dfc5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-19,9); ctx.lineTo(-23,17); ctx.moveTo(19,9); ctx.lineTo(23,17); ctx.stroke();
    } else if (characterId === 'thornweaver') {
      // Flowing robe, leaf mantle and a crooked staff.
      ctx.fillStyle = '#45513a'; ctx.beginPath(); ctx.moveTo(-9,-5); ctx.lineTo(-14,13); ctx.lineTo(0,17); ctx.lineTo(14,13); ctx.lineTo(9,-5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#849866'; ctx.beginPath(); ctx.moveTo(-7,-5); ctx.lineTo(0,11); ctx.lineTo(7,-5); ctx.lineTo(5,7); ctx.lineTo(-5,7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c9bd91'; ctx.beginPath(); ctx.arc(0,-10,5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#334433'; ctx.beginPath(); ctx.moveTo(-7,-12); ctx.quadraticCurveTo(0,-23,8,-12); ctx.lineTo(7,-5); ctx.lineTo(-7,-5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#aebd83'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(12,-12); ctx.lineTo(15,17); ctx.stroke();
      ctx.fillStyle = '#9fbd75'; ctx.beginPath(); ctx.ellipse(11,-13,4,7,-.5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#bfd393'; ctx.beginPath(); ctx.arc(-10,2,2.4,0,Math.PI*2); ctx.arc(9,7,2,0,Math.PI*2); ctx.fill();
    } else {
      // Pale mask, torn spectral mantle and a violet fissure at the heart.
      ctx.fillStyle = '#292631'; ctx.beginPath(); ctx.moveTo(-12,-4); ctx.lineTo(-15,10); ctx.lineTo(-3,18); ctx.lineTo(12,11); ctx.lineTo(10,-5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#706783'; ctx.beginPath(); ctx.moveTo(-9,-8); ctx.lineTo(-5,-17); ctx.lineTo(7,-17); ctx.lineTo(11,-7); ctx.lineTo(7,5); ctx.lineTo(-7,5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ddd5d8'; ctx.beginPath(); ctx.ellipse(1,-9,5,7,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#31273b'; ctx.fillRect(-2,-11,2,2); ctx.fillRect(3,-11,2,2);
      ctx.strokeStyle = 'rgba(186,157,226,.9)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0,-1); ctx.lineTo(0,10); ctx.stroke();
      ctx.fillStyle = '#b79bda'; ctx.beginPath(); ctx.arc(0,3,2.5,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(183,154,224,.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-12,4); ctx.quadraticCurveTo(-21,9,-17,17); ctx.moveTo(11,2); ctx.quadraticCurveTo(21,9,16,17); ctx.stroke();
    }

    this.drawActionEffect(ctx, action);
    const aim = action.aimDirection ?? { x: 1, y: 0 };
    ctx.strokeStyle = characterId === 'hollow-heir' ? 'rgba(190,160,235,.82)' : characterId === 'thornweaver' ? 'rgba(172,209,126,.78)' : 'rgba(226,211,163,.72)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(aim.x * 6, aim.y * 6 - 1); ctx.lineTo(aim.x * 20, aim.y * 20 - 1); ctx.stroke();
    if (characterId === 'hollow-heir' && (action.swing === 't' || action.swingProgress && action.swingProgress > .8)) {
      ctx.strokeStyle = 'rgba(194,164,240,.48)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0,0,22,0,Math.PI*2); ctx.stroke();
    }
    ctx.restore();
  }

  private drawActionEffect(ctx: CanvasRenderingContext2D, action: ActionRenderState): void {
    if (!action.swing || !action.swingDirection || (action.swingProgress ?? 0) <= 0) return;
    const progress = Math.max(0, Math.min(1, action.swingProgress ?? 0));
    const angle = Math.atan2(action.swingDirection.y, action.swingDirection.x);
    ctx.save();
    ctx.rotate(angle);
    ctx.globalAlpha = progress;
    if (action.swing === 't') {
      ctx.strokeStyle = '#c3a2ed'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 92 * (1 - progress * .18), 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,160,235,.62)'; ctx.lineWidth = 2;
      for (let index = 0; index < 8; index += 1) { const angle = index * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(angle) * 18, Math.sin(angle) * 18); ctx.lineTo(Math.cos(angle) * 80, Math.sin(angle) * 80); ctx.stroke(); }
    } else if (action.swing === 'e') {
      ctx.strokeStyle = action.characterId === 'hollow-heir' ? '#b69bdd' : '#b9c98a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 23, -1.25, 1.25); ctx.stroke();
      ctx.fillStyle = 'rgba(151,176,111,.14)';
      ctx.beginPath(); ctx.arc(0, 0, 22, -1.25, 1.25); ctx.closePath(); ctx.fill();
    } else {
      const reach = action.swing === 'r' ? 88 : action.swing === 'q' ? 58 : 43;
      const half = action.swing === 'r' ? .98 : action.swing === 'q' ? .72 : .52;
      ctx.fillStyle = action.characterId === 'hollow-heir' ? 'rgba(165,133,210,.18)' : action.characterId === 'thornweaver' ? 'rgba(143,180,103,.18)' : action.swing === 'r' ? 'rgba(204,110,62,.17)' : 'rgba(229,215,164,.13)';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, reach, -half, half); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = action.characterId === 'hollow-heir' ? '#b69bdd' : action.characterId === 'thornweaver' ? '#a3c77c' : action.swing === 'r' ? '#d08055' : '#e3d29a';
      ctx.lineWidth = action.swing === 'r' ? 4 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, reach, -half, half); ctx.stroke();
      if (action.swing === 'q') {
        ctx.strokeStyle = 'rgba(219,207,166,.72)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(10, -15); ctx.quadraticCurveTo(reach + 8, 0, 10, 15); ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, targeted: boolean, activeCombat: boolean): void {
    const { x, y } = enemy.position;
    const radius = enemy.radius;
    const boss = enemy.tier === 'boss';
    const elite = enemy.tier === 'elite';
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (enemy.actionPhase === 'telegraph' && enemy.attackDirection) {
      const direction = enemy.attackDirection;
      const center = Math.atan2(direction.y, direction.x);
      const halfArc = enemy.attackArc ?? .55;
      const range = enemy.attackRange ?? 78;
      ctx.fillStyle = `rgba(187, 71, 49, ${0.12 + Math.min(.18, (enemy.actionTimer ?? 0) * .18)})`;
      ctx.strokeStyle = 'rgba(222, 112, 78, .5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, range, center - halfArc, center + halfArc); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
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
    if (activeCombat && !boss) {
      const barWidth = radius * 2.5;
      ctx.fillStyle = 'rgba(6,9,7,.8)'; ctx.fillRect(-barWidth / 2, -radius - 19, barWidth, 3);
      ctx.fillStyle = '#b35e47'; ctx.fillRect(-barWidth / 2, -radius - 19, barWidth * Math.max(0, enemy.hp / enemy.maxHp), 3);
    }
    if (enemy.actionPhase === 'recover') {
      ctx.strokeStyle = 'rgba(199,180,127,.32)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  private drawAimGuide(ctx: CanvasRenderingContext2D, origin: Vector2, direction: Vector2): void {
    const length = 46;
    const endX = origin.x + direction.x * length;
    const endY = origin.y + direction.y * length;
    ctx.save();
    ctx.strokeStyle = 'rgba(218,199,150,.32)'; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
    ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(230,211,163,.68)';
    ctx.beginPath(); ctx.arc(endX, endY, 3, 0, Math.PI * 2); ctx.stroke();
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
