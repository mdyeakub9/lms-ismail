import { randomBytes } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DATABASE_URL } from "../test/urls.js";
import { prepareAppRole } from "./app-role.js";

describe("database user of the API (REQ-GLB-SEC-009)", () => {
  // A quote in the password: PostgreSQL has to escape it.
  const password = `it's-${randomBytes(16).toString("hex")}`;
  let app: Client;

  beforeAll(async () => {
    await prepareAppRole(TEST_DATABASE_URL, "first-password-to-be-replaced");
    await prepareAppRole(TEST_DATABASE_URL, password); // Runs on every deployment.
    const url = new URL(TEST_DATABASE_URL);
    app = new Client({ host: url.hostname, port: Number(url.port), database: url.pathname.slice(1), user: "lms_app", password });
    await app.connect();
  });
  afterAll(async () => app.end());

  it("can read and change rows", async () => {
    await expect(app.query("SELECT count(*) FROM users")).resolves.toBeDefined();
    await expect(app.query("UPDATE users SET name = name WHERE false")).resolves.toBeDefined();
  });

  it.each([
    ["create a table", "CREATE TABLE not_allowed (id int)"],
    ["drop a table", "DROP TABLE users"],
    ["change an audit entry", "UPDATE audit_logs SET ip = '1.2.3.4'"],
    ["delete an audit entry", "DELETE FROM audit_logs"],
    ["read the migration table", "SELECT * FROM _prisma_migrations"],
    ["create a role", "CREATE ROLE not_allowed"],
  ])("is not allowed to %s", async (_name, sql) => {
    await expect(app.query(sql)).rejects.toMatchObject({ code: "42501" });
  });
});
