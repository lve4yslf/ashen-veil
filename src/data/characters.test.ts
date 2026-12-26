import { describe, expect, it } from 'vitest';
import { CHARACTER_DEFINITIONS, CHARACTER_IDS, createCharacterPlayer, getCharacterDefinition } from './characters';
import { GameStore, createInitialState, isValidRunState } from '../store/gameStore';

describe('character roster', () => {
  it('contains four distinct playable characters', () => {
    expect(CHARACTER_IDS).toHaveLength(4);
    expect(new Set(CHARACTER_IDS).size).toBe(4);
  });

  it('gives each character three core skills and only Hollow Heir a fourth', () => {
    for (const characterId of CHARACTER_IDS) {
      const skills = Object.keys(CHARACTER_DEFINITIONS[characterId].skills);
      expect(skills).toContain('q');
      expect(skills).toContain('e');
      expect(skills).toContain('r');
      expect(skills.length).toBe(characterId === 'hollow-heir' ? 4 : 3);
      expect(skills.includes('t')).toBe(characterId === 'hollow-heir');
    }
  });

  it('creates character-specific player stats and runtime resources', () => {
    const vanguard = createCharacterPlayer('ashen-vanguard', { x: 100, y: 100 });
    const strider = createCharacterPlayer('veilstrider', { x: 100, y: 100 });
    const heir = createCharacterPlayer('hollow-heir', { x: 100, y: 100 });
    expect(vanguard.maxHp).toBeGreaterThan(strider.maxHp);
    expect(strider.speed).toBeGreaterThan(vanguard.speed);
    expect(heir.resonance).toBe(0);
    expect(heir.specialUsedThisRoom).toBe(false);
  });

  it('uses the selected character when creating a new expedition', () => {
    const state = createInitialState(123456, 'thornweaver');
    expect(state.player.characterId).toBe('thornweaver');
    expect(state.player.name).toBe(getCharacterDefinition('thornweaver').name);
    expect(isValidRunState(state)).toBe(true);
  });
});


it('migrates a legacy Phase 0–3 save to the default character', () => {
  const legacy = createInitialState(54321);
  const player = { ...legacy.player } as Record<string, unknown>;
  delete player.characterId;
  delete player.resonance;
  delete player.specialUsedThisRoom;
  const snapshot = { ...legacy.run.checkpoint.playerSnapshot } as Record<string, unknown>;
  delete snapshot.characterId;
  const store = new GameStore(999);
  store.restore({ ...legacy, player: player as unknown as typeof legacy.player, run: { ...legacy.run, checkpoint: { ...legacy.run.checkpoint, playerSnapshot: snapshot as unknown as typeof legacy.run.checkpoint.playerSnapshot } } });
  expect(store.getState().player.characterId).toBe('ashen-vanguard');
  expect(store.getState().player.resonance).toBe(0);
  expect(store.getState().player.specialUsedThisRoom).toBe(false);
});
