// Own at most one pending bitmap and copy it into a persistent canvas surface.
// Only frames actually painted at an animation boundary count as presented.
export function createFramePresenter(canvas, { onFrame = () => {}, onDiscard = () => {} } = {}) {
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Could not create the game presentation surface");
  let pending = null, scheduled = 0, disposed = false;
  function release(item) {
    item.bitmap.close();
    if (item.counter) Atomics.sub(item.counter, 0, 1);
  }
  function discard(item) { release(item); onDiscard(); }
  function paint(now) {
    scheduled = 0;
    const item = pending;
    pending = null;
    if (!item) return;
    if (document.hidden || disposed) return discard(item);
    try {
      // A native resize resets 2D context state.
      context.imageSmoothingEnabled = false;
      context.drawImage(item.bitmap, 0, 0, canvas.width, canvas.height);
      onFrame(now);
    } finally { release(item); }
  }
  function hidden() {
    if (!document.hidden) return;
    if (scheduled) cancelAnimationFrame(scheduled);
    scheduled = 0;
    if (pending) { discard(pending); pending = null; }
  }
  document.addEventListener("visibilitychange", hidden);
  return {
    submit(bitmap, counterBuffer) {
      const item = { bitmap, counter: counterBuffer ? new Int32Array(counterBuffer) : null };
      if (document.hidden || disposed) return discard(item);
      if (pending) discard(pending);
      pending = item;
      if (!scheduled) scheduled = requestAnimationFrame(paint);
    },
    dispose() {
      disposed = true;
      if (scheduled) cancelAnimationFrame(scheduled);
      scheduled = 0;
      if (pending) { discard(pending); pending = null; }
      document.removeEventListener("visibilitychange", hidden);
    }
  };
}
