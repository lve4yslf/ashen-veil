import { describe, expect, it } from 'vitest';
import { SerializedSaveQueue } from './SerializedSaveQueue';

describe('serialized save queue', () => {
  it('runs all run and meta writes in call order without overlap', async () => {
    const queue = new SerializedSaveQueue();
    const events: string[] = [];
    let active = 0;
    const write = (name: string, delay: number): (() => Promise<void>) => async () => {
      active += 1; expect(active).toBe(1); events.push(`${name}:start`);
      await new Promise((resolve) => setTimeout(resolve, delay));
      events.push(`${name}:end`); active -= 1;
    };
    await Promise.all([queue.enqueue(write('run-old', 12)), queue.enqueue(write('meta-new', 2)), queue.enqueue(write('run-latest', 1))]);
    expect(events).toEqual(['run-old:start', 'run-old:end', 'meta-new:start', 'meta-new:end', 'run-latest:start', 'run-latest:end']);
  });

  it('continues after a failed write and flushes later work', async () => {
    const queue = new SerializedSaveQueue();
    const completed: string[] = [];
    const failed = queue.enqueue(async () => { throw new Error('storage unavailable'); });
    const next = queue.enqueue(async () => { completed.push('meta'); });
    await expect(failed).rejects.toThrow('storage unavailable');
    await next;
    await queue.flush();
    expect(completed).toEqual(['meta']);
  });
});
