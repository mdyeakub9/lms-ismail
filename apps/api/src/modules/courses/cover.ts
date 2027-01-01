import { randomUUID } from "node:crypto";
import { COVER_LIMITS } from "@lms/shared";
import { storePicture, type PictureKind } from "../../lib/pictures.js";
import type { AuthContext } from "../auth/index.js";

// The picture part of a course cover (REQ-API-071, 072).

const COVER: PictureKind = { limits: COVER_LIMITS, width: 1280, height: 720, keep: "centre" };

/** Checks, scans, redraws and stores a cover. Returns its key; the caller has checked access. */
export async function storeCover(ctx: AuthContext, bytes: Buffer): Promise<string> {
  const key = `covers/${randomUUID()}.webp`;
  await storePicture(ctx, bytes, COVER, key);
  return key;
}

export { deletePicture as deleteCover, pictureUrl as coverUrl } from "../../lib/pictures.js";
