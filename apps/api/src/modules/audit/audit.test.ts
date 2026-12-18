import { describe, expect, it } from "vitest";
import { setupTestApp } from "../../test/helpers.js";
import { writeAudit } from "./index.js";

const t = setupTestApp();

describe("audit log (REQ-API-014)", () => {
  it("is append-only: the database refuses updates and deletes", async () => {
    await writeAudit(t.db, { action: "LOGOUT", actorId: null, details: { test: true } });
    const entry = await t.db.auditLog.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
    await expect(t.db.auditLog.update({ where: { id: entry.id }, data: { ip: "1.2.3.4" } })).rejects.toThrow();
    await expect(t.db.auditLog.delete({ where: { id: entry.id } })).rejects.toThrow();
  });
});
