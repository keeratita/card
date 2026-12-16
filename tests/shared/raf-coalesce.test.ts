import { describe, it, expect, vi, afterEach } from 'vitest';
import { createRafCoalescer } from '../../src/shared/raf-coalesce';

/** Manual requestAnimationFrame queue: scheduled callbacks run only when
 *  the test flushes, so frame boundaries are deterministic. */
function stubRafQueue() {
  const queue: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    queue.push(cb);
    return queue.length;
  });
  return {
    pending: () => queue.length,
    flushFrame: () => {
      const callbacks = queue.splice(0, queue.length);
      for (const cb of callbacks) cb(0);
    },
  };
}

describe('createRafCoalescer', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs the callback once per frame no matter how often it is scheduled', () => {
    const raf = stubRafQueue();
    const run = vi.fn();
    const schedule = createRafCoalescer(run);

    schedule();
    schedule();
    schedule();
    expect(raf.pending()).toBe(1);

    raf.flushFrame();
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('allows rescheduling after the frame ran', () => {
    const raf = stubRafQueue();
    const run = vi.fn();
    const schedule = createRafCoalescer(run);

    schedule();
    raf.flushFrame();
    schedule();
    expect(raf.pending()).toBe(1);
    raf.flushFrame();
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('does nothing when flushed with no pending frame', () => {
    const raf = stubRafQueue();
    const run = vi.fn();
    createRafCoalescer(run);

    raf.flushFrame();
    expect(run).not.toHaveBeenCalled();
  });
});
