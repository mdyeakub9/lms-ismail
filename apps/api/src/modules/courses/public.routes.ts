import { Router } from "express";
import { CourseIdParamsSchema, PublicCourseListQuerySchema, type PublicCourseListQuery } from "@lms/shared";
import { handler, publicAccess, route } from "../../lib/access.js";
import { validate } from "../../lib/validate.js";
import type { AuthContext } from "../auth/index.js";
import { getPublicCourse, listPublicCourses } from "./public.service.js";

// Published courses for the public website (REQ-API-032). Mounted at /public; no login.
export function createPublicCoursesRouter(ctx: AuthContext): Router {
  const router = Router();

  route(router, "get", "/courses", publicAccess, validate({ query: PublicCourseListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await listPublicCourses(ctx, res.locals.query as PublicCourseListQuery));
  }));

  route(router, "get", "/courses/:courseId", publicAccess, validate({ params: CourseIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await getPublicCourse(ctx, (res.locals.params as { courseId: string }).courseId));
  }));

  return router;
}
