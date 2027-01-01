import express, { Router, type Request } from "express";
import {
  AdminCourseListQuerySchema,
  COVER_LIMITS,
  CourseIdParamsSchema,
  CreateCourseRequestSchema,
  CreateLessonRequestSchema,
  InstructorCourseListQuerySchema,
  LessonParamsSchema,
  ReorderLessonsRequestSchema,
  ReorderSectionsRequestSchema,
  ReviewReasonRequestSchema,
  SectionParamsSchema,
  SectionRequestSchema,
  UpdateCourseRequestSchema,
  UpdateLessonRequestSchema,
  type AdminCourseListQuery,
  type CreateCourseRequest,
  type CreateLessonRequest,
  type InstructorCourseListQuery,
  type NotReadyResponse,
  type UpdateCourseRequest,
  type UpdateLessonRequest,
} from "@lms/shared";
import type { Response } from "express";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { badRequest } from "../../lib/errors.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as admin from "./admin.service.js";
import * as courses from "./instructor.service.js";

type CourseParams = z.infer<typeof CourseIdParamsSchema>;
type SectionParams = z.infer<typeof SectionParamsSchema>;
type LessonParams = z.infer<typeof LessonParamsSchema>;

const params = <T>(res: Response) => res.locals.params as T;
const body = <T>(res: Response) => res.locals.body as T;
const ctxOf = (req: Request) => ({ actor: authOf(req), meta: requestMeta(req) });

// Instructor course API (REQ-API-020). Mounted at /instructor. Every route
// needs an access token of the Instructor portal with role INSTRUCTOR; the
// service adds the ownership check to every query.
export function createInstructorCoursesRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const instructor = requireRoles(["INSTRUCTOR"]);

  route(router, "get", "/courses", instructor, validate({ query: InstructorCourseListQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await courses.listCourses(ctx, authOf(req), res.locals.query as InstructorCourseListQuery));
  }));

  route(router, "post", "/courses", instructor, validate({ body: CreateCourseRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await courses.createCourse(ctx, actor, body<CreateCourseRequest>(res), meta));
  }));

  route(router, "get", "/courses/:courseId", instructor, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    res.status(200).json(await courses.getCourse(ctx, authOf(req), params<CourseParams>(res).courseId));
  }));

  route(router, "patch", "/courses/:courseId", instructor, validate({ params: CourseIdParamsSchema, body: UpdateCourseRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await courses.updateCourse(ctx, actor, params<CourseParams>(res).courseId, body<UpdateCourseRequest>(res), meta));
  }));

  route(router, "delete", "/courses/:courseId", instructor, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    await courses.deleteCourse(ctx, actor, params<CourseParams>(res).courseId, meta);
    res.status(204).end();
  }));

  route(router, "post", "/courses/:courseId/submit", instructor, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    try {
      res.status(200).json(await courses.submitCourse(ctx, actor, params<CourseParams>(res).courseId, meta));
    } catch (error) {
      if (!(error instanceof courses.NotReadyError)) throw error;
      const answer: NotReadyResponse = { error: "not_ready", problems: error.problems };
      res.status(409).json(answer);
    }
  }));

  route(router, "post", "/courses/:courseId/cancel-submission", instructor, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await courses.cancelSubmission(ctx, actor, params<CourseParams>(res).courseId, meta));
  }));

  route(router, "post", "/courses/:courseId/sections", instructor, validate({ params: CourseIdParamsSchema, body: SectionRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { title } = body<{ title: string }>(res);
    res.status(201).json(await courses.createSection(ctx, actor, params<CourseParams>(res).courseId, title, meta));
  }));

  route(router, "put", "/courses/:courseId/section-order", instructor, validate({ params: CourseIdParamsSchema, body: ReorderSectionsRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { sectionIds } = body<{ sectionIds: string[] }>(res);
    res.status(200).json(await courses.reorderSections(ctx, actor, params<CourseParams>(res).courseId, sectionIds, meta));
  }));

  route(router, "patch", "/courses/:courseId/sections/:sectionId", instructor, validate({ params: SectionParamsSchema, body: SectionRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, sectionId } = params<SectionParams>(res);
    res.status(200).json(await courses.renameSection(ctx, actor, courseId, sectionId, body<{ title: string }>(res).title, meta));
  }));

  route(router, "delete", "/courses/:courseId/sections/:sectionId", instructor, validate({ params: SectionParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, sectionId } = params<SectionParams>(res);
    res.status(200).json(await courses.deleteSection(ctx, actor, courseId, sectionId, meta));
  }));

  route(router, "post", "/courses/:courseId/sections/:sectionId/lessons", instructor, validate({ params: SectionParamsSchema, body: CreateLessonRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, sectionId } = params<SectionParams>(res);
    res.status(201).json(await courses.createLesson(ctx, actor, courseId, sectionId, body<CreateLessonRequest>(res), meta));
  }));

  route(router, "put", "/courses/:courseId/sections/:sectionId/lesson-order", instructor, validate({ params: SectionParamsSchema, body: ReorderLessonsRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, sectionId } = params<SectionParams>(res);
    const { lessonIds } = body<{ lessonIds: string[] }>(res);
    res.status(200).json(await courses.reorderLessons(ctx, actor, courseId, sectionId, lessonIds, meta));
  }));

  route(router, "patch", "/courses/:courseId/lessons/:lessonId", instructor, validate({ params: LessonParamsSchema, body: UpdateLessonRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, lessonId } = params<LessonParams>(res);
    res.status(200).json(await courses.updateLesson(ctx, actor, courseId, lessonId, body<UpdateLessonRequest>(res), meta));
  }));

  route(router, "delete", "/courses/:courseId/lessons/:lessonId", instructor, validate({ params: LessonParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, lessonId } = params<LessonParams>(res);
    res.status(200).json(await courses.deleteLesson(ctx, actor, courseId, lessonId, meta));
  }));

  return router;
}

