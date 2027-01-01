import { Client } from "pg";

// REQ-GLB-SEC-009: the API uses a database user ("lms_app") that can only read
// and change rows. The tables belong to another user, the owner, who is used
// for migrations only.

// The SQL text is fixed. The password is a parameter, and PostgreSQL quotes it itself (%L).
const ROLE_SQL = `DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lms_app') THEN
    CREATE ROLE lms_app;
  END IF;
  EXECUTE format('ALTER ROLE lms_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', current_setting('lms.app_password'));
END $$`;

// REQ-API-014: audit entries are never changed or deleted by the API.
const RIGHTS_SQL = `
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO lms_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO lms_app;
REVOKE ALL ON _prisma_migrations FROM lms_app;
REVOKE UPDATE, DELETE ON audit_logs FROM lms_app;`;

/** Creates the user of the API, or updates its password and its rights on new tables. */
export async function prepareAppRole(ownerUrl: string, appPassword: string): Promise<void> {
  const client = new Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('lms.app_password', $1, true)", [appPassword]);
    await client.query(ROLE_SQL);
    await client.query(RIGHTS_SQL);
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}
