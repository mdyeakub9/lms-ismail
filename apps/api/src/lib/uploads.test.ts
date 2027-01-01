import { mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer, type AddressInfo, type Server } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import sharp from "sharp";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadEnv } from "../config/env.js";
import { setupTestApp, testEnvVars } from "../test/helpers.js";
import { createFolderStore } from "./file-store.js";
import { createClamdScanner } from "./malware-scan.js";
import { storePicture } from "./pictures.js";

const KEY = "covers/0d3b1c52-6f0e-4b52-9a55-0c9b8f2f7a10.webp";
const OTHER = "team/0d3b1c52-6f0e-4b52-9a55-0c9b8f2f7a11.webp";
const ring = (id: string) => ({ id, key: Buffer.from(id.repeat(40)) });

describe("picture storage and links (REQ-API-070)", () => {
  const folder = mkdtempSync(path.join(tmpdir(), "lms-files-"));
  let now = new Date("2027-01-01T10:01:00Z");
  const settings = { folder, publicUrl: "https://api.example.com/files/", keys: [ring("a")] };
  const store = createFolderStore(settings, () => now);
  const t = setupTestApp({ PICTURES_PER_MINUTE: "30", RATE_LIMIT_PER_MINUTE: "1" }, { files: store });
  beforeEach(() => void (now = new Date("2027-01-01T10:01:00Z")));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));
  const pathOf = (link: string) => link.replace("https://api.example.com", "");

  it("gives the same link for 10 minutes, valid for 30 at most, and never a key", () => {
    const link = store.linkTo(KEY);
    expect(link).toMatch(new RegExp(`^https://api\\.example\\.com/files/${KEY}\\?expires=${Date.parse("2027-01-01T10:30:00Z")}&signature=[0-9a-f]{64}$`));
    now = new Date("2027-01-01T10:09:59Z");
    expect(store.linkTo(KEY)).toBe(link);
    now = new Date("2027-01-01T10:10:00Z");
    expect(store.linkTo(KEY)).not.toBe(link);
  });

  it("keeps a picture for a store that starts again, and shows it through its link", async () => {
    await store.put(KEY, Buffer.from("picture"));
    const again = createFolderStore(settings, () => now);
    const res = await request(t.app).get(pathOf(again.linkTo(KEY)));
    expect(res.status).toBe(200);
    expect(res.body.toString()).toBe("picture");
    expect(res.headers["content-type"]).toBe("image/webp");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["cache-control"]).toMatch(/^private/);
    expect(res.headers["cross-origin-resource-policy"]).toBe("same-site");
    // Only the finished picture is there, readable by this user alone.
    expect(readdirSync(path.join(folder, "covers"))).toEqual([path.basename(KEY)]);
    if (process.platform !== "win32") expect(statSync(path.join(folder, KEY)).mode & 0o777).toBe(0o600);
    await store.delete(KEY);
    await store.delete(KEY);
    expect((await request(t.app).get(pathOf(store.linkTo(KEY)))).status).toBe(404);
  });

  it("not allowed: no signature, a changed or expired link, another picture, another file", async () => {
    await store.put(KEY, Buffer.from("picture"));
    await store.put(OTHER, Buffer.from("other"));
    const link = pathOf(store.linkTo(KEY));
    const query = link.split("?")[1]!;
    const expires = Number(new URLSearchParams(query).get("expires"));
    const signature = new URLSearchParams(query).get("signature")!;
    const bad = [
      `/files/${KEY}`,
      `/files/${OTHER}?${query}`,
      `/files/${KEY}?expires=${expires + 1000}&signature=${signature}`,
      `/files/${KEY}?expires=${expires}&signature=${"0".repeat(64)}`,
      `${link}&x=1`,
      `/files/covers/..%2F..%2Fpackage.json?${query}`,
      `/files/covers?${query}`,
      pathOf(createFolderStore({ ...settings, keys: [ring("b")] }, () => now).linkTo(KEY)),
    ];
    for (const url of bad) {
      const res = await request(t.app).get(url);
      // 429 for an address that is no picture link at all: it falls under the global limit, which is 1 here.
      expect([404, 429], url).toContain(res.status);
      expect(JSON.stringify(res.body), url).not.toContain("picture");
    }
    expect((await request(t.app).get(link)).status).toBe(200);
    now = new Date("2027-01-01T10:30:00Z");
    expect((await request(t.app).get(link)).status).toBe(404);
  });

  it("writes, deletes and signs only its own names", async () => {
    for (const key of ["../x.webp", "covers/../../x.webp", "covers/a.webp", "/etc/passwd", `${KEY}/x`, `other/${KEY.slice(7)}`]) {
      await expect(store.put(key, Buffer.from("x")), key).rejects.toThrow("not a picture name");
      await expect(store.delete(key), key).rejects.toThrow("not a picture name");
      expect(() => store.linkTo(key), key).toThrow("not a picture name");
      expect(await store.open(key, "1", "x"), key).toBeNull();
    }
  });

  it("still accepts links of the old key after a rotation", async () => {
    await store.put(KEY, Buffer.from("picture"));
    const query = new URL(store.linkTo(KEY)).searchParams;
    const rotated = createFolderStore({ ...settings, keys: [ring("b"), ring("a")] }, () => now);
    expect((await rotated.open(KEY, query.get("expires")!, query.get("signature")!))?.toString()).toBe("picture");
  });

  it("does not put the path in an error", async () => {
    const file = path.join(folder, "not-a-folder");
    writeFileSync(file, "");
    const broken = createFolderStore({ ...settings, folder: file });
    await expect(broken.put(KEY, Buffer.from("x"))).rejects.toThrow(/^file storage: E[A-Z]+$/);
  });

  it("has its own limit, apart from the one of the other routes", async () => {
    const link = pathOf(store.linkTo(KEY));
    for (let i = 0; i < 30; i++) expect((await request(t.app).get(link)).status).not.toBe(429);
    expect((await request(t.app).get(link)).status).toBe(429);
    expect((await request(t.app).get("/health")).status).toBe(200);
  });
});

