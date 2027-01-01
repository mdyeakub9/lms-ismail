import sharp from "sharp";
import { HttpError } from "./errors.js";
import type { FileStore } from "./file-store.js";
import type { MalwareScanner } from "./malware-scan.js";

// Uploaded pictures: course covers and team photos (REQ-API-070, 071, 037). A received file is
// scanned first, opened second, and never stored: what is stored is a new
// picture drawn from it, without any of its extra data.

const TYPE = "image/webp";

type Stores = { files?: FileStore | null; scanner?: MalwareScanner | null };

/** What is accepted, and the picture that is stored instead of it. */
export type PictureKind = {
  limits: { minWidth: number; minHeight: number; maxPixels: number };
  width: number;
  height: number;
  /** What stays when the shape does not fit: the middle, or the part that draws the eye, such as a face. */
  keep: "centre" | "attention";
};

const unavailable = () => new HttpError(503, "uploads_unavailable");
const refused = (code: "invalid_picture" | "picture_too_small" | "malware_found") => new HttpError(400, code);

/** JPEG, PNG or WebP by the first bytes; the name and the stated type are not trusted. */
function isPicture(bytes: Buffer): boolean {
  const at = (start: number, end: number) => bytes.toString("latin1", start, end);
  return at(0, 3) === "\xff\xd8\xff" || at(0, 8) === "\x89PNG\r\n\x1a\n" || (at(0, 4) === "RIFF" && at(8, 12) === "WEBP");
}

async function redraw(bytes: Buffer, { limits, width, height, keep }: PictureKind): Promise<Buffer> {
  try {
    const picture = sharp(bytes, { limitInputPixels: limits.maxPixels, failOn: "error" }).autoOrient();
    const { autoOrient: size } = await picture.metadata();
    if (size.width < limits.minWidth || size.height < limits.minHeight) throw refused("picture_too_small");
    return await picture.resize(width, height, { fit: "cover", position: keep }).webp({ quality: 82 }).toBuffer();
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
    console.error("picture upload:", error instanceof Error ? error.message : "unknown error");
    throw unavailable();
  }
}

/** Checks, scans, redraws and stores a picture under `key`. The caller has checked access. */
export async function storePicture(ctx: Stores, bytes: Buffer, kind: PictureKind, key: string): Promise<void> {
  if (!ctx.files || !ctx.scanner) throw unavailable();
  if (!isPicture(bytes)) throw refused("invalid_picture");
  if (!(await orUnavailable(ctx.scanner.isClean(bytes)))) throw refused("malware_found");
  const picture = await redraw(bytes, kind);
  await orUnavailable(ctx.files.put(key, picture, TYPE));
}

/** Deletes a file nothing points to any more. A failure leaves an unused private file and stops nothing. */
export async function deletePicture(ctx: Stores, key: string | null): Promise<void> {
  if (!key || !ctx.files) return;
  try {
    await ctx.files.delete(key);
  } catch (error) {
    console.error("picture delete:", error instanceof Error ? error.message : "unknown error");
  }
}

/** The signed link to a picture, or null when there is none. Callers check access first. */
export function pictureUrl(ctx: Stores, key: string | null): string | null {
  return key && ctx.files ? ctx.files.linkTo(key) : null;
}
