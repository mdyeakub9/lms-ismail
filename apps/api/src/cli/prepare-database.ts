// REQ-GLB-SEC-009: gives the API its own database user with few rights.
// Runs after every migration, as the owner of the database (docker/coolify.compose.yml).
// Usage: DATABASE_URL=<owner> APP_DB_PASSWORD=<password> node dist/cli/prepare-database.js
import { prepareAppRole } from "../lib/app-role.js";

const databaseUrl = process.env.DATABASE_URL;
const password = process.env.APP_DB_PASSWORD;

if (!databaseUrl || !password || password.length < 16) {
  console.error("DATABASE_URL and APP_DB_PASSWORD (16+ characters) are required.");
  process.exitCode = 1;
} else {
  prepareAppRole(databaseUrl, password).then(
    () => console.log("Database user of the API is ready."),
    (error: unknown) => {
      // The code only: a database message could repeat a value.
      const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
      console.error(`Could not prepare the database (${code}).`);
      process.exitCode = 1;
    },
  );
}
