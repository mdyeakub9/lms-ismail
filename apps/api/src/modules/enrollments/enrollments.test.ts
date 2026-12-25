import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";
import { endEnrollment, enrollStudent } from "./index.js";

const t = setupTestApp();

const ZERO = "00000000-0000-4000-8000-000000000000";
const VIDEO = "dQw4w9WgXcQ";
const NOTES = "Secret lesson notes";

/** A published course with two lessons, and the admin who published it. */
async function publishedCourse(title = "Biology") {
  const teacher = as(t, (await loggedIn(t, "INSTRUCTOR")).token);
  const adminLogin = await loggedIn(t, "ADMIN");
  const admin = as(t, adminLogin.token);
  const id = (await teacher.post("/instructor/courses", { title, summary: "Cells" })).body.id as string;
  const sectionId = (await teacher.post(`/instructor/courses/${id}/sections`, { title: "S1" })).body.sections[0].id as string;
  const lessons = `/instructor/courses/${id}/sections/${sectionId}/lessons`;
  await teacher.post(lessons, { title: "L1", video: VIDEO, notes: NOTES });
  const detail = await teacher.post(lessons, { title: "L2", video: VIDEO });
  const lessonIds = detail.body.sections[0].lessons.map((l: { id: string }) => l.id) as [string, string];
  await teacher.post(`/instructor/courses/${id}/submit`);
  expect((await admin.post(`/admin/courses/${id}/approve`)).body.status).toBe("PUBLISHED");
  return { id, sectionId, lessonIds, teacher, admin, adminId: adminLogin.user.id };
}

async function student() {
  const login = await loggedIn(t, "STUDENT");
  return { ...login, api: as(t, login.token) };
}

const lessonPath = (course: { id: string; lessonIds: string[] }, n = 0) => `/student/courses/${course.id}/lessons/${course.lessonIds[n]}`;

describe("admin enrollment API (REQ-API-024)", () => {
  const routes: ["get" | "post", string][] = [
    ["get", `/admin/enrollments?studentId=${ZERO}`],
    ["post", "/admin/enrollments"],
    ["post", `/admin/enrollments/${ZERO}/remove`],
  ];

  it("not allowed: no login, a student or an instructor", async () => {
    for (const [method, path] of routes) expect((await request(t.app)[method](path)).status, path).toBe(401);
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const api = as(t, (await loggedIn(t, role)).token);
      for (const [method, path] of routes) expect((await api[method](path)).status, `${role} ${path}`).toBe(403);
    }
  });

  it("enrolls, lists, removes and enrolls again, with one audit entry per change", async () => {
    const course = await publishedCourse();
    const s = await student();
    const first = await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id });
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      id: expect.any(String),
      student: { id: s.user.id, name: "Test User", email: s.email },
      course: { id: course.id, title: "Biology", status: "PUBLISHED" },
      enrolledAt: expect.any(String),
    });
    // Repeating changes nothing.
    expect((await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id })).body).toEqual(first.body);

    for (const q of [`studentId=${s.user.id}`, `courseId=${course.id}`]) {
      expect((await course.admin.get(`/admin/enrollments?${q}`)).body).toMatchObject({ total: 1, items: [first.body] });
    }

    expect((await course.admin.post(`/admin/enrollments/${first.body.id}/remove`)).status).toBe(204);
    expect((await course.admin.post(`/admin/enrollments/${first.body.id}/remove`)).status).toBe(404);
    expect((await course.admin.get(`/admin/enrollments?courseId=${course.id}`)).body.total).toBe(0);
    expect((await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id })).status).toBe(200);

    const entries = await t.db.auditLog.findMany({
      where: { targetId: s.user.id, action: { in: ["STUDENT_ENROLLED", "ENROLLMENT_REMOVED"] } },
      orderBy: { createdAt: "asc" },
    });
    expect(entries.map((e) => e.action)).toEqual(["STUDENT_ENROLLED", "ENROLLMENT_REMOVED", "STUDENT_ENROLLED"]);
    expect(entries[0]).toMatchObject({ actorId: course.adminId, userAgent: "api-test", meta: { courseId: course.id, source: "ADMIN" } });
  });

  it("two enroll requests at once make one enrollment and one audit entry", async () => {
    const course = await publishedCourse();
    const s = await student();
    const body = { studentId: s.user.id, courseId: course.id };
    const both = await Promise.all([course.admin.post("/admin/enrollments", body), course.admin.post("/admin/enrollments", body)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(await t.db.auditLog.count({ where: { targetId: s.user.id, action: "STUDENT_ENROLLED" } })).toBe(1);
  });

  it("refuses unknown people, staff accounts, courses that are not published, and bad input", async () => {
    const course = await publishedCourse();
    const s = await student();
    const teacher = await loggedIn(t, "INSTRUCTOR");
    const post = (body: object) => course.admin.post("/admin/enrollments", body);
    expect((await post({ studentId: ZERO, courseId: course.id })).status).toBe(404);
    expect((await post({ studentId: teacher.user.id, courseId: course.id })).status).toBe(404);
    expect((await post({ studentId: s.user.id, courseId: ZERO })).status).toBe(404);
    const draft = (await as(t, teacher.token).post("/instructor/courses", { title: "Draft" })).body.id as string;
    expect((await post({ studentId: s.user.id, courseId: draft })).body).toEqual({ error: "course_not_published" });
    expect((await post({ studentId: s.user.id, courseId: course.id, source: "ADMIN" })).status).toBe(400);
    expect((await course.admin.get("/admin/enrollments")).status).toBe(400);
    expect((await course.admin.get(`/admin/enrollments?studentId=${ZERO}&courseId=${ZERO}`)).status).toBe(400);
    expect((await course.admin.get(`/admin/enrollments?studentId=${ZERO}&pageSize=101`)).status).toBe(400);
  });

  it("the functions for other modules roll back with the caller's transaction", async () => {
    const course = await publishedCourse();
    const s = await student();
    const input = { studentId: s.user.id, courseId: course.id, actorId: null, now: new Date() };
    await expect(
      t.db.$transaction(async (tx) => {
        expect(await enrollStudent(tx, { ...input, source: "ADMIN" })).toBe(true);
        throw new Error("payment failed");
      }),
    ).rejects.toThrow("payment failed");
    expect((await s.api.get(lessonPath(course))).status).toBe(404);
    expect(await t.db.auditLog.count({ where: { targetId: s.user.id, action: "STUDENT_ENROLLED" } })).toBe(0);
    expect(await t.db.$transaction((tx) => endEnrollment(tx, input))).toBe(false);
  });
});

