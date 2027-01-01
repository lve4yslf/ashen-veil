import type { CameraState, CharacterId, Enemy, GameState, Vector2, ViewportSize, WorldMap } from '../core/types';
import { getTile } from '../engine/map';
import { CHARACTER_SPRITE_ATLASES, getSpriteFrame, type CharacterAnimation } from './SpriteAnimator';

export interface TargetPreviewState { readonly mode: 'directional' | 'ground' | 'entity' | 'self'; readonly origin: Vector2; readonly position: Vector2; readonly direction: Vector2; readonly range: number; readonly radius: number; readonly valid: boolean }
export interface ActionRenderState { readonly aimDirection?: Vector2; readonly targetId?: string | null; readonly dodging?: boolean; readonly guarding?: boolean; readonly activeCombat?: boolean; readonly swing?: 'basic' | 'q' | 'e' | 'r' | 't' | null; readonly swingDirection?: Vector2; readonly swingProgress?: number; readonly characterId?: CharacterId; readonly animation?: CharacterAnimation; readonly animationTime?: number; readonly swingTargetPosition?: Vector2 | null; readonly targetPreview?: TargetPreviewState | null }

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

type FxSpriteKey = 'slash' | 'critical' | 'poison' | 'thorn' | 'rift' | 'dodge' | 'burn';

