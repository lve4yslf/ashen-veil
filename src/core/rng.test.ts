import { describe, expect, it } from 'vitest';
import { SeededRng } from './rng';

describe('SeededRng', () => {
  it('produces an identical sequence for identical seeds', () => {
    const a = new SeededRng(20261225);
    const b = new SeededRng(20261225);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(
      Array.from({ length: 20 }, () => b.next()),
    );
  });

  it('can restore its state and continue the same sequence', () => {
    const rng = new SeededRng(77);
    rng.next();
    const checkpoint = rng.getState();
    const expected = [rng.next(), rng.next(), rng.next()];
    rng.setState(checkpoint);
    expect([rng.next(), rng.next(), rng.next()]).toEqual(expected);
  });

  it('returns integers inside the requested inclusive range', () => {
    const rng = new SeededRng(8);
    const values = Array.from({ length: 500 }, () => rng.int(3, 7));
    expect(values.every((value) => value >= 3 && value <= 7 && Number.isInteger(value))).toBe(true);
  });

  it('rejects invalid ranges and empty picks', () => {
    const rng = new SeededRng(1);
    expect(() => rng.int(5, 2)).toThrow(RangeError);
    expect(() => rng.pick([])).toThrow(RangeError);
  });
});
