// REQ-API-015: creates a Super Admin from the server's command line.
// Usage: pnpm --filter @lms/api create-super-admin [--allow-additional]
// The password is typed at a hidden prompt; it is never an argument or a file.
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { EmailSchema, NameSchema, PasswordSchema } from "@lms/shared";
import { loadEnv } from "../config/env.js";
import { safeEqual } from "../lib/crypto.js";
import { createDb } from "../lib/db.js";
import { RateLimiter } from "../lib/rate-limit.js";
import { createRedis } from "../lib/redis.js";
import { createSuperAdmin } from "../modules/auth/index.js";

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY) return reject(new Error("Run this in an interactive terminal."));
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char: string) => {
      if (char === "\r" || char === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (char === "\u0003") {
        stdin.setRawMode(false);
        reject(new Error("Cancelled."));
      } else if (char === "\u007f") {
        value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const allowAdditional = process.argv.includes("--allow-additional");
  const env = loadEnv();
  const rl = createInterface({ input: stdin, output: stdout });
  const name = NameSchema.parse(await rl.question("Name: "));
  const email = EmailSchema.parse(await rl.question("Email: "));
  rl.close();
  const password = PasswordSchema.parse(await readHidden("Password (10+ characters): "));
  if (!safeEqual(await readHidden("Repeat password: "), password)) throw new Error("Passwords do not match.");

  const db = createDb(env.DATABASE_URL);
  const redis = createRedis(env.REDIS_URL);
  try {
    await createSuperAdmin(
      {
        env,
        db,
        redis,
        limiter: new RateLimiter(redis),
        mailer: { send: async () => {} },
        now: () => new Date(),
      },
      { name, email, password, allowAdditional },
    );
    console.log("Super Admin created. Two-step login is optional: switch it on under My account.");
  } finally {
    await db.$disconnect();
    redis.disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error && !("issues" in error) ? error.message : "Invalid input.");
  process.exitCode = 1;
});
