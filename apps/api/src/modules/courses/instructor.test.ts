import request from "supertest";
import { describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ INSTRUCTOR_MAX_COURSES: "3", COURSE_MAX_SECTIONS: "3", COURSE_MAX_LESSONS: "4" });

const ZERO = "00000000-0000-4000-8000-000000000000";
const VIDEO = "dQw4w9WgXcQ";

type Api = ReturnType<typeof as>;

async function instructor() {
  const login = await loggedIn(t, "INSTRUCTOR");
  return { ...login, api: as(t, login.token) };
}

/** A course with one section holding two lessons (with videos). */
async function buildCourse(api: Api) {
  const course = await api.post("/instructor/courses", { title: "Algebra basics", summary: "Short", description: "Line 1\r\nLine 2" });
  expect(course.status).toBe(201);
  const id = course.body.id as string;
  const withSection = await api.post(`/instructor/courses/${id}/sections`, { title: "Week 1" });
  const sectionId = withSection.body.sections[0].id as string;
  await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L1", video: `https://youtu.be/${VIDEO}` });
  const done = await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L2", video: VIDEO });
  return { id, sectionId, detail: done.body };
}

describe("instructor course API access (REQ-API-020)", () => {
  const routes: [string, string][] = [
    ["get", "/instructor/courses"],
    ["post", "/instructor/courses"],
    ["get", `/instructor/courses/${ZERO}`],
    ["patch", `/instructor/courses/${ZERO}`],
    ["delete", `/instructor/courses/${ZERO}`],
    ["post", `/instructor/courses/${ZERO}/submit`],
    ["post", `/instructor/courses/${ZERO}/cancel-submission`],
    ["post", `/instructor/courses/${ZERO}/sections`],
    ["put", `/instructor/courses/${ZERO}/section-order`],
    ["patch", `/instructor/courses/${ZERO}/sections/${ZERO}`],
    ["delete", `/instructor/courses/${ZERO}/sections/${ZERO}`],
    ["post", `/instructor/courses/${ZERO}/sections/${ZERO}/lessons`],
    ["put", `/instructor/courses/${ZERO}/sections/${ZERO}/lesson-order`],
    ["patch", `/instructor/courses/${ZERO}/lessons/${ZERO}`],
    ["delete", `/instructor/courses/${ZERO}/lessons/${ZERO}`],
  ];

  const call = (api: Api | null, method: string, path: string) => {
    if (!api) {
      const r = request(t.app);
      if (method === "get") return r.get(path);
      if (method === "delete") return r.delete(path);
      if (method === "patch") return r.patch(path).send({});
      if (method === "put") return r.put(path).send({});
      return r.post(path).send({});
    }
    switch (method) {
      case "get":
        return api.get(path);
      case "delete":
        return api.delete(path);
      case "patch":
        return api.patch(path, {});
      case "put":
        return api.put(path, {});
      default:
        return api.post(path, {});
    }
  };

  it("not allowed: without a login every route answers 401", async () => {
    for (const [method, path] of routes) expect((await call(null, method, path)).status, `${method} ${path}`).toBe(401);
  });

  it("not allowed: students, admins and Super Admins get 403 on every route", async () => {
    for (const role of ["STUDENT", "ADMIN", "SUPER_ADMIN"] as const) {
      const { token } = await loggedIn(t, role);
      for (const [method, path] of routes) {
        expect((await call(as(t, token), method, path)).status, `${role} ${method} ${path}`).toBe(403);
      }
    }
  });

  it("not allowed: another instructor's course, section and lesson answer 404 everywhere", async () => {
    const owner = await instructor();
    const { id, sectionId, detail } = await buildCourse(owner.api);
    const lessonId = detail.sections[0].lessons[0].id as string;
    const other = await instructor();
    const api = other.api;

    expect((await api.get(`/instructor/courses/${id}`)).status).toBe(404);
    expect((await api.patch(`/instructor/courses/${id}`, { title: "Hacked title" })).status).toBe(404);
    expect((await api.delete(`/instructor/courses/${id}`)).status).toBe(404);
    expect((await api.post(`/instructor/courses/${id}/submit`)).status).toBe(404);
    expect((await api.post(`/instructor/courses/${id}/sections`, { title: "X" })).status).toBe(404);
    expect((await api.put(`/instructor/courses/${id}/section-order`, { sectionIds: [sectionId] })).status).toBe(404);
    expect((await api.patch(`/instructor/courses/${id}/sections/${sectionId}`, { title: "X" })).status).toBe(404);
    expect((await api.delete(`/instructor/courses/${id}/sections/${sectionId}`)).status).toBe(404);
    expect((await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "X" })).status).toBe(404);
    expect((await api.patch(`/instructor/courses/${id}/lessons/${lessonId}`, { title: "X" })).status).toBe(404);
    expect((await api.delete(`/instructor/courses/${id}/lessons/${lessonId}`)).status).toBe(404);
    expect((await api.get("/instructor/courses")).body.total).toBe(0);

    // Their own course ID with the owner's section or lesson ID: still not found.
    const mine = (await api.post("/instructor/courses", { title: "My course" })).body.id as string;
    expect((await api.patch(`/instructor/courses/${mine}/sections/${sectionId}`, { title: "X" })).status).toBe(404);
    expect((await api.post(`/instructor/courses/${mine}/sections/${sectionId}/lessons`, { title: "X" })).status).toBe(404);
    expect((await api.patch(`/instructor/courses/${mine}/lessons/${lessonId}`, { title: "X" })).status).toBe(404);
    expect((await api.delete(`/instructor/courses/${mine}/lessons/${lessonId}`)).status).toBe(404);

    // Nothing of the owner's changed.
    expect((await owner.api.get(`/instructor/courses/${id}`)).body).toMatchObject({ title: "Algebra basics", lessonCount: 2 });
  });

  it("not allowed: a lesson cannot be moved into another instructor's section", async () => {
    const owner = await instructor();
    const theirs = await buildCourse(owner.api);
    const me = await instructor();
    const mine = await buildCourse(me.api);
    const lessonId = mine.detail.sections[0].lessons[0].id as string;
    const res = await me.api.patch(`/instructor/courses/${mine.id}/lessons/${lessonId}`, { sectionId: theirs.sectionId });
    expect(res.status).toBe(404);
  });
});

