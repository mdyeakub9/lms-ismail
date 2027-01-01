import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDb } from "./lib/db.js";
import { createS3Store } from "./lib/file-store.js";
import { createSmtpMailer } from "./lib/mailer.js";
import { createClamdScanner } from "./lib/malware-scan.js";
import { createRedis } from "./lib/redis.js";

const env = loadEnv();
const { STORAGE_BUCKET_URL: bucketUrl, STORAGE_REGION: region, STORAGE_KEY_ID: keyId, STORAGE_SECRET: secret } = env;
const app = createApp({
  env,
  db: createDb(env.DATABASE_URL),
  redis: createRedis(env.REDIS_URL),
  mailer: createSmtpMailer(env.SMTP_URL, env.MAIL_FROM),
  files: bucketUrl && region && keyId && secret ? createS3Store({ bucketUrl, region, keyId, secret }) : null,
  scanner: env.CLAMAV_HOST ? createClamdScanner(env.CLAMAV_HOST, env.CLAMAV_PORT) : null,
});

app.listen(env.API_PORT, () => {
  // Log nothing derived from the environment (REQ-GLB-SEC-010).
  console.log("api started");
});
