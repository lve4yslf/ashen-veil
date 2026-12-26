import { describe, expect, it } from 'vitest';
import { GameStore } from './gameStore';

function defeatRoomEnemies(store: GameStore): void {
  for (const enemy of [...store.getState().enemies]) {
    if (enemy.hp <= 0) continue;
    store.startCombat(enemy.id);
    let turns = 0;
    while (store.getState().combat && !store.getState().combat?.result && turns < 30) {
      store.performCombatAction('heavy-strike');
      turns += 1;
    }
    expect(store.getState().combat?.result).toBe('victory');
    store.closeVictory();
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
  }
}

describe('Biome I run progression', () => {
  it('supports combat, treasure, rest and event progression', () => {
    const store = new GameStore(9001);
    store.enterRoom('path-a');
    expect(store.getState().enemies).toHaveLength(2);
    defeatRoomEnemies(store);
    expect(store.getState().run.rooms.find((room) => room.id === 'path-a')?.cleared).toBe(true);

    store.enterRoom('treasure');
    expect(store.getState().run.pendingLoot).toHaveLength(2);
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
    expect(store.getState().run.rooms.find((room) => room.id === 'treasure')?.cleared).toBe(true);

    store.enterRoom('event');
    store.resolveEvent('ancient-cache');
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
    expect(store.getState().run.rooms.find((room) => room.id === 'event')?.cleared).toBe(true);
  });


  it('allows the player to leave treasure rewards on the ground', () => {
    const store = new GameStore(771);
    store.enterRoom('path-b');
    defeatRoomEnemies(store);
    store.enterRoom('treasure');
    expect(store.getState().run.pendingLoot).toHaveLength(2);
    store.abandonPendingLoot();
    expect(store.getState().run.pendingLoot).toHaveLength(0);
    expect(store.getState().run.rooms.find((room) => room.id === 'treasure')?.cleared).toBe(true);
  });

  it('restarts the current biome from its checkpoint after defeat', () => {
    const store = new GameStore(424242);
    const oldSeed = store.getState().run.checkpoint.seed;
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0];
    expect(enemy).toBeTruthy();
    store.startCombat(enemy!.id);
    store.setPlayer({ ...store.getState().player, hp: 1 });
    store.performCombatAction('guard');
    expect(store.getState().combat?.result).toBe('defeat');
    store.retryAfterDefeat();
    expect(store.getState().run.currentRoomId).toBe('start');
    expect(store.getState().run.inventory).toHaveLength(0);
    expect(store.getState().run.checkpoint.seed).not.toBe(oldSeed);
    expect(store.getState().player.hp).toBe(store.getState().player.maxHp);
  });
});
