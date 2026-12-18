// Local test services only (docker/docker-compose.yml, or CI service containers).
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://lms:lms_local_only@127.0.0.1:5432/lms_test";
export const TEST_REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379/15";
