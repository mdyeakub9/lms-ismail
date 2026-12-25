import { describe, expect, it } from "vitest";
import { dayFormatter, lastDays } from "./local-days.js";

describe("calendar days (REQ-API-028)", () => {
  it("follow the site's time zone, not UTC", () => {
    // 19:30 UTC is already the next day in Dhaka (UTC+6).
    const now = new Date("2026-12-31T19:30:00Z");
    expect(dayFormatter("Asia/Dhaka")(now)).toBe("2027-01-01");
    expect(lastDays(now, "Asia/Dhaka", 3)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]);
    expect(lastDays(now, "UTC", 2)).toEqual(["2026-12-30", "2026-12-31"]);
  });

  it("do not skip or repeat a day when the clock changes", () => {
    const days = lastDays(new Date("2026-04-05T12:00:00Z"), "Europe/Berlin", 30);
    expect(new Set(days).size).toBe(30);
    expect(days[0]).toBe("2026-03-07");
  });
});
