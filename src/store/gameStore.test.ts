import { describe, expect, it } from 'vitest';
import { GameStore, createInitialState, isValidRunState } from './gameStore';
import { createDefaultMeta } from '../meta/metaProgression';

function defeatRoomEnemies(store: GameStore): void {
  for (const enemy of [...store.getState().enemies]) {
    if (enemy.hp <= 0) continue;
    store.startCombat(enemy.id);
    for (let hit = 0; hit < 8 && store.getState().enemies.some((candidate) => candidate.id === enemy.id && candidate.hp > 0); hit += 1) {
      store.applyRealtimeEnemyHit(enemy.id, 30);
    }
    if (store.getState().combat?.result === 'victory') store.closeVictory();
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
  }
}

describe('Biome run initialization', () => {
  it('rejects starting a locked biome but accepts a biome with a cleared-boss unlock', () => {
    expect(() => createInitialState(1234, undefined, createDefaultMeta(), 2)).toThrow(/locked/i);
    const unlocked = { ...createDefaultMeta(), unlockedBiomeIndices: [1, 2] };
    const highlands = createInitialState(1234, undefined, unlocked, 2);
    expect(highlands.run.biomeName).toBe('The Iron Highlands');
    expect(highlands.map.biomeId).toBe('iron-highlands');
    expect(highlands.enemies).toHaveLength(0);
    expect(isValidRunState(highlands)).toBe(true);
  });

  it('migrates legacy run maps that do not yet contain a biomeId', () => {
    const state = createInitialState(4201);
    const legacyState = { ...state, map: { ...state.map, biomeId: undefined } };
    expect(isValidRunState(legacyState)).toBe(true);
    const store = new GameStore(4202);
    store.restore(legacyState);
    expect(store.getState().map.biomeId).toBe('verdant-verge');
  });

  it('unlocks the next biome only after the current biome boss is defeated', () => {
    const store = new GameStore(7812);
    store.enterRoom('path-a');
    for (const enemy of [...store.getState().enemies]) {
      store.startCombat(enemy.id);
      store.applyRealtimeEnemyHit(enemy.id, 5000);
    }
    store.enterRoom('treasure');
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
    store.enterRoom('rest');
    store.resolveRest(false);
    store.enterRoom('elite');
    const elite = store.getState().enemies[0]!;
    store.startCombat(elite.id);
    store.applyRealtimeEnemyHit(elite.id, 5000);
    store.enterRoom('boss');
    const boss = store.getState().enemies[0]!;
    store.startCombat(boss.id);
    store.applyRealtimeEnemyHit(boss.id, 5000);
    expect(store.getState().run.status).toBe('victory');
    expect(store.getMeta().unlockedBiomeIndices).toEqual([1, 2]);
  });

  it('loads an unlocked Drowned Hollows run with its own enemy catalog', () => {
    const unlocked = { ...createDefaultMeta(), unlockedBiomeIndices: [1, 2, 3] };
    const store = new GameStore(55);
    store.restoreMeta(unlocked);
    store.newRun(56, undefined, 3);
    store.enterRoom('path-a');
    expect(store.getState().run.biomeIndex).toBe(3);
    expect(store.getState().map.biomeId).toBe('drowned-hollows');
    expect(store.getState().enemies[0]?.definitionId).toBe('drownedAcolyte');
  });
});

