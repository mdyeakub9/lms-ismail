import { execFileSync } from "node:child_process";
import { Redis } from "ioredis";
import { TEST_DATABASE_URL, TEST_REDIS_URL } from "./urls.js";

// Brings the test database to the latest migration and clears the test Redis.
// Needs local PostgreSQL and Redis: `docker compose -f docker/docker-compose.yml up -d`.
export default async function setup() {
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "ignore",
  });
  const redis = new Redis(TEST_REDIS_URL);
  await redis.flushdb();
  redis.disconnect();
}
