/**
 * Keeps one answer for `ttlMs`, shares one request between visitors who ask at
 * the same time, and keeps showing the last good answer while the source fails
 * (REQ-LND-008). Only for data that is the same for every visitor.
 */
export function memo<T>(load: () => Promise<T>, ttlMs: number, now: () => number = Date.now): () => Promise<T> {
  let last: { value: T; at: number } | null = null;
  let running: Promise<T> | null = null;
  return () => {
    if (last && now() - last.at < ttlMs) return Promise.resolve(last.value);
    running ??= load()
      .then((value) => {
        last = { value, at: now() };
        return value;
      })
      .catch((error: unknown) => {
        if (!last) throw error;
        // Try again after another `ttlMs`, not on every page view.
        last = { value: last.value, at: now() };
        return last.value;
      })
      .finally(() => {
        running = null;
      });
    return running;
  };
}