describe("courses, sections and lessons (REQ-INS-010, 011, 012)", () => {
  it("creates, lists and reads a course with plain text, newest change first", async () => {
    const { api } = await instructor();
    const { id, detail } = await buildCourse(api);
    expect(detail).toMatchObject({
      id,
      title: "Algebra basics",
      summary: "Short",
      description: "Line 1\nLine 2",
      status: "DRAFT",
      reviewReason: null,
      everPublished: false,
      lessonCount: 2,
    });
    expect(detail.sections[0].lessons.map((l: { videoId: string }) => l.videoId)).toEqual([VIDEO, VIDEO]);
    expect(detail.instructor).toBeUndefined();

    t.clock.now = new Date(t.clock.now.getTime() + 1000);
    const second = (await api.post("/instructor/courses", { title: "Geometry" })).body.id as string;
    const list = await api.get("/instructor/courses");
    expect(list.status).toBe(200);
    expect(list.body.items.map((c: { id: string }) => c.id)).toEqual([second, id]);
    expect(list.body.items[1]).toEqual({ id, title: "Algebra basics", coverUrl: null, status: "DRAFT", lessonCount: 2, updatedAt: expect.any(String) });
    expect((await api.get("/instructor/courses?status=IN_REVIEW")).body.total).toBe(0);
  });

  it("refuses bad input: unknown fields, short titles, control characters, other video sites", async () => {
    const { api } = await instructor();
    expect((await api.post("/instructor/courses", { title: "Ok title", instructorId: ZERO })).status).toBe(400);
    expect((await api.post("/instructor/courses", { title: "ab" })).status).toBe(400);
    expect((await api.post("/instructor/courses", { title: "Bad\u0000title" })).status).toBe(400);
    expect((await api.post("/instructor/courses", { title: "Two\nlines" })).status).toBe(400);
    expect((await api.post("/instructor/courses", { title: "x".repeat(151) })).status).toBe(400);
    expect((await api.post("/instructor/courses", { title: "Fine", description: "x".repeat(5001) })).status).toBe(400);
    const course = await buildCourse(api);
    expect((await api.patch(`/instructor/courses/${course.id}`, {})).status).toBe(400);
    expect((await api.patch(`/instructor/courses/${course.id}`, { status: "PUBLISHED" })).status).toBe(400);
    const add = (video: string) => api.post(`/instructor/courses/${course.id}/sections/${course.sectionId}/lessons`, { title: "L", video });
    expect((await add("https://vimeo.com/123")).status).toBe(400);
    expect((await add(`https://evil.example/watch?v=${VIDEO}`)).status).toBe(400);
    expect((await api.get("/instructor/courses/not-a-uuid")).status).toBe(400);
  });

  it("text is kept exactly as plain text (no HTML handling needed or done)", async () => {
    const { api } = await instructor();
    const res = await api.post("/instructor/courses", { title: "<b>Bold</b> & co", description: "<script>x</script>" });
    expect(res.body).toMatchObject({ title: "<b>Bold</b> & co", description: "<script>x</script>" });
  });

  it("edits, renames, reorders, moves and deletes", async () => {
    const { api } = await instructor();
    const { id, sectionId, detail } = await buildCourse(api);
    const [l1, l2] = detail.sections[0].lessons.map((l: { id: string }) => l.id) as [string, string];

    expect((await api.patch(`/instructor/courses/${id}`, { title: "Algebra 2" })).body.title).toBe("Algebra 2");
    const s2 = (await api.post(`/instructor/courses/${id}/sections`, { title: "Week 2" })).body.sections[1].id as string;
    expect((await api.patch(`/instructor/courses/${id}/sections/${s2}`, { title: "Week two" })).body.sections[1].title).toBe("Week two");

    // Section order.
    let res = await api.put(`/instructor/courses/${id}/section-order`, { sectionIds: [s2, sectionId] });
    expect(res.body.sections.map((s: { id: string }) => s.id)).toEqual([s2, sectionId]);
    // Lesson order.
    res = await api.put(`/instructor/courses/${id}/sections/${sectionId}/lesson-order`, { lessonIds: [l2, l1] });
    expect(res.body.sections[1].lessons.map((l: { id: string }) => l.id)).toEqual([l2, l1]);
    // Move L1 to Week two; change its video and notes.
    res = await api.patch(`/instructor/courses/${id}/lessons/${l1}`, { sectionId: s2, video: null, notes: "Read p. 4" });
    expect(res.body.sections[0].lessons).toEqual([{ id: l1, title: "L1", videoId: null, notes: "Read p. 4", position: 0 }]);
    expect(res.body.sections[1].lessons.map((l: { id: string }) => l.id)).toEqual([l2]);
    // Delete a lesson, then a section with its lessons.
    res = await api.delete(`/instructor/courses/${id}/lessons/${l2}`);
    expect(res.body.lessonCount).toBe(1);
    res = await api.delete(`/instructor/courses/${id}/sections/${s2}`);
    expect(res.body.sections.map((s: { id: string }) => s.id)).toEqual([sectionId]);
    expect(res.body.lessonCount).toBe(0);
    expect((await api.patch(`/instructor/courses/${id}/lessons/${l1}`, { title: "Back" })).status).toBe(404);
    // Soft delete only.
    expect(await t.db.lesson.count({ where: { id: { in: [l1, l2] }, deletedAt: { not: null } } })).toBe(2);
  });

  it("not allowed: an order list with missing, extra, repeated or foreign IDs", async () => {
    const { api } = await instructor();
    const { id, sectionId, detail } = await buildCourse(api);
    const [l1, l2] = detail.sections[0].lessons.map((l: { id: string }) => l.id) as [string, string];
    const order = (lessonIds: string[]) => api.put(`/instructor/courses/${id}/sections/${sectionId}/lesson-order`, { lessonIds });
    expect((await order([l1])).status).toBe(400);
    expect((await order([l1, l2, ZERO])).status).toBe(400);
    expect((await order([l1, l1])).status).toBe(400);
    expect((await order([l1, ZERO])).status).toBe(400);
    expect((await api.put(`/instructor/courses/${id}/section-order`, { sectionIds: [ZERO] })).status).toBe(400);
  });

  it("limits: courses per instructor, sections and lessons per course (settings)", async () => {
    const { api } = await instructor();
    const { id, sectionId } = await buildCourse(api);
    await api.post("/instructor/courses", { title: "Course 2" });
    await api.post("/instructor/courses", { title: "Course 3" });
    expect((await api.post("/instructor/courses", { title: "Course 4" })).body).toEqual({ error: "limit_reached" });

    await api.post(`/instructor/courses/${id}/sections`, { title: "S2" });
    await api.post(`/instructor/courses/${id}/sections`, { title: "S3" });
    const extra = await api.post(`/instructor/courses/${id}/sections`, { title: "S4" });
    expect([extra.status, extra.body]).toEqual([409, { error: "limit_reached" }]);

    await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L3" });
    await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L4" });
    const tooMany = await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L5" });
    expect([tooMany.status, tooMany.body]).toEqual([409, { error: "limit_reached" }]);
  });

  it("two creates at once cannot pass the course limit together", async () => {
    const { api } = await instructor();
    await api.post("/instructor/courses", { title: "Course 1" });
    const results = await Promise.all([1, 2, 3].map((n) => api.post("/instructor/courses", { title: `Parallel ${n}` })));
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    expect((await api.get("/instructor/courses")).body.total).toBe(3);
  });
});

