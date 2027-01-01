import type { SubjectDetail, SubjectSummary } from "@lms/shared";
import { HttpError } from "../../lib/errors.js";
import type { Db } from "../../lib/db.js";
import type { Prisma } from "../../generated/prisma/client.js";

// Loading and shaping course answers (REQ-API-019 to 022, 090 to 093). Answers
// carry only what the screens need. The video ID is only in a subject's own
// content, which only its instructors and admins can reach (REQ-API-022).

export type Tx = Prisma.TransactionClient;

export const notFound = () => new HttpError(404, "not_found");
export const conflict = (code: string) => new HttpError(409, code);

export const live = { deletedAt: null } as const;
export const ordered = [{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }] as const;

/** The instructors of a subject, in the order they were added: names only, never emails. */
export const instructorsSelect = {
  orderBy: [{ addedAt: "asc" }, { instructorId: "asc" }],
  select: { instructor: { select: { id: true, name: true } } },
} as const satisfies Prisma.CourseSubject$instructorsArgs;

/** What is needed to name the instructors of a whole course. */
export const courseInstructorsSelect = {
  where: live,
  orderBy: [...ordered],
  select: { instructors: instructorsSelect },
} satisfies Prisma.Course$subjectsArgs;

type WithInstructors = { instructors: { instructor: { id: string; name: string } }[] };

/** Every instructor of the given subjects once, in order. */
export function instructorNames(subjects: WithInstructors[]): string[] {
  const byId = new Map(subjects.flatMap((s) => s.instructors.map(({ instructor }) => [instructor.id, instructor.name] as const)));
  return [...byId.values()];
}

const summarySelect = {
  id: true,
  name: true,
  instructors: instructorsSelect,
  sections: { where: live, select: { id: true, _count: { select: { lessons: { where: live } } } } },
} satisfies Prisma.CourseSubjectSelect;

/** The subjects of one course with their numbers, in order. */
export async function loadSubjects(db: Db | Tx, where: Prisma.CourseSubjectWhereInput & { courseId: string }): Promise<SubjectSummary[]> {
  const rows = await db.courseSubject.findMany({ where: { ...where, ...live }, orderBy: [...ordered], select: summarySelect });
  const missing = await db.lesson.groupBy({
    by: ["sectionId"],
    where: { courseId: where.courseId, youtubeVideoId: null, ...live },
    _count: { _all: true },
  });
  const missingIn = new Map(missing.map((m) => [m.sectionId, m._count._all]));
  const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
  return rows.map((s) => ({
    id: s.id,
    name: s.name,
    instructors: s.instructors.map((i) => i.instructor),
    sectionCount: s.sections.length,
    lessonCount: sum(s.sections.map((x) => x._count.lessons)),
    lessonsWithoutVideo: sum(s.sections.map((x) => missingIn.get(x.id) ?? 0)),
  }));
}

/** One subject with its sections, lessons, videos and notes. The caller's `where` holds the access rule. */
export async function loadSubject(db: Db | Tx, where: Prisma.CourseSubjectWhereInput): Promise<SubjectDetail> {
  const row = await db.courseSubject.findFirst({
    where: { ...where, ...live },
    select: {
      id: true,
      courseId: true,
      name: true,
      course: { select: { title: true, status: true } },
      instructors: instructorsSelect,
      sections: {
        where: live,
        orderBy: [...ordered],
        select: {
          id: true,
          title: true,
          position: true,
          lessons: {
            where: live,
            orderBy: [...ordered],
            select: { id: true, title: true, youtubeVideoId: true, notes: true, position: true },
          },
        },
      },
    },
  });
  if (!row) throw notFound();
  return {
    ...row,
    instructors: row.instructors.map((i) => i.instructor),
    sections: row.sections.map((s) => ({
      ...s,
      lessons: s.lessons.map(({ youtubeVideoId, ...l }) => ({ ...l, videoId: youtubeVideoId })),
    })),
  };
}

/**
 * Takes the row lock of a live course (the update), so changes to one course
 * run one after the other (REQ-API-020).
 */
export async function lockCourse(tx: Tx, courseId: string, now: Date): Promise<void> {
  const touched = await tx.course.updateMany({ where: { id: courseId, ...live }, data: { updatedAt: now } });
  if (touched.count === 0) throw notFound();
}

/**
 * Checks a new order: the person must have seen the current one, else somebody
 * else changed it in between (REQ-INS-091); and the new one must name exactly
 * the same IDs, each once.
 */
export function assertReorder(current: string[], seen: string[], wanted: string[]): void {
  if (current.length !== seen.length || current.some((id, i) => id !== seen.at(i))) throw conflict("changed_meanwhile");
  const set = new Set(wanted);
  if (set.size !== wanted.length || set.size !== current.length || !current.every((id) => set.has(id))) {
    throw new HttpError(400, "invalid_order");
  }
}
