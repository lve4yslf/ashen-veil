import { describe, expect, it } from 'vitest';
import type { Enemy, GameState, Player, WorldMap } from '../../core/types';
import { EMPTY_RESISTANCES } from '../../data/statuses';
import { ActionCombatController, distanceToSegment, getCombatDamageMultiplier, isWithinArc, normalizeVector } from './actionCombatController';

describe('real-time action combat helpers', () => {
  it('normalizes aim vectors and safely handles zero vectors', () => {
    expect(normalizeVector({ x: 3, y: 4 })).toEqual({ x: 0.6, y: 0.8 });
    expect(normalizeVector({ x: 0, y: 0 })).toEqual({ x: 1, y: 0 });
  });

  it('applies only a small beginner damage penalty', () => {
    expect(getCombatDamageMultiplier('beginner')).toBe(0.95);
    expect(getCombatDamageMultiplier('advanced')).toBe(1);
  });

  it('checks attack range and arc', () => {
    const origin = { x: 0, y: 0 };
    const direction = { x: 1, y: 0 };
    expect(isWithinArc(origin, { x: 30, y: 0 }, direction, 40, 0.5)).toBe(true);
    expect(isWithinArc(origin, { x: 20, y: 25 }, direction, 40, 0.5)).toBe(false);
    expect(isWithinArc(origin, { x: 55, y: 0 }, direction, 40, 0.5)).toBe(false);
  });

  it('measures distance to a dash segment', () => {
    expect(distanceToSegment({ x: 5, y: 2 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(2);
    expect(distanceToSegment({ x: 12, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBe(2);
  });
});


const actionPlayer: Player = {
  id: 'wanderer', name: 'The Wanderer', hp: 100, maxHp: 100, armor: 2, attack: 14,
  critChance: 0, critMultiplier: 1.6, resistances: EMPTY_RESISTANCES, statuses: [],
  position: { x: 500, y: 400 }, radius: 10, speed: 172, level: 1, guarding: false,
};
const actionEnemy: Enemy = {
  id: 'test-enemy', definitionId: 'mossboundSentinel', name: 'Mossbound Sentinel', tier: 'normal',
  hp: 45, maxHp: 45, armor: 2, attack: 6, critChance: 0, critMultiplier: 1.5,
  resistances: EMPTY_RESISTANCES, statuses: [], position: { x: 550, y: 400 }, radius: 12,
};
const actionMap: WorldMap = { width: 40, height: 26, tileSize: 32, tiles: Array.from({ length: 40 * 26 }, () => 'floor') };
function actionState(enemy = actionEnemy): GameState {
  return {
    paused: false, seed: 1, rngState: 1, map: actionMap,
    player: actionPlayer, enemies: [enemy],
    combat: { enemyId: enemy.id, log: [], result: null },
    run: {} as unknown as GameState['run'],
  };
}
function actionInput(overrides: Partial<{
  movement: { x: number; y: number }; aimDirection: { x: number; y: number }; attackHeld: boolean;
  skillPressed: Array<'q' | 'e' | 'r' | 't'>; dodgePressed: boolean; cycleTarget: boolean; cursorWorld?: { x: number; y: number }; targetPlacement?: 'smart' | 'cursor' | 'directional' | 'lock';
}> = {}) {
  return {
    movement: { x: 0, y: 0 }, aimDirection: { x: 1, y: 0 }, attackHeld: false,
    skillPressed: [], dodgePressed: false, cycleTarget: false, ...overrides,
  };
}

describe('real-time action combat controller', () => {
  it('auto-aims at the nearby enemy in Beginner mode', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput({ aimDirection: { x: -1, y: 0 }, attackHeld: true }), 0.05, 'beginner');
    expect(step.aimDirection.x).toBe(1);
    expect(step.enemyHits).toHaveLength(1);
    expect(step.swing).toBe('basic');
  });

  it('uses the mouse aim direction in Advanced mode', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput({ aimDirection: { x: -1, y: 0 }, attackHeld: true }), 0.05, 'advanced');
    expect(step.aimDirection.x).toBe(-1);
    expect(step.enemyHits).toHaveLength(0);
  });

  it('telegraphs an enemy attack before it can hit the player', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput(), 0.05, 'advanced');
    expect(step.enemies[0]?.actionPhase).toBe('telegraph');
    expect(step.playerHits).toHaveLength(0);
  });

  it('Q dashes along the aim vector and inflicts bleed on hit', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput({ skillPressed: ['q'] }), 0.05, 'advanced');
    expect(step.player.position.x).toBeGreaterThan(actionPlayer.position.x);
    expect(step.enemyHits.some((hit) => hit.statusId === 'bleed')).toBe(true);
    expect(step.swing).toBe('q');
  });

  it('E activates a temporary guard', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput({ skillPressed: ['e'] }), 0.05, 'advanced');
    expect(step.player.guarding).toBe(true);
    expect(step.guardRemaining).toBeGreaterThan(1);
    expect(step.swing).toBe('e');
  });

  it('R strikes in a cone and applies burn', () => {
    const controller = new ActionCombatController();
    const step = controller.step(actionState(), actionInput({ skillPressed: ['r'] }), 0.05, 'advanced');
    expect(step.enemyHits.some((hit) => hit.statusId === 'burn')).toBe(true);
    expect(step.swing).toBe('r');
  });
});

