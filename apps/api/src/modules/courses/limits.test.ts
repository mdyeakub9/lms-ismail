import { describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ INSTRUCTOR_WRITES_PER_MINUTE: "3", ADMIN_WRITES_PER_MINUTE: "1" });

describe("write limits (REQ-API-020, 021)", () => {
  it("not allowed: more than the set number of course changes per minute per instructor", async () => {
    const api = as(t, (await loggedIn(t, "INSTRUCTOR")).token);
    const id = (await api.post("/instructor/courses", { title: "Limited" })).body.id as string;
    expect((await api.patch(`/instructor/courses/${id}`, { title: "Two" })).status).toBe(200);
    expect((await api.patch(`/instructor/courses/${id}`, { title: "Three" })).status).toBe(200);
    const res = await api.patch(`/instructor/courses/${id}`, { title: "Four" });
    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
    // Reading is not limited by the write counter.
    expect((await api.get(`/instructor/courses/${id}`)).status).toBe(200);
    // Another instructor has their own count.
    const other = as(t, (await loggedIn(t, "INSTRUCTOR")).token);
    expect((await other.post("/instructor/courses", { title: "Mine" })).status).toBe(201);
  });

  it("not allowed: admin review actions share the admin write limit", async () => {
    const api = as(t, (await loggedIn(t, "ADMIN")).token);
    const zero = "00000000-0000-4000-8000-000000000000";
    expect((await api.post(`/admin/courses/${zero}/approve`)).status).toBe(404);
    expect((await api.post(`/admin/courses/${zero}/approve`)).status).toBe(429);
  });
});
