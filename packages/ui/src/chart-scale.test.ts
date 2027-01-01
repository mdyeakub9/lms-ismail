import { describe, expect, it } from "vitest";
import { niceMax } from "./chart-scale.js";

describe("niceMax", () => {
  it("rounds up to a number that reads well", () => {
    expect([0, 1, 3, 9, 11, 45, 100, 730, 81_000].map(niceMax)).toEqual([2, 2, 4, 10, 12, 50, 100, 800, 100_000]);
  });
});