describe("size of stored pictures (REQ-API-070)", () => {
  const kind = { limits: { minWidth: 10, minHeight: 10, maxPixels: 40_000_000 }, width: 960, height: 540, keep: "centre" as const };
  async function stored(source: Buffer) {
    let result = Buffer.alloc(0);
    const files = { put: async (_key: string, bytes: Buffer) => void (result = Buffer.from(bytes)), delete: async () => undefined, linkTo: () => "", open: async () => null };
    await storePicture({ files, scanner: { isClean: async () => true } }, source, kind, KEY);
    return { bytes: result.length, ...(await sharp(result).metadata()) };
  }

  it("keeps the full size of a simple picture, under 20 KB", async () => {
    const plain = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#0e5a4a" } }).jpeg().toBuffer();
    const result = await stored(plain);
    expect(result).toMatchObject({ width: 960, height: 540 });
    expect(result.bytes).toBeLessThanOrEqual(20_000);
  });

  it("never stores more than 50 KB, in the same shape, even for pure noise", async () => {
    const noise = await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#808080", noise: { type: "gaussian", mean: 128, sigma: 80 } } }).jpeg().toBuffer();
    const result = await stored(noise);
    expect(result.bytes).toBeLessThanOrEqual(50_000);
    expect(result.width).toBeGreaterThan(100);
    expect(Math.abs(result.width / result.height - 16 / 9)).toBeLessThan(0.02);
  });
});

describe("malware scanner (REQ-API-070)", () => {
  let server: Server | undefined;
  afterEach(() => void server?.close());

  /** A stand-in for clamd that gives one answer once the whole file has arrived. */
  async function scannerThatSays(answer: string | null, received: Buffer[] = []) {
    server = createServer((socket) => {
      socket.on("error", () => undefined);
      socket.on("data", (part) => {
        received.push(Buffer.from(part));
        if (answer !== null && Buffer.concat(received).subarray(-4).equals(Buffer.alloc(4))) socket.end(answer);
      });
    });
    await new Promise<void>((done) => server!.listen(0, "127.0.0.1", done));
    return createClamdScanner("127.0.0.1", (server.address() as AddressInfo).port, 300);
  }

  it("sends the whole file and reads the answer", async () => {
    const received: Buffer[] = [];
    expect(await (await scannerThatSays("stream: OK\0", received)).isClean(Buffer.from("hello"))).toBe(true);
    expect(Buffer.concat(received).toString("latin1")).toBe("zINSTREAM\0\0\0\0\x05hello\0\0\0\0");
    server?.close();
    expect(await (await scannerThatSays("stream: Eicar-Test-Signature FOUND\0")).isClean(Buffer.from("x"))).toBe(false);
  });

  it("never says clean without a clear answer", async () => {
    for (const answer of ["", "INSTREAM size limit exceeded. ERROR\0", "stream: OK", null]) {
      await expect((await scannerThatSays(answer)).isClean(Buffer.from("x"))).rejects.toThrow();
      server?.close();
    }
    await expect(createClamdScanner("127.0.0.1", 1, 300).isClean(Buffer.from("x"))).rejects.toThrow();
  });
});

describe("upload settings (REQ-API-070)", () => {
  const both = { FILES_DIR: "/data/files", FILES_URL: "https://api.example.com/files" };

  it("needs the folder and its address together, or neither", () => {
    expect(() => loadEnv(testEnvVars({ NODE_ENV: "production" }))).not.toThrow();
    expect(() => loadEnv(testEnvVars({ ...both, NODE_ENV: "production" }))).not.toThrow();
    expect(() => loadEnv(testEnvVars({ ...both, FILES_URL: "" }))).toThrow(/: FILES_URL$/);
    expect(() => loadEnv(testEnvVars({ ...both, FILES_DIR: "" }))).toThrow(/: FILES_DIR$/);
    expect(() => loadEnv(testEnvVars({ ...both, FILES_URL: "https://api.example.com" }))).toThrow(/FILES_URL/);
  });
});
