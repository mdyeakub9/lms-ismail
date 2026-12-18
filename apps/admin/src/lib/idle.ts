// REQ-ADM-012: the portal logs out by itself after 30 minutes without activity.

export const IDLE_LIMIT_MS = 30 * 60 * 1000;
const EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "mousemove"] as const;

/** Calls `onIdle` once after `limitMs` without user activity. Returns a stop function. */
export function watchIdle(onIdle: () => void, limitMs = IDLE_LIMIT_MS, target: Pick<Window, "addEventListener" | "removeEventListener"> = window): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  const reset = () => {
    const now = Date.now();
    // mousemove fires often; restarting the timer once a second is enough.
    if (timer !== undefined && now - last < 1000) return;
    last = now;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(onIdle, limitMs);
  };
  reset();
  for (const name of EVENTS) target.addEventListener(name, reset, { passive: true });
  return () => {
    if (timer !== undefined) clearTimeout(timer);
    for (const name of EVENTS) target.removeEventListener(name, reset);
  };
}
