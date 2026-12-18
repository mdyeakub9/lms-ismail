import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createDb } from "./lib/db.js";
import { createSmtpMailer } from "./lib/mailer.js";
import { createRedis } from "./lib/redis.js";

const env = loadEnv();
const app = createApp({
  env,
  db: createDb(env.DATABASE_URL),
  redis: createRedis(env.REDIS_URL),
  mailer: createSmtpMailer(env.SMTP_URL, env.MAIL_FROM),
});

app.listen(env.API_PORT, () => {
  // Log nothing derived from the environment (REQ-GLB-SEC-010).
  console.log("api started");
});
