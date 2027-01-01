import { createHmac, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { safeEqual, type Key } from "./crypto.js";

// Private picture storage (REQ-API-070, REQ-GLB-SEC-007): one folder on our own
// server. Browsers get a picture only from the API, with a link that is signed
// for one picture and stops working after a while. Links and keys are never logged.

export interface FileStore {
  put(key: string, bytes: Buffer): Promise<void>;
  delete(key: string): Promise<void>;
  /** A short-lived link that lets a browser load the file. */
  linkTo(key: string): string;
  /** The file behind a link, or null when the link is wrong or expired, or the file is gone. */
  open(key: string, expires: string, signature: string): Promise<Buffer | null>;
}

export interface FolderSettings {
  folder: string;
  /** Public address of the pictures: the API's own address followed by /files. */
  publicUrl: string;
  /** The first key signs, the others are still accepted (REQ-GLB-SEC-010). */
  keys: readonly Key[];
}

/** The only names there are. No other path of the server can be written, read or signed. */
const KEY = /^(covers|team)\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/;

/** A link works for this long at most … */
const LINK_MS = 30 * 60 * 1000;
/** … and stays the same for this long, so browsers do not load a picture again on every page. */
const SAME_LINK_MS = 10 * 60 * 1000;

const codeOf = (error: unknown) => (error instanceof Error && "code" in error ? String(error.code) : "unknown error");

/** Messages of the file system hold the path, so the message that is logged has only the code. */
async function withoutPath<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new Error(`file storage: ${codeOf(error)}`, { cause: error });
  }
}

export function createFolderStore({ folder, publicUrl, keys }: FolderSettings, now: () => Date = () => new Date()): FileStore {
  const root = path.resolve(folder);
  const base = publicUrl.replace(/\/$/, "");
  // A key of its own, so that a signed link can never be taken for a login token or the other way round.
  const signingKeys = keys.map(({ key }) => createHmac("sha256", key).update("picture links").digest());
  const sign = (signingKey: Buffer, key: string, expires: string) =>
    createHmac("sha256", signingKey).update(`${key}\n${expires}`).digest("hex");

  function pathOf(key: string): string {
    if (!KEY.test(key)) throw new Error("file storage: not a picture name");
    return path.join(root, key);
  }

  return {
    async put(key, bytes) {
      const target = pathOf(key);
      // Written beside it first, so a picture is there completely or not at all.
      const part = `${target}.${randomUUID()}.part`;
      await withoutPath(async () => {
        await mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
        try {
          await writeFile(part, bytes, { mode: 0o600, flag: "wx" });
          await rename(part, target);
        } catch (error) {
          await rm(part, { force: true });
          throw error;
        }
      });
    },

    async delete(key) {
      const target = pathOf(key);
      await withoutPath(() => rm(target, { force: true }));
    },

    linkTo(key) {
      const [current] = signingKeys;
      if (!current) throw new Error("no signing key");
      pathOf(key);
      const expires = String(Math.floor(now().getTime() / SAME_LINK_MS) * SAME_LINK_MS + LINK_MS);
      return `${base}/${key}?expires=${expires}&signature=${sign(current, key, expires)}`;
    },

    async open(key, expires, signature) {
      if (!KEY.test(key) || !signingKeys.some((k) => safeEqual(sign(k, key, expires), signature))) return null;
      if (!(Number(expires) > now().getTime())) return null;
      return await withoutPath(() =>
        readFile(pathOf(key)).catch((error: unknown) => {
          if (codeOf(error) === "ENOENT") return null;
          throw error;
        }),
      );
    },
  };
}
