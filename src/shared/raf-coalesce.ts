/**
 * rAF coalescing for high-frequency host events (scroll, resize). At most
 * one frame callback stays pending: events arriving while a frame is
 * pending are dropped, so `run` executes at most once per frame. The
 * returned function is the schedule entry point.
 */
export function createRafCoalescer(run: () => void): () => void {
  let framePending = false;
  return () => {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => {
      framePending = false;
      run();
    });
  };
}