describe('final frontier terrain hazards', () => {
  it('ticks Ember, Astral and Veil terrain damage during live encounters', () => {
    const scenarios = [
      { biomeIndex: 4, tile: 'ember-crack' as const, expectedDamage: 4 },
      { biomeIndex: 5, tile: 'rift' as const, expectedDamage: 4 },
      { biomeIndex: 6, tile: 'corrupt' as const, expectedDamage: 3 },
    ];
    for (const scenario of scenarios) {
      const store = new GameStore(4400 + scenario.biomeIndex);
      store.restoreMeta({ ...createDefaultMeta(), unlockedBiomeIndices: [1, 2, 3, 4, 5, 6] });
      store.newRun(4500 + scenario.biomeIndex, undefined, scenario.biomeIndex);
      store.enterRoom('path-a');
      const enemy = store.getState().enemies[0]!;
      store.startCombat(enemy.id);
      const state = store.getState();
      const tileX = Math.floor(state.player.position.x / state.map.tileSize);
      const tileY = Math.floor(state.player.position.y / state.map.tileSize);
      const tileIndex = tileY * state.map.width + tileX;
      const tiles = [...state.map.tiles];
      tiles[tileIndex] = scenario.tile;
      store.restore({ ...state, map: { ...state.map, tiles }, player: { ...state.player, position: { x: tileX * state.map.tileSize + state.map.tileSize / 2, y: tileY * state.map.tileSize + state.map.tileSize / 2 } } });
      const hpBefore = store.getState().player.hp;
      let hazard: ReturnType<GameStore['tickTerrainHazard']> = null;
      for (let tick = 0; tick < 40 && !hazard; tick += 1) hazard = store.tickTerrainHazard(0.05);
      expect(hazard).toMatchObject({ tile: scenario.tile, damage: scenario.expectedDamage });
      expect(store.getState().player.hp).toBe(hpBefore - scenario.expectedDamage);
    }
  });
});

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
    store.applyRealtimePlayerHit(enemy!.id, 100);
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
    expect(store.getState().combat?.result).toBeNull();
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



describe('run progression and merchant', () => {
  it('levels the player when earned XP crosses the next threshold', () => {
    const store = new GameStore(15015);
    const initial = store.getState();
    store.restore({ ...initial, run: { ...initial.run, xp: 95 } });
    const baseMaxHp = store.getState().player.maxHp;
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0]!;
    store.startCombat(enemy.id);
    store.applyRealtimeEnemyHit(enemy.id, 40);
    expect(store.getState().run.xp).toBe(119);
    expect(store.getState().player.level).toBe(2);
    expect(store.getState().player.maxHp).toBe(baseMaxHp + 5);
  });

  it('resets expedition XP and level at the checkpoint after defeat while keeping meta currency', () => {
    const store = new GameStore(17017);
    let state = store.getState();
    const levelTwoPlayer = { ...state.player, level: 2, maxHp: state.player.maxHp + 5, hp: 1 };
    store.restore({ ...state, player: levelTwoPlayer, run: { ...state.run, xp: 100, gold: 45, kills: 3 } });
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0]!;
    store.startCombat(enemy.id);
    store.applyRealtimePlayerHit(enemy.id, 10);
    expect(store.getState().combat?.result).toBe('defeat');
    const shardsBefore = store.getMeta().shards;
    store.retryAfterDefeat();
    expect(store.getState().run.xp).toBe(0);
    expect(store.getState().run.kills).toBe(0);
    expect(store.getState().run.gold).toBe(0);
    expect(store.getState().player.level).toBe(1);
    expect(store.getMeta().shards).toBe(shardsBefore);
  });

  it('lets the player spend gold on a guaranteed rare relic at a rest merchant', () => {
    const store = new GameStore(16016);
    const initial = store.getState();
    store.restore({ ...initial, run: { ...initial.run, gold: 60 } });
    store.enterRoom('path-a');
    defeatRoomEnemies(store);
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
    store.enterRoom('treasure');
    for (const item of [...store.getState().run.pendingLoot]) store.claimLoot(item.uid);
    store.enterRoom('rest');
    const result = store.purchaseRestRelic();
    expect(result.ok).toBe(true);
    expect(store.getState().run.gold).toBe(17);
    expect(store.getState().run.inventory.at(-1)).toMatchObject({ rarity: 'rare', itemLevel: 2 });
    expect(store.getState().run.rooms.find((room) => room.id === 'rest')?.cleared).toBe(true);
  });
});

