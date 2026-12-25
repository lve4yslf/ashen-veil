import { describe, expect, it } from 'vitest';
import { movePlayer } from './playerMovement';
import { createDemoMap } from './map';
import type { Player } from '../core/types';

const player: Player = {
  id: 'test-player', name: 'Test', hp: 100, maxHp: 100, armor: 0, attack: 5,
  critChance: 0, critMultiplier: 1.5, resistances: { poison: 0, bleed: 0, corrosion: 0, burn: 0, stun: 0 },
  statuses: [], position: { x: 20 * 32, y: 13 * 32 }, radius: 10, speed: 100, level: 1, guarding: false,
};

describe('player movement', () => {
  it('moves at a stable speed based on delta time', () => {
    const map = createDemoMap(1);
    const next = movePlayer(player, { x: 1, y: 0 }, 0.1, map);
    expect(next.position.x).toBeCloseTo(player.position.x + 5);
    expect(next.position.y).toBe(player.position.y);
  });

  it('does not move through a wall', () => {
    const map = createDemoMap(1);
    const atBoundary = { ...player, position: { x: 1 * 32 + 11, y: 10 * 32 } };
    const next = movePlayer(atBoundary, { x: -1, y: 0 }, 0.05, map);
    expect(next.position.x).toBe(atBoundary.position.x);
  });

  it('does not move faster diagonally', () => {
    const map = createDemoMap(1);
    const diagonal = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
    const next = movePlayer(player, diagonal, 0.05, map);
    const distance = Math.hypot(next.position.x - player.position.x, next.position.y - player.position.y);
    expect(distance).toBeCloseTo(5);
  });
});
