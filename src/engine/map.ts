import { SeededRng } from '../core/rng';
import type { TileType, Vector2, WorldMap } from '../core/types';

export const TILE_SIZE = 32;
export const WORLD_WIDTH = 40;
export const WORLD_HEIGHT = 26;

export function createDemoMap(seed: number): WorldMap {
  const rng = new SeededRng(seed ^ 0x51ed270b);
  const tiles: TileType[] = Array.from({ length: WORLD_WIDTH * WORLD_HEIGHT }, () => 'floor');

  const setTile = (x: number, y: number, tile: TileType): void => {
    if (x < 0 || y < 0 || x >= WORLD_WIDTH || y >= WORLD_HEIGHT) return;
    tiles[y * WORLD_WIDTH + x] = tile;
  };

  // Room boundary.
  for (let x = 0; x < WORLD_WIDTH; x += 1) {
    setTile(x, 0, 'wall');
    setTile(x, WORLD_HEIGHT - 1, 'wall');
  }
  for (let y = 0; y < WORLD_HEIGHT; y += 1) {
    setTile(0, y, 'wall');
    setTile(WORLD_WIDTH - 1, y, 'wall');
  }

  // Decorative patches and collision props. The center corridor is left open.
  for (let i = 0; i < 78; i += 1) {
    const x = rng.int(2, WORLD_WIDTH - 3);
    const y = rng.int(2, WORLD_HEIGHT - 3);
    if (Math.abs(x - WORLD_WIDTH / 2) < 4 && Math.abs(y - WORLD_HEIGHT / 2) < 3) continue;
    if (rng.next() < 0.42) {
      setTile(x, y, rng.next() < 0.65 ? 'moss' : 'stone');
    }
  }

  // Deliberate small obstacle clusters create paths without sealing the room.
  const clusters: ReadonlyArray<ReadonlyArray<Vector2>> = [
    [{ x: 8, y: 7 }, { x: 9, y: 7 }, { x: 8, y: 8 }],
    [{ x: 29, y: 6 }, { x: 30, y: 6 }, { x: 30, y: 7 }],
    [{ x: 10, y: 19 }, { x: 11, y: 19 }, { x: 11, y: 20 }],
    [{ x: 29, y: 18 }, { x: 30, y: 18 }, { x: 30, y: 19 }],
  ];
  for (const cluster of clusters) {
    for (const point of cluster) setTile(point.x, point.y, 'wall');
  }

  // Keep spawn and sentinel locations reachable and unblocked.
  for (let y = 11; y <= 15; y += 1) {
    for (let x = 17; x <= 23; x += 1) setTile(x, y, 'floor');
  }
  for (const center of [{ x: 26, y: 10 }, { x: 13, y: 18 }]) {
    for (let y = center.y - 1; y <= center.y + 1; y += 1) {
      for (let x = center.x - 1; x <= center.x + 1; x += 1) setTile(x, y, 'floor');
    }
  }

  return { width: WORLD_WIDTH, height: WORLD_HEIGHT, tileSize: TILE_SIZE, tiles };
}

export function getTile(map: WorldMap, x: number, y: number): TileType {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return 'wall';
  return map.tiles[y * map.width + x] ?? 'wall';
}

export function isWalkable(tile: TileType): boolean {
  return tile !== 'wall' && tile !== 'water' && tile !== 'stone';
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
