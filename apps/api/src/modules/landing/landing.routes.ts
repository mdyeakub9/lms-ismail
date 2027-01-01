import express, { Router, type Request, type Response } from "express";
import {
  AdminNoticeListQuerySchema,
  NoticeIdParamsSchema,
  NoticeRequestSchema,
  PublicNoticeListQuerySchema,
  PublishWebsiteRequestSchema,
  SaveWebsiteDraftRequestSchema,
  TEAM_PHOTO_LIMITS,
  VideoIdParamsSchema,
  type NoticeListQuery,
  type NoticeRequest,
  type PublishWebsiteRequest,
  type SaveWebsiteDraftRequest,
} from "@lms/shared";
import { handler, publicAccess, route } from "../../lib/access.js";
import { badRequest } from "../../lib/errors.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as content from "./content.service.js";
import * as notices from "./notices.service.js";
import { checkUpload } from "./team-photos.js";

const body = <T>(res: Response) => res.locals.body as T;
const noticeId = (res: Response) => (res.locals.params as { noticeId: string }).noticeId;
const videoId = (res: Response) => (res.locals.params as { videoId: string }).videoId;
const ctxOf = (req: Request) => ({ actor: authOf(req), meta: requestMeta(req) });

// Landing page management (REQ-API-031). Mounted at /admin. Every route needs
// an access token of the Admin portal with role SUPER_ADMIN or ADMIN.
export function createAdminLandingRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);
  const noticeParams = { params: NoticeIdParamsSchema };

  route(router, "get", "/website", staff, validate({}), handler(async (_req, res) => {
    res.status(200).json(await content.getWebsite(ctx));
  }));

  route(router, "put", "/website/draft", staff, validate({ body: SaveWebsiteDraftRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await content.saveDraft(ctx, actor, body<SaveWebsiteDraftRequest>(res), meta));
  }));

  route(router, "post", "/website/publish", staff, validate({ body: PublishWebsiteRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await content.publishWebsite(ctx, actor, body<PublishWebsiteRequest>(res).version, meta));
  }));

  route(router, "get", "/website/videos/:videoId/picture", staff, validate({ params: VideoIdParamsSchema }), handler(async (_req, res) => {
    const picture = await content.getDraftVideoPicture(ctx, videoId(res));
    res.set("Cache-Control", "no-store").type("image/jpeg").status(200).send(picture);
  }));

  // The body is the picture itself. It is read only after access and limits are checked (REQ-API-037).
  route(
    router,
    "post",
    "/website/team-photos",
    staff,
    validate({}),
    handler(async (req, _res, next) => {
      await checkUpload(ctx, authOf(req));
      next();
    }),
    express.raw({ type: [...TEAM_PHOTO_LIMITS.types], limit: TEAM_PHOTO_LIMITS.maxBytes }),
    handler(async (req, res) => {
      if (!Buffer.isBuffer(req.body)) throw badRequest();
      const { actor, meta } = ctxOf(req);
      res.status(201).json(await content.addTeamPhoto(ctx, actor, req.body, meta));
    }),
  );

  route(router, "get", "/notices", staff, validate({ query: AdminNoticeListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await notices.listNotices(ctx, res.locals.query as NoticeListQuery));
  }));

  route(router, "post", "/notices", staff, validate({ body: NoticeRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await notices.createNotice(ctx, actor, body<NoticeRequest>(res), meta));
  }));

  route(router, "get", "/notices/:noticeId", staff, validate(noticeParams), handler(async (_req, res) => {
    res.status(200).json(await notices.getNotice(ctx, noticeId(res)));
  }));

  route(router, "put", "/notices/:noticeId", staff, validate({ ...noticeParams, body: NoticeRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await notices.updateNotice(ctx, actor, noticeId(res), body<NoticeRequest>(res), meta));
  }));

  for (const [path, publish] of [["publish", true], ["unpublish", false]] as const) {
    route(router, "post", `/notices/:noticeId/${path}`, staff, validate(noticeParams), handler(async (req, res) => {
      const { actor, meta } = ctxOf(req);
      res.status(200).json(await notices.setNoticePublished(ctx, actor, noticeId(res), publish, meta));
    }));
  }

  route(router, "delete", "/notices/:noticeId", staff, validate(noticeParams), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    await notices.deleteNotice(ctx, actor, noticeId(res), meta);
    res.status(204).end();
  }));

  return router;
}

// What the public website reads (REQ-API-032). Mounted at /public; no login, published data only.
export function createPublicLandingRouter(ctx: AuthContext): Router {
  const router = Router();

  route(router, "get", "/website", publicAccess, validate({}), handler(async (_req, res) => {
    res.status(200).json(await content.getPublicWebsite(ctx));
  }));

  route(router, "get", "/website/videos/:videoId/picture", publicAccess, validate({ params: VideoIdParamsSchema }), handler(async (_req, res) => {
    const picture = await content.getPublicVideoPicture(ctx, videoId(res));
    res.set("Cache-Control", "no-store").type("image/jpeg").status(200).send(picture);
  }));

  route(router, "get", "/notices", publicAccess, validate({ query: PublicNoticeListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await notices.listPublicNotices(ctx, res.locals.query as NoticeListQuery));
  }));

  route(router, "get", "/notices/:noticeId", publicAccess, validate({ params: NoticeIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await notices.getPublicNotice(ctx, noticeId(res)));
  }));

  return router;
}
