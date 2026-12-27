import { describe, expect, it } from 'vitest';
import { canOccupy, createDemoMap, getTile, getTerrainSpeedMultiplier, isWalkable } from './map';

describe('demo map', () => {
  it('creates the same tile layout for the same seed', () => {
    const first = createDemoMap(123456);
    const second = createDemoMap(123456);
    expect(first.tiles).toEqual(second.tiles);
  });

  it('keeps the room boundary blocked', () => {
    const map = createDemoMap(42);
    expect(getTile(map, 0, 5)).toBe('wall');
    expect(getTile(map, map.width - 1, 5)).toBe('wall');
    expect(getTile(map, 5, 0)).toBe('wall');
    expect(getTile(map, 5, map.height - 1)).toBe('wall');
  });

  it('allows the spawn area and blocks walls and stone obstacles', () => {
    const map = createDemoMap(42);
    const center = { x: map.width * map.tileSize / 2, y: map.height * map.tileSize / 2 };
    expect(canOccupy(map, center, 10)).toBe(true);
    expect(canOccupy(map, { x: 8, y: 8 }, 10)).toBe(false);
    const stoneIndex = map.tiles.findIndex((tile) => tile === 'stone');
    expect(stoneIndex).toBeGreaterThanOrEqual(0);
    const stoneX = (stoneIndex % map.width) * map.tileSize + map.tileSize / 2;
    const stoneY = Math.floor(stoneIndex / map.width) * map.tileSize + map.tileSize / 2;
    expect(canOccupy(map, { x: stoneX, y: stoneY }, 3)).toBe(false);
  });
});


describe('biome map generation', () => {
  it('generates deterministic maps with biome-specific tile vocabularies', () => {
    const ironA = createDemoMap(8821, 2);
    const ironB = createDemoMap(8821, 2);
    const drowned = createDemoMap(8821, 3);
    expect(ironA.biomeId).toBe('iron-highlands');
    expect(ironA.tiles).toEqual(ironB.tiles);
    expect(ironA.tiles).toContain('iron');
    expect(ironA.tiles).toContain('scorched');
    expect(drowned.biomeId).toBe('drowned-hollows');
    expect(drowned.tiles).toContain('shallow-water');
    expect(drowned.tiles).toContain('deep-water');
    expect(drowned.tiles).toContain('bog');
  });

  it('keeps all player and enemy staging areas walkable in the expanded biomes', () => {
    for (const biomeIndex of [2, 3, 4, 5, 6]) {
      const map = createDemoMap(711 + biomeIndex, biomeIndex);
      const staging = [
        { x: map.width * map.tileSize / 2, y: map.height * map.tileSize / 2 },
        { x: map.width * map.tileSize / 2 + 190, y: map.height * map.tileSize / 2 - 90 },
        { x: map.width * map.tileSize / 2 - 210, y: map.height * map.tileSize / 2 + 110 },
      ];
      for (const point of staging) expect(canOccupy(map, point, 12)).toBe(true);
    }
  });

  it('blocks deep water, magma and void while slowing unstable terrain', () => {
    expect(isWalkable('deep-water')).toBe(false);
    expect(isWalkable('shale')).toBe(false);
    expect(isWalkable('shallow-water')).toBe(true);
    expect(isWalkable('lava')).toBe(false);
    expect(isWalkable('void')).toBe(false);
    expect(isWalkable('null')).toBe(false);
    expect(getTerrainSpeedMultiplier('bog')).toBeLessThan(getTerrainSpeedMultiplier('floor'));
    expect(getTerrainSpeedMultiplier('ash')).toBeLessThan(getTerrainSpeedMultiplier('floor'));
    expect(getTerrainSpeedMultiplier('corrupt')).toBeLessThan(getTerrainSpeedMultiplier('floor'));
  });
});


describe('final frontier maps', () => {
  it('generates deterministic maps with distinct Ember, Astral and Veil tile families', () => {
    const emberA = createDemoMap(16004, 4); const emberB = createDemoMap(16004, 4);
    const astral = createDemoMap(16005, 5); const veil = createDemoMap(16006, 6);
    expect(emberA.tiles).toEqual(emberB.tiles);
    expect(emberA.biomeId).toBe('ember-crucible'); expect(emberA.tiles).toContain('ember-crack');
    expect(astral.biomeId).toBe('shattered-firmament'); expect(astral.tiles).toContain('rift');
    expect(veil.biomeId).toBe('veils-heart'); expect(veil.tiles).toContain('corrupt');
  });
});

describe('expanded map connectivity', () => {
  const hasWalkableRoute = (map: ReturnType<typeof createDemoMap>, target: { x: number; y: number }): boolean => {
    const queue = [{ x: 20, y: 13 }];
    const visited = new Set(['20,13']);
    for (let index = 0; index < queue.length; index += 1) {
      const current = queue[index]!;
      if (current.x === target.x && current.y === target.y) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = current.x + dx; const y = current.y + dy; const key = `${x},${y}`;
        if (x <= 0 || y <= 0 || x >= map.width - 1 || y >= map.height - 1 || visited.has(key) || !isWalkable(getTile(map, x, y))) continue;
        visited.add(key); queue.push({ x, y });
      }
    }
    return false;
  };

  it('keeps paths from player spawn to both encounter staging areas over a seed sample', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      for (const biomeIndex of [2, 3, 4, 5, 6]) {
        const map = createDemoMap(seed, biomeIndex);
        expect(hasWalkableRoute(map, { x: 26, y: 10 })).toBe(true);
        expect(hasWalkableRoute(map, { x: 13, y: 18 })).toBe(true);
      }
    }
  });
});
