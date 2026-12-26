import { describe, expect, it } from 'vitest';
import { generateRoomGraph, getAvailableRooms, validateRoomGraph } from './roomGraph';

describe('room graph generation', () => {
  it('creates a valid 7–8-node graph with a route to the boss', () => {
    const sizes = new Set<number>();
    let foundEvent = false;
    for (let seed = 1; seed <= 100; seed += 1) {
      const rooms = generateRoomGraph(seed);
      sizes.add(rooms.length);
      foundEvent ||= rooms.some((room) => room.type === 'event');
      expect(rooms.length).toBeGreaterThanOrEqual(7);
      expect(rooms.length).toBeLessThanOrEqual(8);
      expect(validateRoomGraph(rooms).valid).toBe(true);
      expect(rooms.find((room) => room.type === 'boss')?.nextRoomIds).toHaveLength(0);
      expect(rooms.some((room) => room.type === 'treasure')).toBe(true);
      expect(rooms.some((room) => room.type === 'rest')).toBe(true);
      expect(rooms.some((room) => room.type === 'elite')).toBe(true);
    }
    expect([...sizes].sort()).toEqual([7, 8]);
    expect(foundEvent).toBe(true);
  });

  it('only exposes forward rooms after the current room is cleared', () => {
    const rooms = generateRoomGraph(17);
    expect(getAvailableRooms(rooms, 'start')).toHaveLength(2);
    const blocked = rooms.map((room) => room.id === 'start' ? { ...room, cleared: false } : room);
    expect(getAvailableRooms(blocked, 'start')).toHaveLength(0);
  });
});
