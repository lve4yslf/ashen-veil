import { describe, expect, it } from 'vitest';
import { canOccupy, createDemoMap, getTile } from './map';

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
