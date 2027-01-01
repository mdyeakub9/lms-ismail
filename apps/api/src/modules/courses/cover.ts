import { randomUUID } from "node:crypto";
import { COVER_LIMITS } from "@lms/shared";
import sharp from "sharp";
import { HttpError } from "../../lib/errors.js";
import type { AuthContext } from "../auth/index.js";

// The picture part of a course cover (REQ-API-070, 071). A received file is
// scanned first, opened second, and never stored: what is stored is a new
// picture drawn from it, without any of its extra data.

const WIDTH = 1280;
const HEIGHT = 720;
const TYPE = "image/webp";

const unavailable = () => new HttpError(503, "uploads_unavailable");
const refused = (code: "invalid_picture" | "picture_too_small" | "malware_found") => new HttpError(400, code);

/** JPEG, PNG or WebP by the first bytes; the name and the stated type are not trusted. */
function isPicture(bytes: Buffer): boolean {
  const at = (start: number, end: number) => bytes.toString("latin1", start, end);
  return at(0, 3) === "\xff\xd8\xff" || at(0, 8) === "\x89PNG\r\n\x1a\n" || (at(0, 4) === "RIFF" && at(8, 12) === "WEBP");
}

async function redraw(bytes: Buffer): Promise<Buffer> {
  try {
    const picture = sharp(bytes, { limitInputPixels: COVER_LIMITS.maxPixels, failOn: "error" }).autoOrient();
    const { autoOrient: size } = await picture.metadata();
    if (size.width < COVER_LIMITS.minWidth || size.height < COVER_LIMITS.minHeight) throw refused("picture_too_small");
    return await picture.resize(WIDTH, HEIGHT, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  } catch (error) {
    // Broken, too many pixels, or not really a picture.
    throw error instanceof HttpError ? error : refused("invalid_picture");
  }
}

/** Logs what failed, without the file, its key or a link, and answers "not available now". */
async function orUnavailable<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    console.error("cover upload:", error instanceof Error ? error.message : "unknown error");
    throw unavailable();
  }
}

/** Checks, scans, redraws and stores a cover. Returns its key; the caller has checked access. */
export async function storeCover(ctx: AuthContext, bytes: Buffer): Promise<string> {
  if (!ctx.files || !ctx.scanner) throw unavailable();
  if (!isPicture(bytes)) throw refused("invalid_picture");
  if (!(await orUnavailable(ctx.scanner.isClean(bytes)))) throw refused("malware_found");
  const picture = await redraw(bytes);
  const key = `covers/${randomUUID()}.webp`;
  await orUnavailable(ctx.files.put(key, picture, TYPE));
  return key;
}

/** Deletes a file no course points to any more. A failure leaves an unused private file and stops nothing. */
export async function deleteCover(ctx: AuthContext, key: string | null): Promise<void> {
  if (!key || !ctx.files) return;
  try {
    await ctx.files.delete(key);
  } catch (error) {
    console.error("cover delete:", error instanceof Error ? error.message : "unknown error");
  }
}

/** The signed link to a cover, or null when the course has none (REQ-API-072). Callers check access first. */
export function coverUrl(ctx: AuthContext, key: string | null): string | null {
  return key && ctx.files ? ctx.files.linkTo(key) : null;
}
