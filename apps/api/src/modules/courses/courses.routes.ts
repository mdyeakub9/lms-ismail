import express, { Router, type Request, type Response } from "express";
import {
  AddInstructorRequestSchema,
  AdminCourseListQuerySchema,
  COVER_LIMITS,
  CourseIdParamsSchema,
  CreateCourseRequestSchema,
  CreateLessonRequestSchema,
  InstructorCourseListQuerySchema,
  InstructorSubjectsQuerySchema,
  ReorderRequestSchema,
  SectionParamsSchema,
  SectionRequestSchema,
  SubjectInstructorParamsSchema,
  SubjectLessonParamsSchema,
  SubjectParamsSchema,
  SubjectRequestSchema,
  UnpublishRequestSchema,
  UpdateCourseRequestSchema,
  UpdateLessonRequestSchema,
  UserIdParamsSchema,
  type AddInstructorRequest,
  type AdminCourseListQuery,
  type CreateCourseRequest,
  type CreateLessonRequest,
  type InstructorCourseListQuery,
  type InstructorSubjectsQuery,
  type NotReadyResponse,
  type ReorderRequest,
  type SectionRequest,
  type SubjectRequest,
  type UnpublishRequest,
  type UpdateCourseRequest,
  type UpdateLessonRequest,
} from "@lms/shared";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { badRequest } from "../../lib/errors.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as admin from "./admin.service.js";
import * as courses from "./instructor.service.js";
import { addInstructor, removeInstructor } from "./subject-instructors.service.js";

type CourseParams = z.infer<typeof CourseIdParamsSchema>;
type SubjectParams = z.infer<typeof SubjectParamsSchema>;
type SectionParams = z.infer<typeof SectionParamsSchema>;
type LessonParams = z.infer<typeof SubjectLessonParamsSchema>;

const params = <T>(res: Response) => res.locals.params as T;
const body = <T>(res: Response) => res.locals.body as T;
const ctxOf = (req: Request) => ({ actor: authOf(req), meta: requestMeta(req) });

const SUBJECT = "/courses/:courseId/subjects/:subjectId";

// Instructor course API (REQ-API-020, 093). Mounted at /instructor. Every route
// needs an access token of the Instructor portal with role INSTRUCTOR; the
// service checks on every request that the instructor is in that subject.
export function createInstructorCoursesRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const instructor = requireRoles(["INSTRUCTOR"]);

  route(router, "get", "/courses", instructor, validate({ query: InstructorCourseListQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await courses.listCourses(ctx, authOf(req), res.locals.query as InstructorCourseListQuery));
  }));

  route(router, "get", "/courses/:courseId", instructor, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    res.status(200).json(await courses.getCourse(ctx, authOf(req), params<CourseParams>(res).courseId));
  }));

  route(router, "get", SUBJECT, instructor, validate({ params: SubjectParamsSchema }), handler(async (req, res) => {
    res.status(200).json(await courses.getSubject(ctx, authOf(req), params<SubjectParams>(res)));
  }));

  route(router, "post", `${SUBJECT}/sections`, instructor, validate({ params: SubjectParamsSchema, body: SectionRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await courses.createSection(ctx, actor, params<SubjectParams>(res), body<SectionRequest>(res).title, meta));
  }));

  route(router, "put", `${SUBJECT}/section-order`, instructor, validate({ params: SubjectParamsSchema, body: ReorderRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await courses.reorderSections(ctx, actor, params<SubjectParams>(res), body<ReorderRequest>(res), meta));
  }));

  route(router, "patch", `${SUBJECT}/sections/:sectionId`, instructor, validate({ params: SectionParamsSchema, body: SectionRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { sectionId, ...ref } = params<SectionParams>(res);
    res.status(200).json(await courses.renameSection(ctx, actor, ref, sectionId, body<SectionRequest>(res).title, meta));
  }));

  route(router, "delete", `${SUBJECT}/sections/:sectionId`, instructor, validate({ params: SectionParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { sectionId, ...ref } = params<SectionParams>(res);
    res.status(200).json(await courses.deleteSection(ctx, actor, ref, sectionId, meta));
  }));

  route(router, "post", `${SUBJECT}/sections/:sectionId/lessons`, instructor, validate({ params: SectionParamsSchema, body: CreateLessonRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { sectionId, ...ref } = params<SectionParams>(res);
    res.status(201).json(await courses.createLesson(ctx, actor, ref, sectionId, body<CreateLessonRequest>(res), meta));
  }));

  route(router, "put", `${SUBJECT}/sections/:sectionId/lesson-order`, instructor, validate({ params: SectionParamsSchema, body: ReorderRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { sectionId, ...ref } = params<SectionParams>(res);
    res.status(200).json(await courses.reorderLessons(ctx, actor, ref, sectionId, body<ReorderRequest>(res), meta));
  }));

  route(router, "patch", `${SUBJECT}/lessons/:lessonId`, instructor, validate({ params: SubjectLessonParamsSchema, body: UpdateLessonRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { lessonId, ...ref } = params<LessonParams>(res);
    res.status(200).json(await courses.updateLesson(ctx, actor, ref, lessonId, body<UpdateLessonRequest>(res), meta));
  }));

  route(router, "delete", `${SUBJECT}/lessons/:lessonId`, instructor, validate({ params: SubjectLessonParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { lessonId, ...ref } = params<LessonParams>(res);
    res.status(200).json(await courses.deleteLesson(ctx, actor, ref, lessonId, meta));
  }));

  return router;
}

