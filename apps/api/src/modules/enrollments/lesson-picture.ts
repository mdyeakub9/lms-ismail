import { YouTubeVideoIdSchema } from "@lms/shared";
import type { Redis } from "../../lib/redis.js";

// The YouTube picture of a video (REQ-API-027, 035). This is the API's only call to
// another site's web address. The host is fixed and the ID is checked, so nothing
// a person typed can point it anywhere else.

const KEEP_SECONDS = 24 * 60 * 60;
/** After a failure YouTube is asked again only after a while. */
const RETRY_SECONDS = 5 * 60;
const MAX_BYTES = 200_000;
const TIMEOUT_MS = 5_000;
/** Both exist for every video. The large one has black bars above and below. */
const FILES = { small: "mqdefault.jpg", large: "hqdefault.jpg" } as const;

const isJpeg = (bytes: Buffer) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** The picture as a JPEG, or null when there is none. Callers check access first. */
export async function videoPicture(redis: Redis, videoId: string, size: keyof typeof FILES = "small"): Promise<Buffer | null> {
  const id = YouTubeVideoIdSchema.safeParse(videoId);
  if (!id.success) return null;
  const key = size === "small" ? `video-picture:${id.data}` : `video-picture:${size}:${id.data}`;
  const kept = await redis.getBuffer(key);
  if (kept) return kept.length > 0 ? kept : null;
  const picture = await download(id.data, FILES[size]);
  await redis.set(key, picture ?? Buffer.alloc(0), "EX", picture ? KEEP_SECONDS : RETRY_SECONDS);
  return picture;
}

async function download(id: string, file: string): Promise<Buffer | null> {
  try {
    const res = await fetch(`https://i.ytimg.com/vi/${id}/${file}`, {
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok || !res.body) {
      await res.body?.cancel();
      return null;
    }
    const parts: Uint8Array[] = [];
    let size = 0;
    // Leaving the loop early closes the connection.
    for await (const part of res.body) {
      size += part.length;
      if (size > MAX_BYTES) return null;
      parts.push(part);
    }
    const bytes = Buffer.concat(parts);
    return isJpeg(bytes) ? bytes : null;
  } catch {
    // No connection or too slow: the lesson works without a picture. Not logged, because the address holds the video ID.
    return null;
  }
}
