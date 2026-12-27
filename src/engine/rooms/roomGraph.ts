import { SeededRng } from '../../core/rng';
import type { RoomNode, RoomType } from '../../core/types';

export function generateRoomGraph(seed: number): RoomNode[] {
  const rng = new SeededRng(seed ^ 0x7a31c9d5);
  const includeEvent = rng.next() > 0.3;
  const definitions: ReadonlyArray<{ id: string; type: RoomType; x: number; y: number; next: readonly string[] }> = [
    { id: 'start', type: 'start', x: 0, y: 2, next: ['path-a', 'path-b'] },
    { id: 'path-a', type: 'combat', x: 1, y: 1, next: ['treasure'] },
    { id: 'path-b', type: 'combat', x: 1, y: 3, next: ['treasure'] },
    { id: 'treasure', type: 'treasure', x: 2, y: 2, next: includeEvent ? ['event', 'rest'] : ['rest'] },
    ...(includeEvent ? [{ id: 'event', type: 'event' as const, x: 3, y: 1, next: ['elite'] }] : []),
    { id: 'rest', type: 'rest', x: 3, y: 3, next: ['elite'] },
    { id: 'elite', type: 'elite', x: 4, y: 2, next: ['boss'] },
    { id: 'boss', type: 'boss', x: 5, y: 2, next: [] },
  ];
  return definitions.map((room) => ({
    id: room.id, type: room.type, x: room.x, y: room.y, nextRoomIds: room.next,
    seed: (rng.next() * 0xffffffff) >>> 0, visited: room.id === 'start', cleared: room.id === 'start',
  }));
}

export function validateRoomGraph(rooms: readonly RoomNode[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (rooms.length < 6 || rooms.length > 8) errors.push('Room graph must contain 6–8 nodes.');
  const byId = new Map(rooms.map((room) => [room.id, room]));
  if (!byId.has('start')) errors.push('Missing start node.');
  const bosses = rooms.filter((room) => room.type === 'boss');
  if (bosses.length !== 1) errors.push('Graph must contain exactly one boss.');
  if (!rooms.some((room) => room.type === 'treasure')) errors.push('Graph must contain a treasure room.');
  if (!rooms.some((room) => room.type === 'rest')) errors.push('Graph must contain a rest room.');
  if (!rooms.some((room) => room.type === 'elite')) errors.push('Graph must contain an elite room.');
  for (const room of rooms) {
    for (const nextId of room.nextRoomIds) {
      const next = byId.get(nextId);
      if (!next) errors.push(`Room ${room.id} points to missing node ${nextId}.`);
      else if (next.x <= room.x) errors.push(`Edge ${room.id} → ${nextId} does not move forward.`);
    }
  }
  if (bosses[0]?.nextRoomIds.length) errors.push('Boss must be the terminal node.');
  const reachable = new Set<string>();
  const visit = (id: string): void => {
    if (reachable.has(id)) return;
    reachable.add(id);
    for (const next of byId.get(id)?.nextRoomIds ?? []) visit(next);
  };
  if (byId.has('start')) visit('start');
  if (reachable.size !== rooms.length) errors.push('Every room must be reachable from start.');
  for (const room of rooms) {
    const visited = new Set<string>();
    const reachesBoss = (id: string): boolean => {
      if (visited.has(id)) return false;
      visited.add(id);
      const current = byId.get(id);
      if (current?.type === 'boss') return true;
      return (current?.nextRoomIds ?? []).some(reachesBoss);
    };
    if (!reachesBoss(room.id)) errors.push(`Room ${room.id} has no path to the boss.`);
  }
  return { valid: errors.length === 0, errors };
}

export function getAvailableRooms(rooms: readonly RoomNode[], currentRoomId: string): RoomNode[] {
  const current = rooms.find((room) => room.id === currentRoomId);
  if (!current?.cleared) return [];
  return current.nextRoomIds.map((id) => rooms.find((room) => room.id === id)).filter((room): room is RoomNode => Boolean(room));
}

export function roomLabel(type: RoomType, biomeIndex = 1): string {
  if (type === 'boss') return biomeIndex === 2 ? 'Iron Colossus' : biomeIndex === 3 ? 'Bell Below' : 'Hollow Warden';
  if (type === 'rest') return biomeIndex === 2 ? 'Forge Camp' : biomeIndex === 3 ? 'Dry Belfry' : 'Rest';
  if (type === 'start') return biomeIndex === 2 ? 'Highland Gate' : biomeIndex === 3 ? 'Flooded Steps' : 'Sanctuary';
  const labels: Record<RoomType, string> = { start: 'Sanctuary', combat: biomeIndex === 2 ? 'Raiders' : biomeIndex === 3 ? 'Drowned' : 'Hunt', elite: biomeIndex === 2 ? 'Iron Elite' : biomeIndex === 3 ? 'Dredger' : 'Elite', treasure: 'Treasure', event: 'Fateful Choice', rest: 'Rest', boss: 'Warden' };
  return labels[type];
}
