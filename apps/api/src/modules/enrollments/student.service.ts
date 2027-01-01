import type {
  CatalogItem,
  CatalogQuery,
  LessonProgressResponse,
  MyCourseItem,
  MyCoursesQuery,
  Page,
  StudentCourseDetail,
  StudentLesson,
  StudentSubject,
} from "@lms/shared";
import { MINUTE } from "../../lib/rate-limit.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AuthContext, AuthInfo } from "../auth/index.js";
import { courseInstructorsSelect, coverUrl, instructorNames, instructorsSelect } from "../courses/index.js";
import { notFound } from "./enrollment.service.js";
import { videoPicture } from "./lesson-picture.js";

// What a student may see (REQ-API-025, 026, 092). The student always comes from the
// access token. A lesson is only ever found through an ACTIVE enrollment in a
// PUBLISHED course; every other case answers "not found".

const published = { status: "PUBLISHED", deletedAt: null } satisfies Prisma.CourseWhereInput;
const ordered = [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;
const liveLessons = { select: { lessons: { where: { deletedAt: null } } } } as const;

const activeOf = (actor: AuthInfo) => ({ studentId: actor.userId, status: "ACTIVE" }) as const;

/** The one access rule for lessons: enrolled, published, and in that course. */
const openLesson = (actor: AuthInfo, courseId: string, lessonId: string): Prisma.LessonWhereInput => ({
  id: lessonId,
  courseId,
  deletedAt: null,
  section: { deletedAt: null, subject: { deletedAt: null } },
  course: { ...published, enrollments: { some: activeOf(actor) } },
});

export async function listCatalog(ctx: AuthContext, actor: AuthInfo, query: CatalogQuery): Promise<Page<CatalogItem>> {
  const where: Prisma.CourseWhereInput = {
    ...published,
    ...(query.q ? { title: { contains: query.q, mode: "insensitive" } } : {}),
  };
  const [total, rows] = await Promise.all([
    ctx.db.course.count({ where }),
    ctx.db.course.findMany({
      where,
      select: {
        id: true,
        title: true,
        coverKey: true,
        summary: true,
        subjects: courseInstructorsSelect,
        enrollments: { where: activeOf(actor), select: { id: true } },
        _count: liveLessons,
      },
      orderBy: [{ firstPublishedAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  const items = rows.map((c) => ({
    id: c.id,
    title: c.title,
    coverUrl: coverUrl(ctx, c.coverKey),
    summary: c.summary,
    instructorNames: instructorNames(c.subjects),
    lessonCount: c._count.lessons,
    enrolled: c.enrollments.length > 0,
  }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function listMyCourses(ctx: AuthContext, actor: AuthInfo, query: MyCoursesQuery): Promise<Page<MyCourseItem>> {
  const where: Prisma.EnrollmentWhereInput = { ...activeOf(actor), course: { deletedAt: null } };
  const [total, rows] = await Promise.all([
    ctx.db.enrollment.count({ where }),
    ctx.db.enrollment.findMany({
      where,
      select: {
        enrolledAt: true,
        course: {
          select: { id: true, title: true, coverKey: true, status: true, subjects: courseInstructorsSelect, _count: liveLessons },
        },
      },
      orderBy: [{ enrolledAt: "desc" }, { id: "desc" }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);
  const done = await ctx.db.lesson.groupBy({
    by: ["courseId"],
    where: {
      courseId: { in: rows.map((r) => r.course.id) },
      deletedAt: null,
      progress: { some: { studentId: actor.userId } },
    },
    _count: { _all: true },
  });
  const doneByCourse = new Map(done.map((d) => [d.courseId, d._count._all]));
  const items = rows.map(({ enrolledAt, course }) => ({
    id: course.id,
    title: course.title,
    coverUrl: coverUrl(ctx, course.coverKey),
    instructorNames: instructorNames(course.subjects),
    lessonCount: course._count.lessons,
    completedCount: doneByCourse.get(course.id) ?? 0,
    enrolledAt: enrolledAt.toISOString(),
    available: course.status === "PUBLISHED",
  }));
  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function getCourse(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<StudentCourseDetail> {
  const row = await ctx.db.course.findFirst({
    where: { id: courseId, ...published },
    select: {
      id: true,
      title: true,
      coverKey: true,
      summary: true,
      description: true,
      enrollments: { where: activeOf(actor), select: { id: true } },
      subjects: {
        where: { deletedAt: null },
        orderBy: [...ordered],
        select: {
          id: true,
          name: true,
          instructors: instructorsSelect,
          sections: {
            where: { deletedAt: null },
            orderBy: [...ordered],
            select: {
              id: true,
              title: true,
              // Names only: the video ID and notes are never loaded here (REQ-API-026).
              lessons: {
                where: { deletedAt: null },
                orderBy: [...ordered],
                select: { id: true, title: true, progress: { where: { studentId: actor.userId }, select: { id: true } } },
              },
            },
          },
        },
      },
    },
  });
  if (!row) throw notFound();
  const enrolled = row.enrollments.length > 0;
  const subjects = row.subjects.map((subject) => {
    const sections = subject.sections.map((s) => ({
      id: s.id,
      title: s.title,
      lessons: s.lessons.map((l) => ({ id: l.id, title: l.title, completed: enrolled && l.progress.length > 0 })),
    }));
    const lessons = sections.flatMap((s) => s.lessons);
    return {
      id: subject.id,
      name: subject.name,
      instructorNames: instructorNames([subject]),
      lessonCount: lessons.length,
      completedCount: lessons.filter((l) => l.completed).length,
      sections,
    };
  });
  return {
    id: row.id,
    title: row.title,
    coverUrl: coverUrl(ctx, row.coverKey),
    summary: row.summary,
    description: row.description,
    instructorNames: instructorNames(row.subjects),
    enrolled,
    lessonCount: subjects.reduce((n, s) => n + s.lessonCount, 0),
    completedCount: subjects.reduce((n, s) => n + s.completedCount, 0),
    continueLessonId: enrolled ? continueLesson(subjects, await lastSubject(ctx, actor, courseId)) : null,
    subjects,
  };
}

/** The subject in which the student completed a lesson last, or null. */
async function lastSubject(ctx: AuthContext, actor: AuthInfo, courseId: string): Promise<string | null> {
  const last = await ctx.db.lessonProgress.findFirst({
    where: { studentId: actor.userId, lesson: { courseId, deletedAt: null } },
    orderBy: [{ completedAt: "desc" }, { id: "desc" }],
    select: { lesson: { select: { section: { select: { subjectId: true } } } } },
  });
  return last?.lesson.section.subjectId ?? null;
}

/** The next open lesson of that subject, else of the first subject that has one (REQ-STU-090). */
function continueLesson(subjects: StudentSubject[], lastId: string | null): string | null {
  const inOrder = [...subjects.filter((s) => s.id === lastId), ...subjects];
  const open = inOrder.flatMap((s) => s.sections.flatMap((x) => x.lessons)).find((l) => !l.completed);
  return open?.id ?? null;
}

export async function getLesson(ctx: AuthContext, actor: AuthInfo, courseId: string, lessonId: string): Promise<StudentLesson> {
  const row = await ctx.db.lesson.findFirst({
    where: openLesson(actor, courseId, lessonId),
    select: {
      id: true,
      courseId: true,
      title: true,
      notes: true,
      youtubeVideoId: true,
      progress: { where: { studentId: actor.userId }, select: { id: true } },
    },
  });
  if (!row) throw notFound();
  return {
    id: row.id,
    courseId: row.courseId,
    title: row.title,
    notes: row.notes,
    videoId: row.youtubeVideoId,
    completed: row.progress.length > 0,
  };
}

/** The picture of a lesson's video (REQ-API-027): the same access rule as the lesson itself. */
export async function getLessonPicture(ctx: AuthContext, actor: AuthInfo, courseId: string, lessonId: string): Promise<Buffer> {
  await ctx.limiter.hit({ name: "lesson-picture:user", max: ctx.env.LESSON_PICTURES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
  const row = await ctx.db.lesson.findFirst({ where: openLesson(actor, courseId, lessonId), select: { youtubeVideoId: true } });
  const picture = row?.youtubeVideoId ? await videoPicture(ctx.redis, row.youtubeVideoId) : null;
  if (!picture) throw notFound();
  return picture;
}

export async function setProgress(
  ctx: AuthContext,
  actor: AuthInfo,
  courseId: string,
  lessonId: string,
  completed: boolean,
): Promise<LessonProgressResponse> {
  await ctx.limiter.hit({ name: "student-write:user", max: ctx.env.STUDENT_WRITES_PER_MINUTE, windowMs: MINUTE }, actor.userId);
  const lesson = await ctx.db.lesson.findFirst({ where: openLesson(actor, courseId, lessonId), select: { id: true } });
  if (!lesson) throw notFound();
  if (completed) {
    await ctx.db.lessonProgress.createMany({
      data: [{ studentId: actor.userId, lessonId, completedAt: ctx.now() }],
      skipDuplicates: true,
    });
  } else {
    await ctx.db.lessonProgress.deleteMany({ where: { studentId: actor.userId, lessonId } });
  }
  return { lessonId, completed };
}
