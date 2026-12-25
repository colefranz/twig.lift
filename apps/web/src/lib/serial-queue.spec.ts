import { describe, expect, it } from 'vitest';
import { createSerialQueue } from './serial-queue';

describe('createSerialQueue', () => {
  it('runs tasks in FIFO order and continues after a rejection', async () => {
    const queue = createSerialQueue();
    const events: string[] = [];

    const first = queue.enqueue(async () => {
      events.push('start-1');
      await Promise.resolve();
      events.push('end-1');
      return 1;
    });
    const second = queue.enqueue(async () => {
      events.push('start-2');
      throw new Error('boom');
    });
    const third = queue.enqueue(() => {
      events.push('start-3');
      return 3;
    });

    expect(queue.pending).toBe(3);
    await expect(first).resolves.toBe(1);
    await expect(second).rejects.toThrow('boom');
    await expect(third).resolves.toBe(3);
    expect(events).toEqual(['start-1', 'end-1', 'start-2', 'start-3']);
    expect(queue.pending).toBe(0);
  });
});
