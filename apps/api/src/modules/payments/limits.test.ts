import { describe, expect, it } from "vitest";
import { formatMoney, moneyInputValue, parseMoney } from "@lms/shared";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";
import { monthStart } from "./totals.js";

const t = setupTestApp({ PAYMENTS_PER_HOUR: "2", PAYMENT_MAX_METHODS: "1" });

describe("payment limits (REQ-API-041, 044)", () => {
  it("not allowed: more than the set number of payments per hour per student", async () => {
    const api = as(t, (await loggedIn(t, "STUDENT")).token);
    const id = "00000000-0000-4000-8000-000000000000";
    const send = () => api.post("/student/payments", { courseId: id, methodId: id, transactionId: "ABCD1", seenPriceMinor: 1, seenCurrency: "BDT" });
    expect((await send()).status).toBe(404);
    expect((await send()).status).toBe(404);
    expect((await send()).status).toBe(429);
  });

  it("not allowed: more payment methods than the limit", async () => {
    await t.db.paymentMethod.create({ data: { name: "One", instructions: "x", position: 0 } });
    const api = as(t, (await loggedIn(t, "SUPER_ADMIN")).token);
    expect((await api.post("/admin/payment-methods", { name: "Two", instructions: "x" })).body).toEqual({ error: "limit_reached" });
  });
});

describe("month start in a time zone (REQ-API-045)", () => {
  it("uses the local month, not the UTC month", () => {
    const at = (now: string, zone: string) => monthStart(new Date(now), zone).toISOString();
    expect(at("2026-12-31T19:00:00Z", "Asia/Dhaka")).toBe("2026-12-31T18:00:00.000Z");
    expect(at("2026-12-31T17:59:59Z", "Asia/Dhaka")).toBe("2026-11-30T18:00:00.000Z");
    expect(at("2026-07-15T12:00:00Z", "Europe/Rome")).toBe("2026-06-30T22:00:00.000Z");
    expect(at("2026-07-15T12:00:00Z", "America/New_York")).toBe("2026-07-01T04:00:00.000Z");
  });
});

describe("money text (REQ-API-040)", () => {
  it("formats and parses without rounding", () => {
    expect(formatMoney(150_050, "BDT")).toBe("BDT 1,500.50");
    expect(moneyInputValue(150_050, "BDT")).toBe("1500.50");
    expect(parseMoney("1,500.5", "BDT")).toBe(150_050);
    expect(parseMoney("0", "BDT")).toBe(0);
    for (const bad of ["", "-1", "1.555", "1e3", "12,34", "10000000"]) expect(parseMoney(bad, "BDT"), bad).toBeNull();
  });
});