// Admin course API (REQ-API-021, 091, 093). Mounted at /admin. Every route needs
// an access token of the Admin portal with role SUPER_ADMIN or ADMIN.
export function createAdminCoursesRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);

  route(router, "get", "/courses", staff, validate({ query: AdminCourseListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.listCourses(ctx, res.locals.query as AdminCourseListQuery));
  }));

  route(router, "post", "/courses", staff, validate({ body: CreateCourseRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await admin.createCourse(ctx, actor, body<CreateCourseRequest>(res), meta));
  }));

  route(router, "get", "/courses/:courseId", staff, validate({ params: CourseIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.getCourse(ctx, params<CourseParams>(res).courseId));
  }));

  route(router, "patch", "/courses/:courseId", staff, validate({ params: CourseIdParamsSchema, body: UpdateCourseRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.updateCourse(ctx, actor, params<CourseParams>(res).courseId, body<UpdateCourseRequest>(res), meta));
  }));

  route(router, "delete", "/courses/:courseId", staff, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    await admin.deleteCourse(ctx, actor, params<CourseParams>(res).courseId, meta);
    res.status(204).end();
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

  route(router, "post", "/courses/:courseId/publish", staff, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    try {
      res.status(200).json(await admin.publishCourse(ctx, actor, params<CourseParams>(res).courseId, meta));
    } catch (error) {
      if (!(error instanceof admin.NotReadyError)) throw error;
      const answer: NotReadyResponse = { error: "not_ready", problems: error.problems };
      res.status(409).json(answer);
    }
  }));

  route(router, "post", "/courses/:courseId/unpublish", staff, validate({ params: CourseIdParamsSchema, body: UnpublishRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.unpublishCourse(ctx, actor, params<CourseParams>(res).courseId, body<UnpublishRequest>(res).reason, meta));
  }));

  route(router, "post", "/courses/:courseId/subjects", staff, validate({ params: CourseIdParamsSchema, body: SubjectRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await admin.createSubject(ctx, actor, params<CourseParams>(res).courseId, body<SubjectRequest>(res).name, meta));
  }));

  route(router, "put", "/courses/:courseId/subject-order", staff, validate({ params: CourseIdParamsSchema, body: ReorderRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.reorderSubjects(ctx, actor, params<CourseParams>(res).courseId, body<ReorderRequest>(res), meta));
  }));

  route(router, "get", SUBJECT, staff, validate({ params: SubjectParamsSchema }), handler(async (_req, res) => {
    const { courseId, subjectId } = params<SubjectParams>(res);
    res.status(200).json(await admin.getSubject(ctx, courseId, subjectId));
  }));

  route(router, "patch", SUBJECT, staff, validate({ params: SubjectParamsSchema, body: SubjectRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, subjectId } = params<SubjectParams>(res);
    res.status(200).json(await admin.renameSubject(ctx, actor, courseId, subjectId, body<SubjectRequest>(res).name, meta));
  }));

  route(router, "delete", SUBJECT, staff, validate({ params: SubjectParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { courseId, subjectId } = params<SubjectParams>(res);
    res.status(200).json(await admin.deleteSubject(ctx, actor, courseId, subjectId, meta));
  }));

  route(router, "post", "/courses/:courseId/instructors", staff, validate({ params: CourseIdParamsSchema, body: AddInstructorRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await addInstructor(ctx, actor, params<CourseParams>(res).courseId, body<AddInstructorRequest>(res), meta));
  }));

  route(router, "delete", `${SUBJECT}/instructors/:instructorId`, staff, validate({ params: SubjectInstructorParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await removeInstructor(ctx, actor, params<z.infer<typeof SubjectInstructorParamsSchema>>(res), meta));
  }));

  route(router, "get", "/instructors/:id/subjects", staff, validate({ params: UserIdParamsSchema, query: InstructorSubjectsQuerySchema }), handler(async (_req, res) => {
    const { id } = params<z.infer<typeof UserIdParamsSchema>>(res);
    res.status(200).json(await admin.listInstructorSubjects(ctx, id, res.locals.query as InstructorSubjectsQuery));
  }));

  return router;
}
