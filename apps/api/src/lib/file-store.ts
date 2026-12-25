import { createHash, createHmac } from "node:crypto";

// Private file storage (REQ-API-070, REQ-GLB-SEC-007): one bucket behind the S3
// protocol (Hetzner Object Storage in production). Every request uses a link
// that is signed for one file and one method and stops working after a while.
// Links and keys are never logged.

export interface FileStore {
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
  /** A short-lived link that lets a browser load the file. */
  linkTo(key: string): string;
}

export interface S3Settings {
  /** Address of the bucket, e.g. https://fsn1.your-objectstorage.com/lms-files */
  bucketUrl: string;
  region: string;
  keyId: string;
  secret: string;
}

/** A link works for this long … */
const LINK_SECONDS = 30 * 60;
/** … and stays the same for this long, so browsers do not load a picture again on every page. */
const SAME_LINK_SECONDS = 10 * 60;
const REQUEST_SECONDS = 60;
const TIMEOUT_MS = 10_000;

const hmac = (key: string | Buffer, value: string) => createHmac("sha256", key).update(value).digest();

/** AWS Signature Version 4 in the query string, with the host as the only signed header. */
export function signedUrl(settings: S3Settings, method: "GET" | "PUT" | "DELETE", key: string, at: Date, seconds: number): string {
  const url = new URL(`${settings.bucketUrl.replace(/\/$/, "")}/${key}`);
  const time = at.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const day = time.slice(0, 8);
  const scope = `${day}/${settings.region}/s3/aws4_request`;
  // Already in the alphabetical order the signature needs.
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${settings.keyId}/${scope}`],
    ["X-Amz-Date", time],
    ["X-Amz-Expires", String(seconds)],
    ["X-Amz-SignedHeaders", "host"],
  ]
    .map(([name, value]) => `${name}=${encodeURIComponent(value ?? "")}`)
    .join("&");
  const request = [method, url.pathname, query, `host:${url.host}`, "", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", time, scope, createHash("sha256").update(request).digest("hex")].join("\n");
  const signingKey = [settings.region, "s3", "aws4_request"].reduce(hmac, hmac(`AWS4${settings.secret}`, day));
  return `${url.origin}${url.pathname}?${query}&X-Amz-Signature=${hmac(signingKey, toSign).toString("hex")}`;
}

export function createS3Store(settings: S3Settings, now: () => Date = () => new Date()): FileStore {
  async function send(method: "PUT" | "DELETE", key: string, init: RequestInit = {}): Promise<void> {
    const res = await fetch(signedUrl(settings, method, key, now(), REQUEST_SECONDS), {
      ...init,
      method,
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    await res.body?.cancel();
    // The message holds the status only: the answer can repeat the address.
    if (!res.ok) throw new Error(`file storage answered ${res.status}`);
  }
  return {
    put: (key, bytes, contentType) =>
      send("PUT", key, {
        body: new Uint8Array(bytes),
        headers: { "Content-Type": contentType, "Cache-Control": "private, max-age=31536000, immutable" },
      }),
    delete: (key) => send("DELETE", key),
    linkTo(key) {
      const step = SAME_LINK_SECONDS * 1000;
      return signedUrl(settings, "GET", key, new Date(Math.floor(now().getTime() / step) * step), LINK_SECONDS);
    },
  };
}