describe("student course API (REQ-API-025, 026)", () => {
  it("not allowed: no login, staff", async () => {
    const paths = ["/student/my-courses", "/student/courses", `/student/courses/${ZERO}`, `/student/courses/${ZERO}/lessons/${ZERO}`];
    const progress = `/student/courses/${ZERO}/lessons/${ZERO}/progress`;
    for (const path of paths) expect((await request(t.app).get(path)).status, path).toBe(401);
    expect((await request(t.app).put(progress).send({ completed: true })).status).toBe(401);
    for (const role of ["INSTRUCTOR", "ADMIN", "SUPER_ADMIN"] as const) {
      const api = as(t, (await loggedIn(t, role)).token);
      for (const path of paths) expect((await api.get(path)).status, `${role} ${path}`).toBe(403);
      expect((await api.put(progress, { completed: true })).status).toBe(403);
    }
  });

  it("not allowed: a student who is not enrolled sees names only, never the video or notes", async () => {
    const course = await publishedCourse(`Open ${Date.now()}`);
    const s = await student();
    const detail = await s.api.get(`/student/courses/${course.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({ enrolled: false, lessonCount: 2, completedCount: 0, instructorName: "Test User" });
    expect(detail.body.sections[0].lessons[0]).toEqual({ id: course.lessonIds[0], title: "L1", completed: false });
    expect(detail.text).not.toContain(VIDEO);
    expect(detail.text).not.toContain(NOTES);
    const lesson = await s.api.get(lessonPath(course));
    expect(lesson.status).toBe(404);
    expect(lesson.body).toEqual({ error: "not_found" });
    expect((await s.api.put(`${lessonPath(course)}/progress`, { completed: true })).status).toBe(404);
    expect((await s.api.get("/student/my-courses")).body.total).toBe(0);
  });

  it("an enrolled student opens lessons and keeps their own progress", async () => {
    const course = await publishedCourse();
    const s = await student();
    const other = await student();
    for (const who of [s, other]) await course.admin.post("/admin/enrollments", { studentId: who.user.id, courseId: course.id });

    const lesson = await s.api.get(lessonPath(course));
    expect(lesson.body).toEqual({ id: course.lessonIds[0], courseId: course.id, title: "L1", notes: NOTES, videoId: VIDEO, completed: false });
    expect(lesson.headers["cache-control"]).toBe("no-store");

    for (let i = 0; i < 2; i++) {
      expect((await s.api.put(`${lessonPath(course)}/progress`, { completed: true })).body).toEqual({ lessonId: course.lessonIds[0], completed: true });
    }
    const detail = await s.api.get(`/student/courses/${course.id}`);
    expect(detail.body).toMatchObject({ enrolled: true, completedCount: 1 });
    expect(detail.text).not.toContain(VIDEO);
    const mine = await s.api.get("/student/my-courses");
    expect(mine.body.items).toEqual([
      { id: course.id, title: "Biology", coverUrl: null, instructorName: "Test User", lessonCount: 2, completedCount: 1, enrolledAt: expect.any(String), available: true },
    ]);
    // Another student's progress is their own.
    expect((await other.api.get("/student/my-courses")).body.items[0].completedCount).toBe(0);
    expect((await other.api.get(lessonPath(course))).body.completed).toBe(false);

    await s.api.put(`${lessonPath(course)}/progress`, { completed: false });
    expect((await s.api.get("/student/my-courses")).body.items[0].completedCount).toBe(0);
    expect((await s.api.put(`${lessonPath(course)}/progress`, { completed: true, studentId: other.user.id })).status).toBe(400);
  });

  it("not allowed: after removal the lesson closes at once; progress comes back with a new enrollment", async () => {
    const course = await publishedCourse();
    const s = await student();
    const body = { studentId: s.user.id, courseId: course.id };
    const { id } = (await course.admin.post("/admin/enrollments", body)).body as { id: string };
    await s.api.put(`${lessonPath(course)}/progress`, { completed: true });
    await course.admin.post(`/admin/enrollments/${id}/remove`);
    expect((await s.api.get(lessonPath(course))).status).toBe(404);
    expect((await s.api.get(`/student/courses/${course.id}`)).body).toMatchObject({ enrolled: false, completedCount: 0 });
    await course.admin.post("/admin/enrollments", body);
    expect((await s.api.get(`/student/courses/${course.id}`)).body.completedCount).toBe(1);
  });

  it("not allowed: lessons of an unpublished course, a deleted lesson, or through another course", async () => {
    const course = await publishedCourse();
    const second = await publishedCourse("Chemistry");
    const s = await student();
    await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id });

    // Enrolled in one course, asking for a lesson of another one through it.
    expect((await s.api.get(`/student/courses/${course.id}/lessons/${second.lessonIds[0]}`)).status).toBe(404);
    expect((await s.api.get(lessonPath(second))).status).toBe(404);

    await course.teacher.delete(`/instructor/courses/${course.id}/lessons/${course.lessonIds[1]}`);
    expect((await s.api.get(lessonPath(course, 1))).status).toBe(404);

    await course.admin.post(`/admin/courses/${course.id}/unpublish`, { reason: "Fix it" });
    expect((await s.api.get(lessonPath(course))).status).toBe(404);
    expect((await s.api.get(`/student/courses/${course.id}`)).status).toBe(404);
    expect((await s.api.put(`${lessonPath(course)}/progress`, { completed: true })).status).toBe(404);
    expect((await s.api.get("/student/my-courses")).body.items[0]).toMatchObject({ id: course.id, available: false, lessonCount: 1 });
  });

  it("the catalog lists only published courses, with search and the enrolled mark", async () => {
    const tag = `zc${Date.now()}`;
    const course = await publishedCourse(`Open ${tag}`);
    const hidden = await publishedCourse(`Hidden ${tag}`);
    await hidden.admin.post(`/admin/courses/${hidden.id}/unpublish`, { reason: "x" });
    const s = await student();
    const list = await s.api.get(`/student/courses?q=${tag.toUpperCase()}`);
    expect(list.body).toMatchObject({ total: 1, page: 1, pageSize: 25 });
    expect(list.body.items).toEqual([
      { id: course.id, title: `Open ${tag}`, summary: "Cells", coverUrl: null, instructorName: "Test User", lessonCount: 2, enrolled: false },
    ]);
    await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id });
    expect((await s.api.get(`/student/courses?q=${tag}`)).body.items[0].enrolled).toBe(true);
    expect((await s.api.get("/student/courses?pageSize=101")).status).toBe(400);
    expect((await s.api.get("/student/courses?status=DRAFT")).status).toBe(400);
  });
});

describe("progress write limit (REQ-API-025)", () => {
  const limited = setupTestApp({ STUDENT_WRITES_PER_MINUTE: "1" });
  it("not allowed: more than the set number of progress changes per minute", async () => {
    const api = as(limited, (await loggedIn(limited, "STUDENT")).token);
    const path = `/student/courses/${ZERO}/lessons/${ZERO}/progress`;
    expect((await api.put(path, { completed: true })).status).toBe(404);
    expect((await api.put(path, { completed: true })).status).toBe(429);
  });
});

describe("lesson pictures (REQ-API-027)", () => {
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const youtube = (answer: () => Response | Promise<Response>) => {
    const fake = vi.fn(async (_url: string, _init?: RequestInit) => answer());
    vi.stubGlobal("fetch", fake);
    return fake;
  };
  afterEach(() => vi.unstubAllGlobals());

  const enrolled = async () => {
    const course = await publishedCourse();
    const s = await student();
    const enrollment = await course.admin.post("/admin/enrollments", { studentId: s.user.id, courseId: course.id });
    return { course, s, enrollmentId: enrollment.body.id as string, path: `${lessonPath(course)}/picture` };
  };

  it("gives an enrolled student the picture and asks YouTube only once", async () => {
    const { s, path, course } = await enrolled();
    const fake = youtube(() => new Response(JPEG));
    const res = await s.api.get(path);
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/jpeg");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(Buffer.compare(res.body as Buffer, JPEG)).toBe(0);
    expect(JSON.stringify(res.headers)).not.toContain(VIDEO);
    // The second lesson has the same video.
    expect((await s.api.get(`${lessonPath(course, 1)}/picture`)).status).toBe(200);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(fake.mock.calls[0]?.[0]).toBe(`https://i.ytimg.com/vi/${VIDEO}/mqdefault.jpg`);
    expect(fake.mock.calls[0]?.[1]).toMatchObject({ redirect: "error" });
  });

  it("not allowed: no login, staff, not enrolled, enrollment removed, unpublished; YouTube is not asked", async () => {
    const { course, s, enrollmentId, path } = await enrolled();
    const fake = youtube(() => new Response(JPEG));
    expect((await request(t.app).get(path)).status).toBe(401);
    expect((await course.teacher.get(path)).status).toBe(403);
    const stranger = await (await student()).api.get(path);
    expect(stranger.status).toBe(404);
    expect(stranger.body).toEqual((await s.api.get(`/student/courses/${course.id}/lessons/${ZERO}/picture`)).body);
    await course.admin.post(`/admin/enrollments/${enrollmentId}/remove`);
    expect((await s.api.get(path)).status).toBe(404);
    expect(fake).not.toHaveBeenCalled();
  });

  it("answers not found when YouTube fails, sends no JPEG or sends too much, and does not ask again at once", async () => {
    const answers: (() => Response | Promise<Response>)[] = [
      () => Promise.reject(new Error("offline")),
      () => new Response("gone", { status: 404 }),
      () => new Response("<html>"),
      () => new Response(Buffer.concat([JPEG, Buffer.alloc(200_001)])),
    ];
    const { s, path } = await enrolled();
    for (const answer of answers) {
      const fake = youtube(answer);
      expect((await s.api.get(path)).status).toBe(404);
      expect((await s.api.get(path)).status).toBe(404);
      expect(fake).toHaveBeenCalledTimes(1);
      await t.redis.flushdb();
    }
  });
});

describe("lesson picture limit (REQ-API-027)", () => {
  const limited = setupTestApp({ LESSON_PICTURES_PER_MINUTE: "1" });
  it("not allowed: more than the set number per minute", async () => {
    const api = as(limited, (await loggedIn(limited, "STUDENT")).token);
    const path = `/student/courses/${ZERO}/lessons/${ZERO}/picture`;
    expect((await api.get(path)).status).toBe(404);
    expect((await api.get(path)).status).toBe(429);
  });
});
