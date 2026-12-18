import { describe, expect, it } from "vitest";
import { setupTestApp, uniqueEmail } from "../../test/helpers.js";
import { as, createAccount, loggedIn } from "../../test/accounts.js";

const t = setupTestApp({ ADMIN_WRITES_PER_MINUTE: "3", IMPORT_PER_HOUR: "2" });

describe("admin rate limits (REQ-API-016, 018)", () => {
  it("limits write actions per admin", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const student = await createAccount(t, "STUDENT");
    const api = as(t, admin.token);
    for (let i = 0; i < 3; i++) expect((await api.post(`/admin/users/${student.user.id}/block`)).status).toBe(200);
    const limited = await api.post("/admin/users", { role: "STUDENT", name: "X", email: uniqueEmail() });
    expect(limited.status).toBe(429);
    expect(limited.headers["retry-after"]).toBeDefined();
    // Reading is not limited by the write limit.
    expect((await api.get("/admin/dashboard")).status).toBe(200);
  });

  it("limits CSV imports per admin", async () => {
    const admin = await loggedIn(t, "ADMIN");
    const api = as(t, admin.token);
    const csv = () => `name,email\nA,${uniqueEmail()}\n`;
    expect((await api.post("/admin/students/import", { csv: csv() })).status).toBe(200);
    expect((await api.post("/admin/students/import", { csv: csv() })).status).toBe(200);
    expect((await api.post("/admin/students/import", { csv: csv() })).status).toBe(429);
  });
});
