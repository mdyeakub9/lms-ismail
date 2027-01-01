import {
  DEFAULT_WEBSITE_CONTENT,
  WebsiteContentSchema,
  type AdminWebsiteResponse,
  type PublicWebsiteResponse,
  type SaveWebsiteDraftRequest,
  type TeamPhoto,
  type WebsiteContent,
} from "@lms/shared";
import type { WebsiteContent as Row } from "../../generated/prisma/client.js";
import { HttpError } from "../../lib/errors.js";
import type { RequestMeta } from "../../lib/request-meta.js";
import { writeAudit } from "../audit/index.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { videoPicture } from "../enrollments/index.js";
import { toCurrentVersion } from "./older-versions.js";
import * as photos from "./team-photos.js";
import { countWrite } from "./write-limit.js";

// The website's texts: one draft and one published version (REQ-API-030, 031, 033), and its review videos (035).

const KEY = "landing";

const videosOf = (content: WebsiteContent | null) =>
  (content?.sections ?? []).flatMap((section) => (section.type === "videos" ? section.items.map((item) => item.video) : []));

/** A lesson's video stays private (REQ-GLB-004), also when someone pastes its link here. */
async function refuseLessonVideos(ctx: AuthContext, content: WebsiteContent): Promise<void> {
  const videos = videosOf(content);
  if (videos.length === 0) return;
  const lesson = await ctx.db.lesson.findFirst({ where: { youtubeVideoId: { in: videos }, deletedAt: null }, select: { id: true } });
  if (lesson) throw new HttpError(409, "lesson_video");
}

/** Someone else saved or published since the caller loaded the page. */
const changedMeanwhile = () => new HttpError(409, "version_conflict");

/** Stored JSON back to typed content; anything unreadable counts as not there. */
function read(json: unknown): WebsiteContent | null {
  const parsed = WebsiteContentSchema.safeParse(toCurrentVersion(json));
  return parsed.success ? parsed.data : null;
}

function toAdmin(ctx: AuthContext, row: Row | null): AdminWebsiteResponse {
  if (!row) {
    return {
      version: 0,
      draft: DEFAULT_WEBSITE_CONTENT,
      published: null,
      unpublishedChanges: true,
      updatedAt: null,
      publishedAt: null,
      teamPhotos: [],
    };
  }
  const draft = read(row.draft) ?? DEFAULT_WEBSITE_CONTENT;
  const published = read(row.published);
  return {
    version: row.version,
    draft,
    published,
    unpublishedChanges: row.version !== row.publishedVersion,
    updatedAt: row.updatedAt.toISOString(),
    publishedAt: row.publishedAt?.toISOString() ?? null,
    teamPhotos: photos.linksOf(ctx, draft, published),
  };
}

const load = (ctx: AuthContext) => ctx.db.websiteContent.findUnique({ where: { key: KEY } });

export async function getWebsite(ctx: AuthContext): Promise<AdminWebsiteResponse> {
  return toAdmin(ctx, await load(ctx));
}

/** Only the published texts; a draft or a hidden section is never returned (REQ-API-032, 033). */
export async function getPublicWebsite(ctx: AuthContext): Promise<PublicWebsiteResponse> {
  const row = await ctx.db.websiteContent.findUnique({ where: { key: KEY }, select: { published: true } });
  const content = read(row?.published);
  return {
    content: content && { ...content, sections: content.sections.filter((section) => !section.hidden) },
    teamPhotos: photos.linksOf(ctx, content),
  };
}

async function pictureOf(ctx: AuthContext, videoId: string): Promise<Buffer> {
  const picture = await videoPicture(ctx.redis, videoId, "large");
  if (!picture) throw new HttpError(404, "not_found");
  return picture;
}

/** The picture of a review video, for the preview of a draft. */
export const getDraftVideoPicture = pictureOf;

/** For visitors: only a video that the published page shows. */
export async function getPublicVideoPicture(ctx: AuthContext, videoId: string): Promise<Buffer> {
  const { content } = await getPublicWebsite(ctx);
  if (!videosOf(content).includes(videoId)) throw new HttpError(404, "not_found");
  return pictureOf(ctx, videoId);
}

/** Takes an uploaded photo; `checkUpload` has run before. Also the moment to clear photos nobody saved. */
export async function addTeamPhoto(ctx: AuthContext, actor: AuthInfo, file: Buffer, meta: RequestMeta): Promise<TeamPhoto> {
  const photo = await photos.uploadPhoto(ctx, actor, file, meta);
  await clearPhotos(ctx, null);
  return photo;
}

/** After a change: deletes the photos that only the texts before it used. */
async function clearPhotos(ctx: AuthContext, before: Row | null): Promise<void> {
  const row = await load(ctx);
  await photos.deleteUnused(ctx, [read(row?.draft), read(row?.published)], [read(before?.draft), read(before?.published)]);
}

/** Creates the row for the first save or publish; two at once cannot both win. */
async function createFirst(ctx: AuthContext, data: { draft: WebsiteContent; publish: boolean }): Promise<void> {
  const now = ctx.now();
  const created = await ctx.db.websiteContent.createMany({
    data: [{
      key: KEY,
      draft: data.draft,
      version: 1,
      updatedAt: now,
      ...(data.publish ? { published: data.draft, publishedVersion: 1, publishedAt: now } : {}),
    }],
    skipDuplicates: true,
  });
  if (created.count === 0) throw changedMeanwhile();
}

export async function saveDraft(
  ctx: AuthContext,
  actor: AuthInfo,
  input: SaveWebsiteDraftRequest,
  meta: RequestMeta,
): Promise<AdminWebsiteResponse> {
  await countWrite(ctx, actor);
  await refuseLessonVideos(ctx, input.content);
  await photos.refuseUnknownPhotos(ctx, input.content);
  const before = await load(ctx);
  if (input.version === 0) {
    await createFirst(ctx, { draft: input.content, publish: false });
  } else {
    // The version check is part of the update, so nothing is overwritten.
    const saved = await ctx.db.websiteContent.updateMany({
      where: { key: KEY, version: input.version },
      data: { draft: input.content, version: { increment: 1 }, updatedAt: ctx.now() },
    });
    if (saved.count === 0) throw changedMeanwhile();
  }
  await writeAudit(ctx.db, { action: "WEBSITE_DRAFT_SAVED", actorId: actor.userId, meta });
  await clearPhotos(ctx, before);
  return getWebsite(ctx);
}

export async function publishWebsite(
  ctx: AuthContext,
  actor: AuthInfo,
  version: number,
  meta: RequestMeta,
): Promise<AdminWebsiteResponse> {
  await countWrite(ctx, actor);
  if (version === 0) {
    await createFirst(ctx, { draft: DEFAULT_WEBSITE_CONTENT, publish: true });
  } else {
    const row = await load(ctx);
    if (!row || row.version !== version) throw changedMeanwhile();
    const draft = read(row.draft) ?? DEFAULT_WEBSITE_CONTENT;
    await refuseLessonVideos(ctx, draft);
    const now = ctx.now();
    // Same version means the draft read above is still the current one.
    const done = await ctx.db.websiteContent.updateMany({
      where: { key: KEY, version },
      data: { published: draft, version: version + 1, publishedVersion: version + 1, updatedAt: now, publishedAt: now },
    });
    if (done.count === 0) throw changedMeanwhile();
    await clearPhotos(ctx, row);
  }
  await writeAudit(ctx.db, { action: "WEBSITE_PUBLISHED", actorId: actor.userId, meta });
  return getWebsite(ctx);
}
