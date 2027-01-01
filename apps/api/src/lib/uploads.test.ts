import { createServer, type AddressInfo, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { loadEnv } from "../config/env.js";
import { testEnvVars } from "../test/helpers.js";
import { createS3Store, signedUrl } from "./file-store.js";
import { createClamdScanner } from "./malware-scan.js";

describe("signed links (REQ-API-070)", () => {
  it("signs as in Amazon's published example", () => {
    // docs.aws.amazon.com, "Authenticating Requests: Using Query Parameters". Example keys, not real ones.
    const url = signedUrl(
      {
        bucketUrl: "https://examplebucket.s3.amazonaws.com",
        region: "us-east-1",
        keyId: ["AKIAIOSFODNN7", "EXAMPLE"].join(""),
        secret: ["wJalrXUtnFEMI/K7MDENG/bPxRfiCY", "EXAMPLEKEY"].join(""),
      },
      "GET",
      "test.txt",
      new Date("2013-05-24T00:00:00Z"),
      86400,
    );
    expect(url).toMatch(/&X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
  });

  it("gives the same link for 10 minutes, valid for 30, and never the secret", () => {
    let now = new Date("2026-12-25T10:01:00Z");
    const store = createS3Store({ bucketUrl: "https://files.example.com/lms/", region: "eu", keyId: "id", secret: "top-secret" }, () => now);
    const link = store.linkTo("covers/a.webp");
    expect(link).toContain("https://files.example.com/lms/covers/a.webp?");
    expect(link).toContain("X-Amz-Date=20261225T100000Z&X-Amz-Expires=1800&");
    expect(link).not.toContain("top-secret");
    now = new Date("2026-12-25T10:09:59Z");
    expect(store.linkTo("covers/a.webp")).toBe(link);
    now = new Date("2026-12-25T10:10:00Z");
    expect(store.linkTo("covers/a.webp")).not.toBe(link);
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
  const all = { STORAGE_BUCKET_URL: "https://files.example.com/lms", STORAGE_REGION: "eu", STORAGE_KEY_ID: "id", STORAGE_SECRET: "s", CLAMAV_HOST: "scan" };

  it("needs all of them or none, in production too", () => {
    expect(() => loadEnv(testEnvVars())).not.toThrow();
    expect(() => loadEnv(testEnvVars({ ...all, NODE_ENV: "production" }))).not.toThrow();
    expect(() => loadEnv(testEnvVars({ NODE_ENV: "production" }))).not.toThrow();
    expect(() => loadEnv(testEnvVars({ CLAMAV_HOST: "scan" }))).toThrow(/STORAGE_BUCKET_URL.*STORAGE_SECRET/);
    expect(() => loadEnv(testEnvVars({ ...all, CLAMAV_HOST: "" }))).toThrow(/: CLAMAV_HOST$/);
  });
});