// Admin course review API (REQ-API-021). Mounted at /admin. Every route needs
// an access token of the Admin portal with role SUPER_ADMIN or ADMIN.
export function createAdminCoursesRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);

  route(router, "get", "/courses", staff, validate({ query: AdminCourseListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.listCourses(ctx, res.locals.query as AdminCourseListQuery));
  }));

  route(router, "get", "/courses/:courseId", staff, validate({ params: CourseIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.getCourse(ctx, params<CourseParams>(res).courseId));
  }));

  // The body is the picture itself. It is read only after access, limit and course are checked (REQ-API-071).
  route(
    router,
    "put",
    "/courses/:courseId/cover",
    staff,
    validate({ params: CourseIdParamsSchema }),
    handler(async (req, res, next) => {
      await admin.checkCoverUpload(ctx, authOf(req), params<CourseParams>(res).courseId);
      next();
    }),
    express.raw({ type: [...COVER_LIMITS.types], limit: COVER_LIMITS.maxBytes }),
    handler(async (req, res) => {
      if (!Buffer.isBuffer(req.body)) throw badRequest();
      const { actor, meta } = ctxOf(req);
      res.status(200).json(await admin.setCover(ctx, actor, params<CourseParams>(res).courseId, req.body, meta));
    }),
  );

  route(router, "delete", "/courses/:courseId/cover", staff, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.removeCover(ctx, actor, params<CourseParams>(res).courseId, meta));
  }));

  route(router, "post", "/courses/:courseId/approve", staff, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.review(ctx, actor, params<CourseParams>(res).courseId, "approve", null, meta));
  }));

  for (const [path, step] of [["send-back", "sendBack"], ["unpublish", "unpublish"]] as const) {
    route(router, "post", `/courses/:courseId/${path}`, staff, validate({ params: CourseIdParamsSchema, body: ReviewReasonRequestSchema }), handler(async (req, res) => {
      const { actor, meta } = ctxOf(req);
      const { reason } = body<{ reason: string }>(res);
      res.status(200).json(await admin.review(ctx, actor, params<CourseParams>(res).courseId, step, reason, meta));
    }));
  }

  return router;
}
