/** Small deterministic PRNG (mulberry32). Do not use Math.random in game systems. */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  getState(): number {
    return this.state >>> 0;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(minInclusive: number, maxInclusive: number): number {
    if (!Number.isInteger(minInclusive) || !Number.isInteger(maxInclusive) || maxInclusive < minInclusive) {
      throw new RangeError('SeededRng.int expects an integer range where max >= min.');
    }
    return minInclusive + Math.floor(this.next() * (maxInclusive - minInclusive + 1));
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Cannot pick from an empty collection.');
    return items[this.int(0, items.length - 1)] as T;
  }
}

export function createRandomSeed(): number {
  // A seed is created once per expedition; all later procedural decisions use SeededRng.
  const cryptoSeed = globalThis.crypto?.getRandomValues?.(new Uint32Array(1))[0];
  return (cryptoSeed ?? Date.now()) >>> 0;
}