describe("submit, review lock and delete (REQ-INS-013, 014)", () => {
  it("lists what is missing before a course can be submitted", async () => {
    const { api } = await instructor();
    const id = (await api.post("/instructor/courses", { title: "Empty" })).body.id as string;
    let res = await api.post(`/instructor/courses/${id}/submit`);
    expect([res.status, res.body]).toEqual([409, { error: "not_ready", problems: ["no_sections", "no_lessons"] }]);
    const sectionId = (await api.post(`/instructor/courses/${id}/sections`, { title: "S" })).body.sections[0].id;
    await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "No video" });
    res = await api.post(`/instructor/courses/${id}/submit`);
    expect(res.body).toEqual({ error: "not_ready", problems: ["lesson_without_video"] });
    expect((await api.get(`/instructor/courses/${id}`)).body.status).toBe("DRAFT");
  });

  it("a course in review cannot be changed until the submission is cancelled", async () => {
    const { api } = await instructor();
    const { id, sectionId, detail } = await buildCourse(api);
    const lessonId = detail.sections[0].lessons[0].id as string;
    const res = await api.post(`/instructor/courses/${id}/submit`);
    expect(res.body.status).toBe("IN_REVIEW");

    const locked = [
      await api.patch(`/instructor/courses/${id}`, { title: "Changed" }),
      await api.post(`/instructor/courses/${id}/sections`, { title: "X" }),
      await api.patch(`/instructor/courses/${id}/sections/${sectionId}`, { title: "X" }),
      await api.delete(`/instructor/courses/${id}/sections/${sectionId}`),
      await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "X" }),
      await api.patch(`/instructor/courses/${id}/lessons/${lessonId}`, { title: "X" }),
      await api.delete(`/instructor/courses/${id}/lessons/${lessonId}`),
      await api.put(`/instructor/courses/${id}/section-order`, { sectionIds: [sectionId] }),
      await api.delete(`/instructor/courses/${id}`),
    ];
    for (const r of locked) expect([r.status, r.body]).toEqual([409, { error: "course_in_review" }]);
    expect((await api.post(`/instructor/courses/${id}/submit`)).body).toEqual({ error: "invalid_status" });

    expect((await api.post(`/instructor/courses/${id}/cancel-submission`)).body.status).toBe("DRAFT");
    expect((await api.post(`/instructor/courses/${id}/cancel-submission`)).status).toBe(409);
    expect((await api.patch(`/instructor/courses/${id}`, { title: "Changed" })).status).toBe(200);
  });

  it("two submits at once: only one wins", async () => {
    const { api } = await instructor();
    const { id } = await buildCourse(api);
    const results = await Promise.all([1, 2, 3].map(() => api.post(`/instructor/courses/${id}/submit`)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it("deletes a never-published course (soft delete); refuses a once-published one", async () => {
    const { api } = await instructor();
    const { id } = await buildCourse(api);
    expect((await api.delete(`/instructor/courses/${id}`)).status).toBe(204);
    expect((await api.get(`/instructor/courses/${id}`)).status).toBe(404);
    expect((await api.get("/instructor/courses")).body.total).toBe(0);
    expect(await t.db.course.count({ where: { id, deletedAt: { not: null } } })).toBe(1);

    const other = await buildCourse(api);
    await t.db.course.update({ where: { id: other.id }, data: { status: "UNPUBLISHED", firstPublishedAt: new Date() } });
    const res = await api.delete(`/instructor/courses/${other.id}`);
    expect([res.status, res.body]).toEqual([409, { error: "was_published" }]);
  });
});

describe("audit and limits (REQ-API-020, 022)", () => {
  it("every change writes an audit entry with IDs only, never text or video IDs", async () => {
    const { api, user } = await instructor();
    const { id } = await buildCourse(api);
    await api.patch(`/instructor/courses/${id}`, { title: "Secret title text" });
    const entries = await t.db.auditLog.findMany({ where: { actorId: user.id, action: { not: "LOGIN_SUCCESS" } }, orderBy: { createdAt: "asc" } });
    expect(entries.map((e) => e.action)).toEqual(
      expect.arrayContaining(["COURSE_CREATED", "SECTION_CREATED", "LESSON_CREATED", "COURSE_UPDATED"]),
    );
    const dump = JSON.stringify(entries);
    expect(dump).not.toContain(VIDEO);
    expect(dump).not.toContain("Secret title text");
    expect(dump).not.toContain("Algebra");
    expect(entries.every((e) => (e.meta as { courseId?: string } | null)?.courseId === id || e.action === "TWO_FACTOR_ENABLED")).toBe(true);
    // Reading writes nothing.
    const before = await t.db.auditLog.count({ where: { actorId: user.id } });
    await api.get(`/instructor/courses/${id}`);
    await api.get("/instructor/courses");
    expect(await t.db.auditLog.count({ where: { actorId: user.id } })).toBe(before);
  });
});