describe('Veil Sanctum progression', () => {
  const securedRelic = { uid: 'secured-thornbite-test', baseId: 'thornbite', rarity: 'rare' as const, itemLevel: 2, affixIds: ['of-ferocity'] };

  it('awards persistent shards exactly once when a room is cleared', () => {
    const store = new GameStore(7319);
    store.enterRoom('path-a');
    for (const enemy of [...store.getState().enemies]) {
      for (let hit = 0; hit < 5 && store.getState().enemies.some((candidate) => candidate.id === enemy.id && candidate.hp > 0); hit += 1) {
        store.applyRealtimeEnemyHit(enemy.id, 100);
      }
    }
    expect(store.getState().run.rooms.find((room) => room.id === 'path-a')?.cleared).toBe(true);
    expect(store.getMeta().shards).toBe(4);
    store.completeRealtimeEncounter();
    expect(store.getMeta().shards).toBe(4);
  });

  it('applies permanent upgrades to the player and future checkpoint', () => {
    const store = new GameStore(9123);
    store.restoreMeta({ ...store.getMeta(), shards: 100 });
    const before = store.getState().player;
    const result = store.purchaseMetaUpgrade('vitality');
    expect(result.ok).toBe(true);
    expect(store.getMeta().shards).toBe(88);
    expect(store.getState().player.maxHp).toBe(before.maxHp + 8);
    expect(store.getState().run.checkpoint.playerSnapshot.maxHp).toBe(before.maxHp + 8);
  });

  it('moves a secured item into persistent stash and keeps it after death', () => {
    const store = new GameStore(8024);
    const state = store.getState();
    store.restore({ ...state, run: { ...state.run, inventory: [securedRelic] } });
    const result = store.secureInventoryItem(securedRelic.uid);
    expect(result.ok).toBe(true);
    expect(store.getState().run.inventory).toHaveLength(0);
    expect(store.getMeta().stash[0]?.uid).toBe(securedRelic.uid);
    store.resetToCheckpoint();
    expect(store.getMeta().stash[0]?.uid).toBe(securedRelic.uid);
    expect(store.getState().run.inventory).toHaveLength(0);
  });

  it('prevents securing items while an encounter is active', () => {
    const store = new GameStore(80241);
    store.enterRoom('path-a');
    const enemy = store.getState().enemies[0];
    expect(enemy).toBeTruthy();
    store.startCombat(enemy!.id);
    store.restore({ ...store.getState(), run: { ...store.getState().run, inventory: [securedRelic] } });
    expect(store.secureInventoryItem(securedRelic.uid).ok).toBe(false);
    expect(store.getMeta().stash).toHaveLength(0);
  });

  it('enforces secure slots and lets the matching meta upgrade add capacity', () => {
    const store = new GameStore(8025);
    const second = { ...securedRelic, uid: 'secured-thornbite-second' };
    store.restore({ ...store.getState(), run: { ...store.getState().run, inventory: [securedRelic, second] } });
    expect(store.secureInventoryItem(securedRelic.uid).ok).toBe(true);
    expect(store.secureInventoryItem(second.uid).ok).toBe(false);
    store.restoreMeta({ ...store.getMeta(), shards: 100 });
    expect(store.purchaseMetaUpgrade('secure').ok).toBe(true);
    expect(store.secureInventoryItem(second.uid).ok).toBe(true);
    expect(store.getMeta().stash).toHaveLength(2);
  });

  it('prepares up to three stash items and moves them into the next expedition', () => {
    const store = new GameStore(8026);
    store.restoreMeta({ ...store.getMeta(), stash: [securedRelic] });
    expect(store.prepareStashItem(securedRelic.uid).ok).toBe(true);
    expect(store.getMeta().preparedItems).toHaveLength(1);
    store.newRun(8027);
    expect(store.getMeta().preparedItems).toHaveLength(0);
    expect(store.getState().run.inventory.some((item) => item.uid === securedRelic.uid)).toBe(true);
  });

  it('retains the meta profile when a new expedition starts', () => {
    const store = new GameStore(8028);
    store.restoreMeta({ ...store.getMeta(), shards: 25, totalRoomsCleared: 4 });
    store.newRun(8029);
    expect(store.getMeta().shards).toBe(25);
    expect(store.getMeta().totalRoomsCleared).toBe(4);
    expect(store.getMeta().totalRuns).toBe(1);
  });
});
