import type { CharacterId, Vector2 } from '../core/types';

export type CharacterAnimation = 'idle' | 'walk' | 'attack' | 'skill' | 'dodge' | 'hurt' | 'death';

export interface SpriteAtlasDefinition {
  readonly src: string;
  readonly columns: number;
  readonly rows: number;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly layout: 'directional' | 'animation';
  readonly width: number;
  readonly height: number;
  readonly frameRates: Readonly<Record<CharacterAnimation, number>>;
}

export interface SpriteFrame {
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
  readonly column: number;
  readonly row: number;
  readonly flipX: boolean;
}

export const CHARACTER_SPRITE_ATLASES: Partial<Record<CharacterId, SpriteAtlasDefinition>> = {
  'ashen-vanguard': {
    src: '/assets/characters/sprites/ashen-vanguard-atlas.webp', columns: 4, rows: 4,
    frameWidth: 384, frameHeight: 256, layout: 'directional', width: 66, height: 76,
    frameRates: { idle: 2.2, walk: 8.5, attack: 13, skill: 12, dodge: 16, hurt: 5, death: 0 },
  },
  veilstrider: {
    src: '/assets/characters/sprites/veilstrider-atlas.webp', columns: 4, rows: 4,
    frameWidth: 384, frameHeight: 256, layout: 'directional', width: 66, height: 76,
    frameRates: { idle: 2.4, walk: 10, attack: 15, skill: 14, dodge: 18, hurt: 6, death: 0 },
  },
  thornweaver: {
    src: '/assets/characters/sprites/thornweaver-atlas.webp', columns: 4, rows: 4,
    frameWidth: 313.5, frameHeight: 313.5, layout: 'animation', width: 68, height: 76,
    frameRates: { idle: 2, walk: 7.5, attack: 10, skill: 12, dodge: 14, hurt: 5, death: 0 },
  },
  'hollow-heir': {
    src: '/assets/characters/sprites/hollow-heir-atlas.svg', columns: 4, rows: 4,
    frameWidth: 128, frameHeight: 128, layout: 'animation', width: 68, height: 78,
    frameRates: { idle: 2.4, walk: 8, attack: 11, skill: 13, dodge: 15, hurt: 5, death: 0 },
  },
};

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

export function getAnimationColumn(animation: CharacterAnimation, elapsedSeconds: number, rate: number, frameCount = 4): number {
  if (frameCount <= 1) return 0;
  if (animation === 'death') return frameCount - 1;
  const phase = Math.max(0, elapsedSeconds) * Math.max(0, rate);
  if (animation === 'idle') return Math.floor(phase) % Math.min(2, frameCount);
  return Math.floor(phase) % frameCount;
}

export function getDirectionalRow(direction: Vector2): { row: number; flipX: boolean } {
  if (Math.abs(direction.x) > Math.abs(direction.y)) return { row: direction.x > 0 ? 3 : 2, flipX: false };
  return { row: direction.y < 0 ? 1 : 0, flipX: false };
}

export function getSpriteFrame(
  definition: SpriteAtlasDefinition,
  animation: CharacterAnimation,
  elapsedSeconds: number,
  facing: Vector2,
): SpriteFrame {
  const column = clamp(getAnimationColumn(animation, elapsedSeconds, definition.frameRates[animation], definition.columns), 0, definition.columns - 1);
  const directional = getDirectionalRow(facing);
  const animationRows: Record<CharacterAnimation, number> = { idle: 0, walk: 1, attack: 2, skill: 3, dodge: 1, hurt: 2, death: 3 };
  const row = definition.layout === 'directional' ? directional.row : animationRows[animation];
  return {
    sx: column * definition.frameWidth + 1,
    sy: row * definition.frameHeight + 1,
    sw: Math.max(1, definition.frameWidth - 2),
    sh: Math.max(1, definition.frameHeight - 2),
    column,
    row,
    flipX: definition.layout === 'directional' ? directional.flipX : facing.x < -0.05,
  };
}
