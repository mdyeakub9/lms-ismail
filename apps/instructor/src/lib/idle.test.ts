import { afterEach, describe, expect, it, vi } from "vitest";
import { IDLE_LIMIT_MS, watchIdle } from "./idle.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("idle logout (REQ-INS-008)", () => {
  it("is 30 minutes", () => {
    expect(IDLE_LIMIT_MS).toBe(30 * 60 * 1000);
  });

  it("fires after the limit without activity, and activity restarts the wait", () => {
    vi.useFakeTimers();
    const target = new EventTarget() as unknown as Window;
    const onIdle = vi.fn();
    const stop = watchIdle(onIdle, 10_000, target);
    vi.advanceTimersByTime(9_000);
    target.dispatchEvent(new Event("keydown"));
    vi.advanceTimersByTime(9_000);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_500);
    expect(onIdle).toHaveBeenCalledTimes(1);
    stop();
  });

  it("stops watching when stopped", () => {
    vi.useFakeTimers();
    const onIdle = vi.fn();
    const stop = watchIdle(onIdle, 1_000, new EventTarget() as unknown as Window);
    stop();
    vi.advanceTimersByTime(5_000);
    expect(onIdle).not.toHaveBeenCalled();
  });
});
