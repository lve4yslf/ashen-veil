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

describe('real-time combat state', () => {
  it('resolves enemy and player hits without advancing a turn counter', () => {
    const store = new GameStore(5150);
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0];
    expect(enemy).toBeTruthy();
    store.startCombat(enemy!.id);
    const startingEnemyHp = store.getState().enemies.find((candidate) => candidate.id === enemy!.id)!.hp;
    store.applyRealtimeEnemyHit(enemy!.id, 1);
    expect(store.getState().enemies.find((candidate) => candidate.id === enemy!.id)!.hp).toBeLessThan(startingEnemyHp);
    expect(store.getState().combat?.turn).toBe(0);
    const startingPlayerHp = store.getState().player.hp;
    store.applyRealtimePlayerHit(enemy!.id, 1);
    expect(store.getState().player.hp).toBeLessThan(startingPlayerHp);
  });

  it('reduces incoming real-time damage while the player is guarding', () => {
    const unguarded = new GameStore(6161);
    const guarded = new GameStore(6161);
    for (const store of [unguarded, guarded]) {
      store.enterRoom('path-a');
      const enemy = store.getState().enemies[0]!;
      store.startCombat(enemy.id);
    }
    guarded.setPlayer({ ...guarded.getState().player, guarding: true });
    const enemyId = unguarded.getState().enemies[0]!.id;
    const startUnguarded = unguarded.getState().player.hp;
    const startGuarded = guarded.getState().player.hp;
    unguarded.applyRealtimePlayerHit(enemyId, 1);
    guarded.applyRealtimePlayerHit(enemyId, 1);
    expect(guarded.getState().player.hp - startGuarded).toBeGreaterThan(unguarded.getState().player.hp - startUnguarded);
  });

  it('ticks damage-over-time statuses once per action tick and decays duration', () => {
    const store = new GameStore(7171);
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0]!;
    store.startCombat(enemy.id);
    store.applyRealtimeEnemyHit(enemy.id, 0, 1, { id: 'bleed', stacks: 2, duration: 2 });
    const beforeTick = store.getState().enemies.find((candidate) => candidate.id === enemy.id)!;
    expect(beforeTick.statuses.find((status) => status.id === 'bleed')?.stacks).toBe(2);
    store.tickActionStatuses();
    const afterTick = store.getState().enemies.find((candidate) => candidate.id === enemy.id)!;
    expect(afterTick.hp).toBeLessThan(beforeTick.hp);
    expect(afterTick.statuses.find((status) => status.id === 'bleed')).toMatchObject({ stacks: 1, duration: 1 });
  });

  it('spreads poison on a poison kill without ticking the newly spread status immediately', () => {
    const store = new GameStore(8181);
    store.enterRoom('path-a');
    const [first, second] = store.getState().enemies;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    const adjacentSecond = { ...second!, position: { x: first!.position.x + 30, y: first!.position.y } };
    store.setActionFrame(store.getState().player, [{ ...first!, hp: 1, statuses: [{ id: 'poison', stacks: 4, duration: 2 }] }, adjacentSecond]);
    store.startCombat(first!.id);
    const secondHpBefore = store.getState().enemies.find((candidate) => candidate.id === second!.id)!.hp;
    store.tickActionStatuses();
    const spreadTarget = store.getState().enemies.find((candidate) => candidate.id === second!.id)!;
    expect(spreadTarget.statuses.find((status) => status.id === 'poison')).toMatchObject({ stacks: 2, duration: 2 });
    expect(spreadTarget.hp).toBe(secondHpBefore);
  });
});