it('prevents movement and skill actions while stunned', () => {
  const controller = new ActionCombatController();
  const stunnedState = {
    ...actionState(),
    player: { ...actionPlayer, statuses: [{ id: 'stun' as const, stacks: 1, duration: 1 }] },
  };
  const step = controller.step(stunnedState, actionInput({ movement: { x: 1, y: 0 }, skillPressed: ['q'] }), 0.05, 'advanced');
  expect(step.player.position).toEqual(actionPlayer.position);
  expect(step.swing).toBeNull();
  expect(step.enemyHits).toHaveLength(0);
});

it('Veilstrider Marked Cut selects a nearby foe and delivers a focused strike', () => {
  const controller = new ActionCombatController();
  const state = { ...actionState(), player: { ...actionPlayer, characterId: 'veilstrider' as const } };
  const step = controller.step(state, actionInput({ skillPressed: ['e'] }), 0.05, 'advanced');
  expect(step.enemyHits).toHaveLength(1);
  expect(step.enemyHits[0]?.multiplier).toBeGreaterThan(1.5);
  expect(step.swing).toBe('e');
});

it('Thornweaver Briar Snare applies its extended Stun duration', () => {
  const controller = new ActionCombatController();
  const state = { ...actionState(), player: { ...actionPlayer, characterId: 'thornweaver' as const } };
  const step = controller.step(state, actionInput({ skillPressed: ['e'] }), 0.05, 'advanced');
  expect(step.enemyHits[0]?.statusId).toBe('stun');
  expect(step.enemyHits[0]?.statusDuration).toBe(2);
});

it('Hollow Heir builds and spends Resonance on a once-per-room special', () => {
  const controller = new ActionCombatController();
  const state = {
    ...actionState(),
    player: { ...actionPlayer, characterId: 'hollow-heir' as const, resonance: 100, specialUsedThisRoom: false },
  };
  const step = controller.step(state, actionInput({ skillPressed: ['t'] }), 0.05, 'advanced');
  expect(step.swing).toBe('t');
  expect(step.player.resonance).toBe(0);
  expect(step.player.specialUsedThisRoom).toBe(true);
  expect(step.enemyHits[0]?.statusId).toBe('corrosion');

  const secondAttempt = controller.step({ ...state, player: { ...step.player, resonance: 100 } }, actionInput({ skillPressed: ['t'] }), 0.05, 'advanced');
  expect(secondAttempt.swing).toBeNull();
  expect(secondAttempt.enemyHits).toHaveLength(0);
});

it('Hollow Heir gains Resonance from successful basic hits', () => {
  const controller = new ActionCombatController();
  const state = { ...actionState(), player: { ...actionPlayer, characterId: 'hollow-heir' as const, resonance: 0 } };
  const step = controller.step(state, actionInput({ attackHeld: true }), 0.05, 'advanced');
  expect(step.player.resonance).toBeGreaterThan(0);
});


it('applies equipped cooldown reduction and bonus status stacks to character skills', () => {
  const controller = new ActionCombatController();
  const equipped = { uid: 'swift-blight', baseId: 'thornbite', rarity: 'rare' as const, itemLevel: 2, affixIds: ['of-swift-step', 'of-blighted-echo'] };
  const state = { ...actionState(), run: { equipment: { weapon: equipped, armor: null, helm: null, gloves: null, boots: null, ring1: null, ring2: null, amulet: null } } as unknown as GameState['run'] };
  const step = controller.step(state, actionInput({ skillPressed: ['q'] }), 0.05, 'advanced');
  expect(step.enemyHits[0]?.statusStacks).toBe(2);
  expect(controller.getCooldowns().q).toBeCloseTo(4.275, 3);
});


it('places Thornweaver ground skills at the cursor and reports the impact point', () => {
  const controller = new ActionCombatController();
  const targetEnemy = { ...actionEnemy, position: { x: 680, y: 400 } };
  const state = { ...actionState(targetEnemy), player: { ...actionPlayer, characterId: 'thornweaver' as const } };
  const step = controller.step(state, actionInput({ skillPressed: ['e'], cursorWorld: { x: 680, y: 400 } }), 0.05, 'advanced');
  expect(step.swingTargetPosition).toEqual({ x: 680, y: 400 });
  expect(step.enemyHits.some((hit) => hit.statusId === 'stun')).toBe(true);
});

it('clamps out-of-range cursor casts to the skill range', () => {
  const controller = new ActionCombatController();
  const state = { ...actionState(), player: { ...actionPlayer, characterId: 'thornweaver' as const } };
  const step = controller.step(state, actionInput({ skillPressed: ['r'], cursorWorld: { x: 1000, y: 400 } }), 0.05, 'advanced');
  expect(step.swingTargetPosition?.x).toBeCloseTo(745, 1);
  expect(step.swingTargetPosition?.y).toBe(400);
});
