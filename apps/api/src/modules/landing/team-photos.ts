import { randomUUID } from "node:crypto";
import { TEAM_PHOTO_LIMITS, type TeamPhoto, type WebsiteContent } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import { deletePicture, pictureUrl, storePicture, type PictureKind } from "../../lib/pictures.js";
import { HOUR } from "../../lib/rate-limit.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { countWrite } from "./write-limit.js";

// Photos of the team on the public website (REQ-API-037). The texts of the
// website hold the ID of a photo; this table knows which files exist.

const PHOTO: PictureKind = { limits: TEAM_PHOTO_LIMITS, width: 480, height: 480, keep: "attention" };
const keyOf = (id: string) => `team/${id}.webp`;
/** How long an uploaded photo waits for the admin to save the texts that use it. */
const WAIT_MS = 24 * HOUR;

type Content = WebsiteContent | null;
const idsOf = (contents: readonly Content[]) => [
  ...new Set(contents.flatMap((content) => content?.team.members.map((member) => member.photo) ?? []).filter(Boolean)),
];

/** Signed links to the photos these texts use. */
export const linksOf = (ctx: AuthContext, ...contents: Content[]): TeamPhoto[] =>
  idsOf(contents).flatMap((id) => {
    const url = pictureUrl(ctx, keyOf(id));
    return url ? [{ id, url }] : [];
  });

/** Only photos that were uploaded here. */
export async function refuseUnknownPhotos(ctx: AuthContext, content: WebsiteContent): Promise<void> {
  const ids = idsOf([content]);
  if (ids.length > 0 && (await ctx.db.teamPhoto.count({ where: { id: { in: ids } } })) < ids.length) throw new HttpError(409, "photo_missing");
}

/** Everything that can refuse an upload before the file is read. */
export async function checkUpload(ctx: AuthContext, actor: AuthInfo): Promise<void> {
  await countWrite(ctx, actor);
  await ctx.limiter.hit({ name: "team-photo:user", max: ctx.env.COVER_UPLOADS_PER_HOUR, windowMs: HOUR }, actor.userId);
}

export async function uploadPhoto(ctx: AuthContext, actor: AuthInfo, file: Buffer, meta: RequestMeta): Promise<TeamPhoto> {
  const id = randomUUID();
  await storePicture(ctx, file, PHOTO, keyOf(id));
  const url = pictureUrl(ctx, keyOf(id));
  if (!url) throw new HttpError(503, "uploads_unavailable");
  await ctx.db.teamPhoto.create({ data: { id, createdAt: ctx.now() } });
  await writeAudit(ctx.db, { action: "TEAM_PHOTO_UPLOADED", actorId: actor.userId, meta, details: { photoId: id } });
  return { id, url };
}

/** Deletes photos no text uses any more: `before` names those just taken out, the rest waited for a day. */
export async function deleteUnused(ctx: AuthContext, used: readonly Content[], before: readonly Content[] = []): Promise<void> {
  const unused = await ctx.db.teamPhoto.findMany({
    where: {
      id: { notIn: idsOf(used) },
      OR: [{ id: { in: idsOf(before) } }, { createdAt: { lt: new Date(ctx.now().getTime() - WAIT_MS) } }],
    },
    select: { id: true },
  });
  for (const { id } of unused) {
    await deletePicture(ctx, keyOf(id));
    await ctx.db.teamPhoto.deleteMany({ where: { id } });
  }
}
