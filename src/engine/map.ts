import { SeededRng } from '../core/rng';
import { getBiomeDefinition } from '../data/biomes';
import type { TileType, Vector2, WorldMap } from '../core/types';

export const TILE_SIZE = 32;
export const WORLD_WIDTH = 40;
export const WORLD_HEIGHT = 26;

/** Deterministic room map generator. Biome 1 preserves the original Phase 0 layout. */
export function createDemoMap(seed: number, biomeIndex = 1): WorldMap {
  const biome = getBiomeDefinition(biomeIndex);
  const rng = new SeededRng(biomeIndex === 1 ? seed : seed ^ (0x51ed270b + biomeIndex * 0x1f123bb5));
  const tiles: TileType[] = Array.from({ length: WORLD_WIDTH * WORLD_HEIGHT }, () => 'floor');

  const setTile = (x: number, y: number, tile: TileType): void => {
    if (x < 0 || y < 0 || x >= WORLD_WIDTH || y >= WORLD_HEIGHT) return;
    tiles[y * WORLD_WIDTH + x] = tile;
  };

  for (let x = 0; x < WORLD_WIDTH; x += 1) {
    setTile(x, 0, 'wall');
    setTile(x, WORLD_HEIGHT - 1, 'wall');
  }
  for (let y = 0; y < WORLD_HEIGHT; y += 1) {
    setTile(0, y, 'wall');
    setTile(WORLD_WIDTH - 1, y, 'wall');
  }

  if (biome.theme === 'verdant') {
    for (let i = 0; i < 78; i += 1) {
      const x = rng.int(2, WORLD_WIDTH - 3);
      const y = rng.int(2, WORLD_HEIGHT - 3);
      if (Math.abs(x - WORLD_WIDTH / 2) < 4 && Math.abs(y - WORLD_HEIGHT / 2) < 3) continue;
      if (rng.next() < 0.42) setTile(x, y, rng.next() < 0.65 ? 'moss' : 'stone');
    }
    const clusters: ReadonlyArray<ReadonlyArray<Vector2>> = [
      [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 8, y: 8 }],
      [{ x: 29, y: 6 }, { x: 30, y: 6 }, { x: 30, y: 7 }],
      [{ x: 10, y: 19 }, { x: 11, y: 19 }, { x: 11, y: 20 }],
      [{ x: 29, y: 18 }, { x: 30, y: 18 }, { x: 30, y: 19 }],
    ];
    for (const cluster of clusters) for (const point of cluster) setTile(point.x, point.y, 'wall');
  } else if (biome.theme === 'iron') {
    for (let i = 0; i < 112; i += 1) {
      const x = rng.int(2, WORLD_WIDTH - 3);
      const y = rng.int(2, WORLD_HEIGHT - 3);
      if (Math.abs(x - WORLD_WIDTH / 2) < 4 && Math.abs(y - WORLD_HEIGHT / 2) < 3) continue;
      const roll = rng.next();
      if (roll < 0.22) setTile(x, y, 'iron');
      else if (roll < 0.38) setTile(x, y, 'shale');
      else if (roll < 0.45) setTile(x, y, 'scorched');
      else if (roll < 0.52) setTile(x, y, 'stone');
    }
    const clusters: ReadonlyArray<ReadonlyArray<Vector2>> = [
      [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 8, y: 8 }, { x: 9, y: 8 }],
      [{ x: 29, y: 6 }, { x: 30, y: 6 }, { x: 30, y: 7 }],
      [{ x: 10, y: 19 }, { x: 11, y: 19 }, { x: 11, y: 20 }],
      [{ x: 29, y: 18 }, { x: 30, y: 18 }, { x: 30, y: 19 }],
    ];
    for (const cluster of clusters) for (const point of cluster) setTile(point.x, point.y, 'shale');
  } else {
    for (let i = 0; i < 150; i += 1) {
      const x = rng.int(2, WORLD_WIDTH - 3);
      const y = rng.int(2, WORLD_HEIGHT - 3);
      if (Math.abs(x - WORLD_WIDTH / 2) < 4 && Math.abs(y - WORLD_HEIGHT / 2) < 3) continue;
      const roll = rng.next();
      if (roll < 0.2) setTile(x, y, 'shallow-water');
      else if (roll < 0.29) setTile(x, y, 'deep-water');
      else if (roll < 0.39) setTile(x, y, 'bog');
      else if (roll < 0.48) setTile(x, y, 'reeds');
      else if (roll < 0.55) setTile(x, y, 'stone');
    }
    const pools: ReadonlyArray<ReadonlyArray<Vector2>> = [
      [{ x: 7, y: 7 }, { x: 8, y: 7 }, { x: 7, y: 8 }, { x: 8, y: 8 }],
      [{ x: 29, y: 6 }, { x: 30, y: 6 }, { x: 30, y: 7 }],
      [{ x: 10, y: 19 }, { x: 11, y: 19 }, { x: 11, y: 20 }],
      [{ x: 29, y: 18 }, { x: 30, y: 18 }, { x: 30, y: 19 }],
    ];
    for (const pool of pools) for (const point of pool) setTile(point.x, point.y, 'deep-water');
  }

  // Ensure spawn, primary encounter lanes and enemy staging points are always traversable.
  for (let y = 10; y <= 16; y += 1) {
    for (let x = 16; x <= 24; x += 1) setTile(x, y, 'floor');
  }
  for (const center of [{ x: 26, y: 10 }, { x: 13, y: 18 }]) {
    for (let y = center.y - 2; y <= center.y + 2; y += 1) {
      for (let x = center.x - 2; x <= center.x + 2; x += 1) setTile(x, y, 'floor');
    }
  }

  return { width: WORLD_WIDTH, height: WORLD_HEIGHT, tileSize: TILE_SIZE, tiles, biomeId: biome.id };
}

export function getTile(map: WorldMap, x: number, y: number): TileType {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 'wall';
  return map.tiles[y * map.width + x] ?? 'wall';
}

export function isWalkable(tile: TileType): boolean {
  return !['wall', 'water', 'stone', 'shale', 'deep-water'].includes(tile);
}

export function getTerrainSpeedMultiplier(tile: TileType): number {
  if (tile === 'shallow-water') return 0.78;
  if (tile === 'bog') return 0.68;
  if (tile === 'reeds') return 0.9;
  return 1;
}

/** Circle-vs-tile collision, resolved by axis in the movement system. */
export function canOccupy(map: WorldMap, position: Vector2, radius: number): boolean {
  const left = Math.floor((position.x - radius) / map.tileSize);
  const right = Math.floor((position.x + radius) / map.tileSize);
  const top = Math.floor((position.y - radius) / map.tileSize);
  const bottom = Math.floor((position.y + radius) / map.tileSize);
  for (let y = top; y <= bottom; y += 1) {
    for (let x = left; x <= right; x += 1) {
      if (!isWalkable(getTile(map, x, y))) return false;
    }
  }
  return true;
}