export class CanvasRenderer {
  private readonly context: CanvasRenderingContext2D;
  private viewport: ViewportSize = { width: 1, height: 1, pixelRatio: 1 };
  private readonly floatingNumbers: { x: number; y: number; text: string; color: string; life: number; maxLife: number; critical: boolean }[] = [];
  private readonly particles: { x: number; y: number; vx: number; vy: number; size: number; color: string; life: number; maxLife: number }[] = [];
  private readonly hitFlashes = new Map<string, number>();
  private readonly effectImages = new Map<FxSpriteKey, HTMLImageElement>();
  private readonly tileImages = new Map<string, HTMLImageElement>();
  private readonly characterAtlases = new Map<CharacterId, HTMLImageElement>();
  private readonly spriteEffects: { key: FxSpriteKey; x: number; y: number; angle: number; life: number; maxLife: number; scale: number }[] = [];
  private shakeRemaining = 0;
  private shakeDuration = 0;
  private shakeStrength = 0;
  private fxSeed = 0x51f15e;


  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('This browser does not support Canvas 2D.');
    this.context = context;
    const assets: Record<FxSpriteKey, string> = {
      slash: '/assets/effects/sword-slash.svg', critical: '/assets/effects/critical-impact.svg',
      poison: '/assets/effects/poison-cloud.svg', thorn: '/assets/effects/thorn-burst.svg',
      rift: '/assets/effects/veil-rift.svg', dodge: '/assets/effects/dodge-trail.svg', burn: '/assets/effects/burn-flare.svg',
    };
    for (const [key, path] of Object.entries(assets) as [FxSpriteKey, string][]) {
      const image = new Image(); image.src = path; this.effectImages.set(key, image);
    }
    const tileAssets: Record<string, string> = {
      'iron-wall': '/assets/biomes/iron-highlands/iron-slate.webp', 'iron-floor': '/assets/biomes/iron-highlands/iron-floor.webp',
      iron: '/assets/biomes/iron-highlands/iron-plate.webp', shale: '/assets/biomes/iron-highlands/iron-shale.webp',
      scorched: '/assets/biomes/iron-highlands/iron-scorched.webp', stone: '/assets/biomes/iron-highlands/iron-rubble.webp',
      'drowned-wall': '/assets/biomes/drowned-hollows/drowned-wall.webp', 'drowned-floor': '/assets/biomes/drowned-hollows/drowned-floor.webp',
      'drowned-stone': '/assets/biomes/drowned-hollows/drowned-stone.webp', 'drowned-bog': '/assets/biomes/drowned-hollows/bog.svg',
      'drowned-shallow-water': '/assets/biomes/drowned-hollows/shallow-water.svg', 'drowned-deep-water': '/assets/biomes/drowned-hollows/deep-water.svg',
      reeds: '/assets/biomes/drowned-hollows/reeds.svg',
      'ember-wall': '/assets/biomes/ember-crucible/wall.webp', 'ember-floor': '/assets/biomes/ember-crucible/floor.webp',
      basalt: '/assets/biomes/ember-crucible/basalt.webp', ash: '/assets/biomes/ember-crucible/ash.webp',
      'ember-crack': '/assets/biomes/ember-crucible/ember-crack.webp', lava: '/assets/biomes/ember-crucible/lava.webp', obsidian: '/assets/biomes/ember-crucible/obsidian.webp',
      'astral-wall': '/assets/biomes/shattered-firmament/wall.webp', 'astral-floor': '/assets/biomes/shattered-firmament/floor.webp',
      crystal: '/assets/biomes/shattered-firmament/crystal.webp', void: '/assets/biomes/shattered-firmament/void.webp',
      starstone: '/assets/biomes/shattered-firmament/starstone.webp', rift: '/assets/biomes/shattered-firmament/rift.webp',
      'veil-wall': '/assets/biomes/veils-heart/wall.webp', 'veil-floor': '/assets/biomes/veils-heart/floor.webp',
      veilstone: '/assets/biomes/veils-heart/veilstone.webp', corrupt: '/assets/biomes/veils-heart/corrupt.webp',
      null: '/assets/biomes/veils-heart/null.webp', prism: '/assets/biomes/veils-heart/prism.webp',
    };
    for (const [key, path] of Object.entries(tileAssets)) { const image = new Image(); image.src = path; this.tileImages.set(key, image); }
    for (const [characterId, definition] of Object.entries(CHARACTER_SPRITE_ATLASES) as [CharacterId, NonNullable<typeof CHARACTER_SPRITE_ATLASES[CharacterId]>][]) {
      const image = new Image(); image.decoding = 'async'; image.src = definition.src; this.characterAtlases.set(characterId, image);
    }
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
    const shake = this.getShakeOffset();
    ctx.translate(-Math.round(camera.x) + shake.x, -Math.round(camera.y) + shake.y);
    this.drawMap(ctx, state.map, camera, width, height);
    this.drawAmbientMarks(ctx, state.map);
    for (const enemy of state.enemies) {
      if (enemy.hp > 0) this.drawEnemy(ctx, enemy, action.targetId === enemy.id || state.combat?.enemyId === enemy.id, Boolean(action.activeCombat));
    }
    if (action.targetPreview) this.drawTargetPreview(ctx, action.targetPreview);
    this.drawPlayer(ctx, state.player.position.x, state.player.position.y, action);
    if (action.swingTargetPosition && (action.swingProgress ?? 0) > 0) this.drawPlacedSkillImpact(ctx, action.swingTargetPosition, action);
    if (action.activeCombat && action.aimDirection) this.drawAimGuide(ctx, state.player.position, action.aimDirection);
    this.drawFeedback(ctx);
    ctx.restore();
    this.drawWorldFrame(ctx, width, height);
  }

  destroy(): void {
    window.removeEventListener('resize', this.resize);
    this.floatingNumbers.length = 0;
    this.particles.length = 0;
    this.spriteEffects.length = 0;
    this.hitFlashes.clear();
    this.characterAtlases.clear();
  }

  updateEffects(deltaSeconds: number): void {
    const delta = Math.max(0, Math.min(deltaSeconds, 0.1));
    for (let index = this.floatingNumbers.length - 1; index >= 0; index -= 1) {
      const number = this.floatingNumbers[index]!;
      number.life -= delta;
      number.y -= delta * (number.critical ? 34 : 25);
      if (number.life <= 0) this.floatingNumbers.splice(index, 1);
    }
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index]!;
      particle.life -= delta;
      particle.x += particle.vx * delta; particle.y += particle.vy * delta;
      particle.vx *= Math.max(0, 1 - delta * 3); particle.vy = particle.vy * Math.max(0, 1 - delta * 3) + delta * 18;
      if (particle.life <= 0) this.particles.splice(index, 1);
    }
    for (let index = this.spriteEffects.length - 1; index >= 0; index -= 1) {
      const effect = this.spriteEffects[index]!; effect.life -= delta;
      if (effect.life <= 0) this.spriteEffects.splice(index, 1);
    }
    for (const [id, remaining] of this.hitFlashes) {
      const next = remaining - delta * 1000;
      if (next <= 0) this.hitFlashes.delete(id); else this.hitFlashes.set(id, next);
    }
    this.shakeRemaining = Math.max(0, this.shakeRemaining - delta);
  }

  showDamageNumber(enemyId: string, position: Vector2, damage: number, critical: boolean, label = ''): void {
    if (critical) this.showSkillEffect(position, 'critical', 0, 1.15);
    this.floatingNumbers.push({ x: position.x, y: position.y - 18, text: `${critical ? '✦ ' : ''}${Math.max(0, Math.floor(damage))}${label ? ` ${label}` : ''}`, color: critical ? '#ffe3a1' : '#e8dfc7', life: critical ? 0.95 : 0.78, maxLife: critical ? 0.95 : 0.78, critical });
    this.hitFlashes.set(enemyId, critical ? 145 : 90);
    this.spawnParticles(position, critical ? '#f3c87e' : '#e4dfc8', critical ? 11 : 6, critical ? 95 : 58);
    if (critical) this.triggerImpact(5.5, 0.055); else this.triggerImpact(1.7, 0.026);
  }

  showPlayerDamage(position: Vector2, damage: number, critical: boolean, label = ''): void {
    this.floatingNumbers.push({ x: position.x, y: position.y - 20, text: `−${Math.max(0, Math.floor(damage))}${label ? ` ${label}` : ''}`, color: critical ? '#ff9f88' : '#d98d78', life: 0.9, maxLife: 0.9, critical });
    this.spawnParticles(position, '#c66a55', critical ? 9 : 5, 50);
    this.triggerImpact(critical ? 5 : 2.4, 0.045);
  }

  showDodge(position: Vector2, color = '#d7c79e'): void {
    this.showSkillEffect(position, 'dodge', 0, 1.15);
    this.spawnParticles(position, color, 10, 72);
  }

  showEnemyDefeat(position: Vector2, color = '#b7c98a'): void {
    this.showSkillEffect(position, 'thorn', 0, 0.9);
    this.spawnParticles(position, color, 18, 105);
    this.floatingNumbers.push({ x: position.x, y: position.y - 25, text: '✦', color, life: 0.62, maxLife: 0.62, critical: true });
    this.triggerImpact(2.8, 0.035);
  }

  showLevelUpBanner(position: Vector2, level: number): void {
    this.spawnParticles(position, '#f3d285', 22, 118);
    this.floatingNumbers.push({ x: position.x, y: position.y - 34, text: `✦ LEVEL ${String(level).padStart(2, '0')}`, color: '#ffe5a3', life: 1.45, maxLife: 1.45, critical: true });
    this.triggerImpact(3.2, 0.04);
  }

  showSkillEffect(position: Vector2, key: FxSpriteKey, angle = 0, scale = 1): void {
    const maxLife = key === 'rift' ? 0.55 : key === 'poison' ? 0.48 : 0.28;
    this.spriteEffects.push({ key, x: position.x, y: position.y, angle, life: maxLife, maxLife, scale });
  }

  triggerImpact(strength: number, duration: number): void {
    if (duration <= this.shakeRemaining && strength <= this.shakeStrength) return;
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeDuration = Math.max(this.shakeDuration, duration);
    this.shakeRemaining = Math.max(this.shakeRemaining, duration);
  }

  private nextFxRandom(): number {
    this.fxSeed = (Math.imul(this.fxSeed ^ (this.fxSeed >>> 15), 1 | this.fxSeed) + 0x6d2b79f5) >>> 0;
    return this.fxSeed / 4294967296;
  }

  private spawnParticles(position: Vector2, color: string, count: number, speed: number): void {
    for (let index = 0; index < count; index += 1) {
      const angle = this.nextFxRandom() * Math.PI * 2;
      const velocity = speed * (0.35 + this.nextFxRandom() * 0.75);
      const life = 0.22 + this.nextFxRandom() * 0.28;
      this.particles.push({ x: position.x, y: position.y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, size: 1.2 + this.nextFxRandom() * 2.6, color, life, maxLife: life });
    }
  }

  private getShakeOffset(): Vector2 {
    if (this.shakeRemaining <= 0 || this.shakeDuration <= 0) { this.shakeStrength = 0; return { x: 0, y: 0 }; }
    const amount = this.shakeStrength * (this.shakeRemaining / this.shakeDuration);
    const phase = performance.now() * 0.055;
    return { x: Math.sin(phase) * amount, y: Math.cos(phase * 1.37) * amount * 0.72 };
  }

  private drawFeedback(ctx: CanvasRenderingContext2D): void {
    for (const effect of this.spriteEffects) {
      const image = this.effectImages.get(effect.key);
      if (!image?.complete || image.naturalWidth <= 0) continue;
      const progress = 1 - effect.life / effect.maxLife;
      const alpha = Math.min(1, effect.life / Math.min(0.1, effect.maxLife)) * (1 - progress * 0.22);
      const width = (effect.key === 'dodge' ? 112 : 92) * effect.scale * (0.72 + progress * 0.34);
      const height = (effect.key === 'dodge' ? 58 : 92) * effect.scale * (0.72 + progress * 0.34);
      ctx.save(); ctx.translate(effect.x, effect.y); ctx.rotate(effect.angle); ctx.globalAlpha = Math.max(0, alpha);
      ctx.drawImage(image, -width / 2, -height / 2, width, height); ctx.restore();
    }
    for (const particle of this.particles) {
      const alpha = Math.max(0, particle.life / particle.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.shadowColor = particle.color; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.arc(particle.x, particle.y, particle.size * (0.45 + alpha * 0.55), 0, Math.PI * 2); ctx.fill();
    }
    ctx.shadowBlur = 0;
    for (const number of this.floatingNumbers) {
      const alpha = Math.max(0, number.life / number.maxLife);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = number.critical ? 'bold 15px "IBM Plex Mono", monospace' : '600 11px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(12,13,10,.82)'; ctx.fillText(number.text, number.x + 1, number.y + 2);
      ctx.fillStyle = number.color; ctx.shadowColor = number.color; ctx.shadowBlur = number.critical ? 8 : 3;
      ctx.fillText(number.text, number.x, number.y);
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  private drawMap(ctx: CanvasRenderingContext2D, map: WorldMap, camera: CameraState, width: number, height: number): void {
    const tile = map.tileSize;
    const startX = Math.max(0, Math.floor(camera.x / tile) - 1);
    const startY = Math.max(0, Math.floor(camera.y / tile) - 1);
    const endX = Math.min(map.width, Math.ceil((camera.x + width) / tile) + 1);
    const endY = Math.min(map.height, Math.ceil((camera.y + height) / tile) + 1);
    const theme = map.biomeId ?? 'verdant-verge';
    for (let y = startY; y < endY; y += 1) {
      for (let x = startX; x < endX; x += 1) {
        const type = getTile(map, x, y);
        const px = x * tile;
        const py = y * tile;
        const variation = (x * 13 + y * 7) % 2 === 0;
        let textureKey: string | null = null;
        if (theme === 'iron-highlands') {
          textureKey = type === 'wall' ? 'iron-wall' : type === 'floor' ? 'iron-floor' : type === 'iron' ? 'iron' : type === 'shale' ? 'iron-wall' : type === 'scorched' ? 'scorched' : type === 'stone' ? 'stone' : null;
        } else if (theme === 'drowned-hollows') {
          textureKey = type === 'wall' || type === 'deep-water' ? (type === 'wall' ? 'drowned-wall' : 'drowned-deep-water')
            : type === 'floor' ? 'drowned-floor' : type === 'stone' ? 'drowned-stone' : type === 'shallow-water' ? 'drowned-shallow-water'
              : type === 'bog' ? 'drowned-bog' : type === 'reeds' ? 'reeds' : null;
        } else if (theme === 'ember-crucible') {
          textureKey = type === 'wall' ? 'ember-wall' : type === 'floor' ? 'ember-floor' : type === 'basalt' ? 'basalt'
            : type === 'ash' ? 'ash' : type === 'ember-crack' ? 'ember-crack' : type === 'lava' ? 'lava' : type === 'obsidian' ? 'obsidian' : null;
        } else if (theme === 'shattered-firmament') {
          textureKey = type === 'wall' ? 'astral-wall' : type === 'floor' ? 'astral-floor' : type === 'crystal' ? 'crystal'
            : type === 'void' ? 'void' : type === 'starstone' ? 'starstone' : type === 'rift' ? 'rift' : null;
        } else if (theme === 'veils-heart') {
          textureKey = type === 'wall' ? 'veil-wall' : type === 'floor' ? 'veil-floor' : type === 'veilstone' ? 'veilstone'
            : type === 'corrupt' ? 'corrupt' : type === 'null' ? 'null' : type === 'prism' ? 'prism' : null;
        }
        const texture = textureKey ? this.tileImages.get(textureKey) : undefined;
        if (texture?.complete && texture.naturalWidth > 0) {
          ctx.drawImage(texture, px, py, tile, tile);
          if (type === 'scorched') { ctx.fillStyle = 'rgba(210,74,31,.14)'; ctx.fillRect(px, py, tile, tile); }
          if (type === 'shallow-water') { ctx.fillStyle = 'rgba(91,150,150,.1)'; ctx.fillRect(px, py, tile, tile); }
          if (type === 'deep-water') { ctx.fillStyle = 'rgba(4,15,23,.16)'; ctx.fillRect(px, py, tile, tile); }
        } else if (type === 'wall') {
          ctx.fillStyle = theme === 'iron-highlands' ? '#292a2b' : theme === 'drowned-hollows' ? '#172b31' : theme === 'ember-crucible' ? '#30201b' : theme === 'shattered-firmament' ? '#1a1a30' : theme === 'veils-heart' ? '#171322' : COLORS.wall;
          ctx.fillRect(px, py, tile, tile);
          ctx.fillStyle = 'rgba(4, 9, 6, .24)'; ctx.fillRect(px, py + tile - 4, tile, 4);
          ctx.fillStyle = 'rgba(160, 180, 132, .07)'; ctx.fillRect(px, py, tile, 2);
        } else {
          const floorColor = theme === 'iron-highlands' ? (variation ? '#454443' : '#383a3b') : theme === 'drowned-hollows' ? (variation ? '#29454a' : '#20383f') : theme === 'ember-crucible' ? (variation ? '#44302a' : '#30211d') : theme === 'shattered-firmament' ? (variation ? '#34344d' : '#25243d') : theme === 'veils-heart' ? (variation ? '#30243c' : '#21182e') : (variation ? COLORS.floorA : COLORS.floorB);
          ctx.fillStyle = floorColor; ctx.fillRect(px, py, tile, tile);
          if (type === 'moss') {
            ctx.fillStyle = COLORS.moss; ctx.fillRect(px + 5, py + 6, 8, 4); ctx.fillRect(px + 16, py + 17, 10, 5);
            ctx.fillStyle = 'rgba(160, 181, 129, .13)'; ctx.fillRect(px + 7, py + 5, 3, 2);
          } else if (type === 'scorched') {
            ctx.strokeStyle = 'rgba(246,126,54,.72)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px + 5, py + 6); ctx.lineTo(px + 12, py + 14); ctx.lineTo(px + 10, py + 25); ctx.moveTo(px + 12, py + 14); ctx.lineTo(px + 25, py + 10); ctx.stroke();
          } else if (type === 'shallow-water' || type === 'water') {
            ctx.fillStyle = 'rgba(59,117,127,.65)'; ctx.fillRect(px, py, tile, tile);
            ctx.strokeStyle = 'rgba(164,205,194,.26)'; ctx.beginPath(); ctx.moveTo(px + 4, py + 11); ctx.quadraticCurveTo(px + 14, py + 7, px + 25, py + 12); ctx.stroke();
          } else if (type === 'deep-water') {
            ctx.fillStyle = '#142a33'; ctx.fillRect(px, py, tile, tile);
          } else if (type === 'bog') {
            ctx.fillStyle = 'rgba(62,95,57,.55)'; ctx.fillRect(px + 3, py + 6, tile - 6, tile - 12);
            ctx.fillStyle = 'rgba(171,188,117,.22)'; ctx.beginPath(); ctx.arc(px + 18, py + 17, 3, 0, Math.PI * 2); ctx.fill();
          } else if (type === 'reeds') {
            ctx.strokeStyle = 'rgba(144,166,105,.78)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(px + 10, py + 27); ctx.lineTo(px + 8, py + 7); ctx.moveTo(px + 17, py + 28); ctx.lineTo(px + 23, py + 5); ctx.stroke();
          } else if (type === 'ember-crack' || type === 'lava') {
            ctx.fillStyle = type === 'lava' ? 'rgba(255,91,25,.82)' : 'rgba(237,91,35,.45)'; ctx.fillRect(px, py, tile, tile);
            ctx.strokeStyle = 'rgba(255,193,106,.8)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(px + 4, py + 5); ctx.lineTo(px + 16, py + 13); ctx.lineTo(px + 11, py + 27); ctx.moveTo(px + 16, py + 13); ctx.lineTo(px + 27, py + 8); ctx.stroke();
          } else if (type === 'rift' || type === 'corrupt') {
            ctx.fillStyle = type === 'rift' ? 'rgba(112,75,199,.43)' : 'rgba(124,53,161,.36)'; ctx.fillRect(px, py, tile, tile);
            ctx.strokeStyle = 'rgba(194,162,255,.72)'; ctx.beginPath(); ctx.moveTo(px + 5, py + 25); ctx.lineTo(px + 14, py + 7); ctx.lineTo(px + 25, py + 20); ctx.stroke();
          } else if (type === 'ash') {
            ctx.fillStyle = 'rgba(182,151,135,.16)'; ctx.fillRect(px + 5, py + 5, 22, 22);
          } else if (type === 'void' || type === 'null') {
            ctx.fillStyle = type === 'void' ? 'rgba(8,8,22,.96)' : 'rgba(7,5,12,.98)'; ctx.fillRect(px, py, tile, tile);
            ctx.strokeStyle = type === 'void' ? 'rgba(144,125,229,.55)' : 'rgba(185,126,214,.52)'; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(px + 6, py + 25); ctx.lineTo(px + 15, py + 5); ctx.lineTo(px + 25, py + 23); ctx.stroke();
          } else if (type === 'crystal' || type === 'prism') {
            ctx.fillStyle = type === 'crystal' ? 'rgba(132,151,220,.52)' : 'rgba(177,127,212,.48)';
            ctx.beginPath(); ctx.moveTo(px + 16, py + 3); ctx.lineTo(px + 26, py + 14); ctx.lineTo(px + 19, py + 28); ctx.lineTo(px + 9, py + 22); ctx.lineTo(px + 7, py + 11); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(222,218,255,.62)'; ctx.stroke();
          } else if (type === 'iron' || type === 'shale' || type === 'basalt' || type === 'obsidian' || type === 'veilstone' || type === 'starstone') {
            ctx.fillStyle = type === 'iron' ? '#6d6255' : '#4b4d4c'; ctx.fillRect(px + 3, py + 4, 26, 24);
            ctx.strokeStyle = 'rgba(220,169,103,.24)'; ctx.strokeRect(px + 5, py + 6, 22, 20);
          } else if (type === 'stone') {
            ctx.fillStyle = COLORS.stone; ctx.fillRect(px + 4, py + 5, 23, 20);
            ctx.fillStyle = 'rgba(13, 20, 14, .34)'; ctx.fillRect(px + 6, py + 22, 21, 3);
            ctx.fillStyle = 'rgba(214, 216, 183, .1)'; ctx.fillRect(px + 7, py + 7, 8, 2);
          }
          const grain = (x * 17 + y * 31) % 7;
          const grainColor = theme === 'drowned-hollows' ? 'rgba(160,207,194,.05)' : theme === 'iron-highlands' ? 'rgba(227,174,117,.045)' : theme === 'ember-crucible' ? 'rgba(248,135,68,.06)' : theme === 'shattered-firmament' ? 'rgba(175,160,255,.055)' : theme === 'veils-heart' ? 'rgba(185,139,235,.06)' : 'rgba(190, 199, 147, .045)';
          ctx.fillStyle = grain < 3 ? grainColor : 'rgba(5, 10, 6, .04)';
          ctx.fillRect(px + 4 + grain * 2, py + 8 + (grain % 3) * 5, 2 + (grain % 2), 1);
        }
        if (type !== 'wall' && type !== 'deep-water' && type !== 'lava' && type !== 'void' && type !== 'null') { ctx.strokeStyle = theme === 'drowned-hollows' ? 'rgba(7,21,25,.13)' : theme === 'iron-highlands' ? 'rgba(12,13,15,.18)' : theme === 'ember-crucible' ? 'rgba(40,12,8,.28)' : theme === 'shattered-firmament' || theme === 'veils-heart' ? 'rgba(7,5,21,.23)' : COLORS.grid; ctx.strokeRect(px + .5, py + .5, tile - 1, tile - 1); }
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
        if (map.biomeId === 'iron-highlands') {
          if (code === 0) { ctx.fillStyle = 'rgba(255,151,74,.36)'; ctx.fillRect(px, py, 2, 2); ctx.fillStyle = 'rgba(255,204,135,.18)'; ctx.fillRect(px - 2, py + 2, 1, 1); }
          else if (code === 1) { ctx.strokeStyle = 'rgba(196,171,140,.16)'; ctx.beginPath(); ctx.moveTo(px - 4, py + 3); ctx.lineTo(px + 5, py - 2); ctx.stroke(); }
          else { ctx.fillStyle = 'rgba(184,148,108,.09)'; ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill(); }
        } else if (map.biomeId === 'drowned-hollows') {
          if (code === 0) { ctx.strokeStyle = 'rgba(145,196,190,.23)'; ctx.beginPath(); ctx.ellipse(px, py, 5, 2, -.2, 0, Math.PI * 2); ctx.stroke(); }
          else if (code === 1) { ctx.fillStyle = 'rgba(169,207,184,.22)'; ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.fillStyle = 'rgba(92,133,124,.15)'; ctx.fillRect(px, py, 2, 3); }
        } else if (map.biomeId === 'ember-crucible') {
          if (code === 0) { ctx.fillStyle = 'rgba(255,139,66,.35)'; ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill(); }
          else if (code === 1) { ctx.strokeStyle = 'rgba(255,174,109,.18)'; ctx.beginPath(); ctx.moveTo(px - 4, py + 2); ctx.lineTo(px + 5, py - 3); ctx.stroke(); }
          else { ctx.fillStyle = 'rgba(184,111,91,.13)'; ctx.fillRect(px, py, 3, 2); }
        } else if (map.biomeId === 'shattered-firmament') {
          if (code === 0) { ctx.fillStyle = 'rgba(175,158,255,.3)'; ctx.fillRect(px, py, 2, 2); }
          else if (code === 1) { ctx.strokeStyle = 'rgba(173,165,241,.22)'; ctx.beginPath(); ctx.moveTo(px - 3, py + 3); ctx.lineTo(px + 4, py - 3); ctx.stroke(); }
          else { ctx.fillStyle = 'rgba(98,112,190,.16)'; ctx.beginPath(); ctx.arc(px, py, 2, 0, Math.PI * 2); ctx.fill(); }
        } else if (map.biomeId === 'veils-heart') {
          if (code === 0) { ctx.fillStyle = 'rgba(205,154,255,.28)'; ctx.beginPath(); ctx.arc(px, py, 2.5, 0, Math.PI * 2); ctx.fill(); }
          else if (code === 1) { ctx.strokeStyle = 'rgba(183,146,227,.22)'; ctx.beginPath(); ctx.moveTo(px - 3, py - 3); ctx.lineTo(px + 4, py + 3); ctx.stroke(); }
          else { ctx.fillStyle = 'rgba(110,67,150,.17)'; ctx.fillRect(px, py, 2, 3); }
        } else if (code === 0) {
          ctx.fillStyle = 'rgba(146, 170, 102, .18)'; ctx.beginPath(); ctx.ellipse(px, py, 6, 2, -.55, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(193, 207, 146, .16)'; ctx.fillRect(px - 1, py - 3, 1, 4);
        } else if (code === 1) {
          ctx.fillStyle = 'rgba(165, 181, 112, .2)'; ctx.beginPath(); ctx.arc(px, py, 2 + (x % 2), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(212, 217, 154, .35)'; ctx.fillRect(px - 1, py - 1, 2, 1);
        } else {
          ctx.fillStyle = 'rgba(194, 207, 153, .11)'; ctx.fillRect(px, py, 2, 2); ctx.fillStyle = 'rgba(194, 207, 153, .07)'; ctx.fillRect(px + 3, py + 2, 1, 1);
        }
      }
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, action: ActionRenderState): void {
    const characterId = action.characterId ?? 'ashen-vanguard';
    const animation = action.animation ?? 'idle';
    const animationTime = action.animationTime ?? 0;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.fillStyle = COLORS.playerShadow;
    ctx.beginPath(); ctx.ellipse(1, 8, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    if (action.dodging) {
      ctx.strokeStyle = characterId === 'hollow-heir' ? 'rgba(181,153,227,.9)' : 'rgba(213,193,132,.82)';
      ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 3, 20, 14, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (action.guarding) {
      ctx.fillStyle = 'rgba(195, 206, 138, .12)';
      ctx.strokeStyle = 'rgba(218, 205, 138, .85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    const atlasDefinition = CHARACTER_SPRITE_ATLASES[characterId];
    const atlasImage = this.characterAtlases.get(characterId);
    if (atlasDefinition && atlasImage?.complete && atlasImage.naturalWidth > 0) {
      const frame = getSpriteFrame(atlasDefinition, animation, animationTime, action.aimDirection ?? { x: 0, y: 1 });
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.translate(0, animation === 'walk' ? Math.sin(animationTime * 13) * 1.5 : animation === 'idle' ? Math.sin(animationTime * 2.4) * .6 : 0);
      if (frame.flipX) ctx.scale(-1, 1);
      ctx.drawImage(atlasImage, frame.sx, frame.sy, frame.sw, frame.sh, -atlasDefinition.width / 2, -atlasDefinition.height + 13, atlasDefinition.width, atlasDefinition.height);
      ctx.restore();
      this.drawActionEffect(ctx, action);
      if (action.swing === 't' && (action.swingProgress ?? 0) > .8) {
        ctx.strokeStyle = 'rgba(194,164,240,.48)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Procedural animated fallback remains available for characters without a dedicated atlas.
    const bob = animation === 'walk' ? Math.sin(animationTime * 12) * 2.2 : animation === 'idle' ? Math.sin(animationTime * 2.4) * 0.8 : 0;
    ctx.translate(0, bob);
    if (animation === 'attack' || animation === 'skill') ctx.rotate(Math.sin((action.swingProgress ?? 0.5) * Math.PI) * 0.08);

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
    const character = action.characterId ?? 'ashen-vanguard';
    const angle = Math.atan2(action.swingDirection.y, action.swingDirection.x);
    const palette: Record<CharacterId, string> = {
      'ashen-vanguard': '#dfbd77', veilstrider: '#aa8adf', thornweaver: '#a4c978', 'hollow-heir': '#b79be8',
    };
    const accent = palette[character];
    ctx.save();
    ctx.rotate(angle);
    ctx.globalAlpha = Math.sin(progress * Math.PI) * .95;
    if (action.swing === 't') {
      ctx.strokeStyle = '#c3a2ed'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 92 + (1 - progress) * 20, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,160,235,.62)'; ctx.lineWidth = 2;
      for (let index = 0; index < 10; index += 1) { const ray = index * Math.PI / 5; ctx.beginPath(); ctx.moveTo(Math.cos(ray) * 18, Math.sin(ray) * 18); ctx.lineTo(Math.cos(ray) * 100, Math.sin(ray) * 100); ctx.stroke(); }
    } else if (action.swing === 'e') {
      if (character === 'ashen-vanguard') {
        ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 26, -1.2, 1.2); ctx.stroke();
        ctx.strokeStyle = 'rgba(230,211,163,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 32, -1.1, 1.1); ctx.stroke();
      } else if (character === 'veilstrider') {
        ctx.strokeStyle = accent; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 48, -1.15, -.12); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 48, .12, 1.15); ctx.stroke();
      } else if (character === 'thornweaver') {
        ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
        for (let index = 0; index < 8; index += 1) { const ray = index * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(ray) * 50, Math.sin(ray) * 50); ctx.lineTo(Math.cos(ray) * 82, Math.sin(ray) * 82); ctx.stroke(); }
      } else {
        ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 45, -.9, 2.4); ctx.stroke();
        ctx.strokeStyle = 'rgba(188,157,235,.5)'; ctx.beginPath(); ctx.arc(0, 0, 58, 0, Math.PI * 1.6); ctx.stroke();
      }
    } else if (action.swing === 'r') {
      const reach = character === 'thornweaver' ? 98 : character === 'hollow-heir' ? 106 : 88;
      if (character === 'thornweaver') {
        ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, reach * (0.8 + progress * .2), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(145,188,90,.13)'; ctx.beginPath(); ctx.arc(0, 0, reach, 0, Math.PI * 2); ctx.fill();
      } else if (character === 'hollow-heir') {
        ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, reach, -2.35, 2.35); ctx.stroke();
        ctx.strokeStyle = 'rgba(188,157,235,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, reach * .72, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = character === 'veilstrider' ? 'rgba(160,126,221,.13)' : 'rgba(204,110,62,.17)';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, reach, -.98, .98); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, reach, -.98, .98); ctx.stroke();
        if (character === 'veilstrider') { ctx.beginPath(); ctx.arc(0, 0, reach * .72, -.8, .8); ctx.stroke(); }
      }
    } else {
      const reach = action.swing === 'q' ? (character === 'veilstrider' ? 84 : 58) : 43;
      ctx.strokeStyle = accent; ctx.lineWidth = action.swing === 'q' ? 4 : 3; ctx.lineCap = 'round';
      ctx.beginPath();
      if (character === 'thornweaver' && action.swing === 'q') {
        ctx.moveTo(8, 0); ctx.lineTo(reach + 95, 0); ctx.stroke();
        for (let index = 0; index < 5; index += 1) { const px = 24 + index * 22; ctx.beginPath(); ctx.moveTo(px, -6); ctx.lineTo(px + 9, -12); ctx.moveTo(px, 6); ctx.lineTo(px + 9, 12); ctx.stroke(); }
      } else if (character === 'hollow-heir' && action.swing === 'q') {
        ctx.moveTo(8, 0); ctx.lineTo(reach + 105, 0); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(reach * .5, -11); ctx.lineTo(reach + 35, 0); ctx.lineTo(reach * .5, 11); ctx.stroke();
      } else {
        ctx.arc(0, 0, reach, -.7, .7); ctx.stroke();
        if (character === 'veilstrider') { ctx.beginPath(); ctx.arc(0, 0, reach * .75, -.85, .35); ctx.stroke(); }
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
      ctx.fillStyle = `rgba(198, 74, 49, ${0.14 + Math.min(.22, (enemy.actionTimer ?? 0) * .2)})`;
      ctx.strokeStyle = 'rgba(240, 128, 86, .78)'; ctx.lineWidth = 1.8;
      if (enemy.attackShape === 'circle') {
        ctx.beginPath(); ctx.arc(0, 0, range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,186,128,.38)'; ctx.beginPath(); ctx.arc(0, 0, range * .68, 0, Math.PI * 2); ctx.stroke();
      } else if (enemy.attackShape === 'line') {
        ctx.save(); ctx.rotate(center); ctx.fillRect(0, -7, range, 14); ctx.strokeRect(0, -7, range, 14); ctx.restore();
      } else {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, range, center - halfArc, center + halfArc); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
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
    const enemyColors: Record<string, { body: string; highlight: string; eye: string }> = {
      slagboundSentry: { body: '#3f4141', highlight: '#8c7457', eye: '#ffb45e' }, shardwingHarrier: { body: '#4b4540', highlight: '#b08a5d', eye: '#ffd08a' }, giltveinBrute: { body: '#514538', highlight: '#b59455', eye: '#ffce76' },
      ferrumRavager: { body: '#383b3c', highlight: '#99714d', eye: '#ff9758' }, ironColossus: { body: '#292e30', highlight: '#a15f39', eye: '#ff8a42' },
      drownedAcolyte: { body: '#34474a', highlight: '#6f9690', eye: '#a9d8cb' }, mireling: { body: '#33473b', highlight: '#77936b', eye: '#d4dc8b' }, wispEel: { body: '#27424a', highlight: '#75a6a6', eye: '#b1eee1' },
      chapelDredger: { body: '#2b3a40', highlight: '#6d8181', eye: '#b5c6b8' }, bellBelow: { body: '#202e37', highlight: '#627f8b', eye: '#c5c4f3' },
      ashwroughtReaver: { body: '#47302a', highlight: '#b65e36', eye: '#ffc078' }, cinderHound: { body: '#532820', highlight: '#d16b37', eye: '#ffd078' }, emberOracle: { body: '#45312a', highlight: '#b87546', eye: '#ffb66b' }, furnaceMarshal: { body: '#362421', highlight: '#b85b39', eye: '#ffc06a' }, pyreheartMonarch: { body: '#331d1b', highlight: '#dd673b', eye: '#fff0a8' },
      starboundLancer: { body: '#30334f', highlight: '#8b8fd0', eye: '#d9dcff' }, prismMimic: { body: '#36354e', highlight: '#8d7ed1', eye: '#c7f2ff' }, voidMoth: { body: '#24243d', highlight: '#7066b6', eye: '#d8c7ff' }, astralHarvester: { body: '#28243f', highlight: '#8e78cf', eye: '#e2d3ff' }, astralRegent: { body: '#1f2039', highlight: '#a38bdc', eye: '#f1e6ff' },
      veilSentinel: { body: '#242131', highlight: '#77608d', eye: '#e0c6ff' }, echoWraith: { body: '#29233b', highlight: '#8b70b2', eye: '#bfe6ff' }, nullDevourer: { body: '#1b1729', highlight: '#665178', eye: '#e5aaff' }, fracturedHerald: { body: '#211a32', highlight: '#a078bd', eye: '#e7c5ff' }, unwrittenKing: { body: '#15111f', highlight: '#9d79c6', eye: '#f3d4ff' },
    };
    const palette = enemyColors[enemy.definitionId];
    const body = palette?.body ?? (boss ? '#493d38' : elite ? '#594a34' : enemy.definitionId === 'rotling' ? '#576c45' : '#665143');
    const highlight = palette?.highlight ?? (boss ? '#987052' : elite ? '#9b8050' : enemy.definitionId === 'rotling' ? '#8d9d61' : '#a56e4e');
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
    ctx.fillStyle = palette?.eye ?? (boss ? '#f0b77d' : '#d1dc8a');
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
    if (enemy.statuses.length > 0) {
      const statusColors: Record<string, string> = { poison: '#89c76a', bleed: '#d96b62', burn: '#e89b4f', corrosion: '#b088df', stun: '#ebd27a' };
      const dotGap = 7;
      const startX = -((enemy.statuses.length - 1) * dotGap) / 2;
      const dotY = boss ? -radius - 26 : -radius - 25;
      for (let idx = 0; idx < enemy.statuses.length; idx += 1) {
        const status = enemy.statuses[idx]!;
        ctx.fillStyle = 'rgba(8,10,8,.85)';
        ctx.beginPath(); ctx.arc(startX + idx * dotGap, dotY, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = statusColors[status.id] ?? '#d9d1b8';
        ctx.beginPath(); ctx.arc(startX + idx * dotGap, dotY, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (enemy.actionPhase === 'recover') {
      ctx.strokeStyle = 'rgba(199,180,127,.32)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(0, 0, radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    const flash = this.hitFlashes.get(enemy.id) ?? 0;
    if (flash > 0) {
      ctx.globalAlpha = Math.min(0.7, flash / 145);
      ctx.fillStyle = '#fff4dc';
      ctx.beginPath(); ctx.ellipse(0, 0, radius + 1, radius + (boss ? 8 : 4), 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private drawPlacedSkillImpact(ctx: CanvasRenderingContext2D, position: Vector2, action: ActionRenderState): void {
    const character = action.characterId ?? 'ashen-vanguard';
    const palette: Record<CharacterId, string> = { 'ashen-vanguard': '#dfbd77', veilstrider: '#aa8adf', thornweaver: '#a4c978', 'hollow-heir': '#b79be8' };
    const progress = Math.max(0, Math.min(1, action.swingProgress ?? 0));
    const radius = (action.swing === 't' ? 116 : action.swing === 'r' ? 90 : 68) * (0.72 + (1 - progress) * .28);
    ctx.save();
    ctx.globalAlpha = Math.sin(progress * Math.PI) * .82;
    ctx.strokeStyle = palette[character]; ctx.lineWidth = action.swing === 't' ? 4 : 2.5;
    ctx.fillStyle = character === 'thornweaver' ? 'rgba(126,169,82,.12)' : character === 'hollow-heir' ? 'rgba(155,119,202,.13)' : 'rgba(204,173,103,.1)';
    ctx.beginPath(); ctx.arc(position.x, position.y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.globalAlpha *= .65; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(position.x, position.y, radius * .62, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  private drawTargetPreview(ctx: CanvasRenderingContext2D, preview: TargetPreviewState): void {
    ctx.save();
    const color = preview.valid ? 'rgba(164,205,127,.88)' : 'rgba(220,101,78,.9)';
    const fill = preview.valid ? 'rgba(120,176,91,.14)' : 'rgba(190,70,57,.16)';
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = color;
    ctx.fillStyle = fill;
    if (preview.mode === 'ground') {
      ctx.globalAlpha = .35;
      ctx.beginPath(); ctx.arc(preview.origin.x, preview.origin.y, preview.range, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(preview.position.x, preview.position.y, preview.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = .55;
      ctx.beginPath(); ctx.arc(preview.position.x, preview.position.y, Math.max(5, preview.radius * .56), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.moveTo(preview.position.x - 8, preview.position.y); ctx.lineTo(preview.position.x + 8, preview.position.y); ctx.moveTo(preview.position.x, preview.position.y - 8); ctx.lineTo(preview.position.x, preview.position.y + 8); ctx.stroke();
    } else if (preview.mode === 'directional') {
      const end = { x: preview.origin.x + preview.direction.x * preview.range, y: preview.origin.y + preview.direction.y * preview.range };
      ctx.lineWidth = Math.max(8, preview.radius * 2);
      ctx.globalAlpha = .18;
      ctx.beginPath(); ctx.moveTo(preview.origin.x, preview.origin.y); ctx.lineTo(end.x, end.y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.setLineDash([]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(end.x, end.y, Math.max(8, preview.radius), 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(preview.origin.x, preview.origin.y); ctx.lineTo(end.x, end.y); ctx.stroke();
    } else if (preview.mode === 'self') {
      ctx.setLineDash([]); ctx.beginPath(); ctx.arc(preview.origin.x, preview.origin.y, preview.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.setLineDash([]); ctx.beginPath(); ctx.arc(preview.position.x, preview.position.y, preview.radius + 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(preview.position.x, preview.position.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.setLineDash([]);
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
