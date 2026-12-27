import { describe, expect, it } from 'vitest';
import { ENEMY_DEFINITIONS } from '../data/enemies';
import { createDefaultMeta, isValidMetaProgression } from '../meta/metaProgression';
import { GameStore, isValidRunState } from './gameStore';

const ALL_BIOMES_UNLOCKED = [1, 2, 3, 4, 5, 6];

function setStoreAtEliteGate(store: GameStore): void {
  const state = store.getState();
  const rooms = state.run.rooms.map((room) => room.id === 'elite' ? { ...room, visited: true, cleared: true } : room);
  store.restore({ ...state, run: { ...state.run, currentRoomId: 'elite', rooms } });
  store.enterRoom('boss');
  const boss = store.getState().enemies[0];
  if (!boss) throw new Error('Expected the selected biome boss to spawn.');
  store.startCombat(boss.id);
  store.applyRealtimeEnemyHit(boss.id, 10000);
}

describe('Phase 7 final frontier campaign', () => {
  it('starts each final biome with its own boss and starter weapon', () => {
    const meta = { ...createDefaultMeta(), unlockedBiomeIndices: ALL_BIOMES_UNLOCKED };
    for (const [index, expectedBoss, expectedWeapon] of [
      [4, 'pyreheartMonarch', 'cinderfang'],
      [5, 'astralRegent', 'starforgedLance'],
      [6, 'unwrittenKing', 'unmakingEdge'],
    ] as const) {
      const store = new GameStore(7200 + index);
      store.restoreMeta(meta);
      store.newRun(7300 + index, undefined, index);
      expect(store.getState().run.biomeIndex).toBe(index);
      expect(store.getState().run.equipment.weapon?.baseId).toBe(expectedWeapon);
      setStoreAtEliteGate(store);
      expect(store.getState().enemies[0]?.definitionId).toBe(expectedBoss);
    }
  });

  it('unlocks the Endless Rift only after the sixth campaign boss falls', () => {
    const store = new GameStore(8801);
    store.restoreMeta({ ...createDefaultMeta(), unlockedBiomeIndices: ALL_BIOMES_UNLOCKED });
    store.newRun(8802, undefined, 6);
    expect(store.getMeta().endgameUnlocked).toBe(false);
    setStoreAtEliteGate(store);
    expect(store.getState().run.status).toBe('victory');
    expect(store.getMeta().endgameUnlocked).toBe(true);
    expect(isValidMetaProgression(store.getMeta())).toBe(true);
  });
});

describe('Endless Rift', () => {
  it('requires campaign completion before it can be started', () => {
    const store = new GameStore(9901);
    expect(() => store.newRiftRun(9902)).toThrow(/sealed/i);
  });

  it('advances to the next depth after each final boss and scales enemies', () => {
    const meta = { ...createDefaultMeta(), unlockedBiomeIndices: ALL_BIOMES_UNLOCKED, endgameUnlocked: true };
    const store = new GameStore(9903);
    store.restoreMeta(meta);
    store.newRiftRun(9904);
    expect(store.getState().run).toMatchObject({ mode: 'rift', riftDepth: 1, biomeIndex: 6 });
    setStoreAtEliteGate(store);
    const state = store.getState();
    expect(state.run.status).toBe('active');
    expect(state.run.mode).toBe('rift');
    expect(state.run.riftDepth).toBe(2);
    expect(state.run.currentRoomId).toBe('start');
    expect(store.getMeta().bestRiftDepth).toBe(2);
    expect(isValidRunState(state)).toBe(true);

    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0];
    expect(enemy).toBeTruthy();
    expect(enemy!.maxHp).toBeGreaterThan(ENEMY_DEFINITIONS[enemy!.definitionId]!.hp);
  });

  it('keeps the active Rift depth when the player returns to its checkpoint after defeat', () => {
    const meta = { ...createDefaultMeta(), unlockedBiomeIndices: ALL_BIOMES_UNLOCKED, endgameUnlocked: true };
    const store = new GameStore(9911);
    store.restoreMeta(meta);
    store.newRiftRun(9912);
    setStoreAtEliteGate(store);
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0]!;
    store.startCombat(enemy.id);
    store.setPlayer({ ...store.getState().player, hp: 1 });
    store.applyRealtimePlayerHit(enemy.id, 100);
    expect(store.getState().combat?.result).toBe('defeat');
    store.retryAfterDefeat();
    expect(store.getState().run.mode).toBe('rift');
    expect(store.getState().run.riftDepth).toBe(2);
    expect(store.getState().run.status).toBe('active');
  });
});
