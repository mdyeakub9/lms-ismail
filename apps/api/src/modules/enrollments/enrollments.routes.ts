import { Router, type Response } from "express";
import {
  CatalogQuerySchema,
  CourseIdParamsSchema,
  EnrollmentIdParamsSchema,
  EnrollmentListQuerySchema,
  EnrollRequestSchema,
  LessonParamsSchema,
  LessonProgressRequestSchema,
  MyCoursesQuerySchema,
  type CatalogQuery,
  type EnrollmentListQuery,
  type EnrollRequest,
  type LessonProgressRequest,
  type MyCoursesQuery,
} from "@lms/shared";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as admin from "./admin.service.js";
import * as student from "./student.service.js";

const params = <T>(res: Response) => res.locals.params as T;
type CourseParams = z.infer<typeof CourseIdParamsSchema>;
type LessonParams = z.infer<typeof LessonParamsSchema>;

// Admin enrollment API (REQ-API-024). Mounted at /admin. Every route needs an
// access token of the Admin portal with role SUPER_ADMIN or ADMIN.
export function createAdminEnrollmentsRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);

  route(router, "get", "/enrollments", staff, validate({ query: EnrollmentListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.listEnrollments(ctx, res.locals.query as EnrollmentListQuery));
  }));

  route(router, "post", "/enrollments", staff, validate({ body: EnrollRequestSchema }), handler(async (req, res) => {
    res.status(200).json(await admin.enroll(ctx, authOf(req), res.locals.body as EnrollRequest, requestMeta(req)));
  }));

  route(router, "post", "/enrollments/:enrollmentId/remove", staff, validate({ params: EnrollmentIdParamsSchema }), handler(async (req, res) => {
    const { enrollmentId } = params<{ enrollmentId: string }>(res);
    await admin.remove(ctx, authOf(req), enrollmentId, requestMeta(req));
    res.status(204).end();
  }));

  return router;
}

// Student course API (REQ-API-025 to 027). Mounted at /student. Every route
// needs an access token of the Student portal with role STUDENT; the service
// adds the student and the enrollment check to every query.
export function createStudentCoursesRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const studentOnly = requireRoles(["STUDENT"]);

  route(router, "get", "/my-courses", studentOnly, validate({ query: MyCoursesQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await student.listMyCourses(ctx, authOf(req), res.locals.query as MyCoursesQuery));
  }));

  route(router, "get", "/courses", studentOnly, validate({ query: CatalogQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await student.listCatalog(ctx, authOf(req), res.locals.query as CatalogQuery));
  }));

  route(router, "get", "/courses/:courseId", studentOnly, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    res.status(200).json(await student.getCourse(ctx, authOf(req), params<CourseParams>(res).courseId));
  }));

  route(router, "get", "/courses/:courseId/lessons/:lessonId", studentOnly, validate({ params: LessonParamsSchema }), handler(async (req, res) => {
    const { courseId, lessonId } = params<LessonParams>(res);
    // The answer has the video ID: no browser or proxy may keep it (REQ-API-026).
    res.set("Cache-Control", "no-store");
    res.status(200).json(await student.getLesson(ctx, authOf(req), courseId, lessonId));
  }));

  route(router, "get", "/courses/:courseId/lessons/:lessonId/picture", studentOnly, validate({ params: LessonParamsSchema }), handler(async (req, res) => {
    const { courseId, lessonId } = params<LessonParams>(res);
    const picture = await student.getLessonPicture(ctx, authOf(req), courseId, lessonId);
    res.set("Cache-Control", "no-store").type("image/jpeg").status(200).send(picture);
  }));

  route(
    router,
    "put",
    "/courses/:courseId/lessons/:lessonId/progress",
    studentOnly,
    validate({ params: LessonParamsSchema, body: LessonProgressRequestSchema }),
    handler(async (req, res) => {
      const { courseId, lessonId } = params<LessonParams>(res);
      const { completed } = res.locals.body as LessonProgressRequest;
      res.status(200).json(await student.setProgress(ctx, authOf(req), courseId, lessonId, completed));
    }),
  );

  return router;
}
