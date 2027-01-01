import request from "supertest";
import { describe, expect, it } from "vitest";
import { addTo, fillSubject, makeCourse, person, publish, VIDEO, ZERO, type Api } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ SUBJECT_MAX_SECTIONS: "3", SUBJECT_MAX_LESSONS: "4", INSTRUCTOR_WRITES_PER_MINUTE: "100000" });

type Verb = "get" | "post" | "put" | "patch" | "delete";
type Call = [Verb, string, object?];
const call = (api: Api, [verb, path, body]: Call) => (verb === "get" || verb === "delete" ? api[verb](path) : api[verb](path, body));

/** Every route that works inside one subject, with valid input. */
const subjectCalls = (courseId: string, subjectId: string, sectionId: string, lessonId: string): Call[] => {
  const base = `/instructor/courses/${courseId}/subjects/${subjectId}`;
  return [
    ["get", base],
    ["post", `${base}/sections`, { title: "X" }],
    ["put", `${base}/section-order`, { ids: [sectionId], seenIds: [sectionId] }],
    ["patch", `${base}/sections/${sectionId}`, { title: "X" }],
    ["post", `${base}/sections/${sectionId}/lessons`, { title: "X" }],
    ["put", `${base}/sections/${sectionId}/lesson-order`, { ids: [lessonId], seenIds: [lessonId] }],
    ["patch", `${base}/lessons/${lessonId}`, { title: "X" }],
    ["delete", `${base}/lessons/${lessonId}`],
    ["delete", `${base}/sections/${sectionId}`],
  ];
};

/** A subject with one section of two lessons. */
async function filled(subjects = ["Arabic"]) {
  const course = await makeCourse(t, { subjects });
  const first = await fillSubject(course.teacher.api, course.id, course.subjectId, ["L1", "L2"]);
  return { ...course, ...first };
}

describe("instructor course API access (REQ-API-020, 093)", () => {
  const routes: Call[] = [["get", "/instructor/courses"], ["get", `/instructor/courses/${ZERO}`], ...subjectCalls(ZERO, ZERO, ZERO, ZERO)];

  it("not allowed: without a login every route answers 401", async () => {
    for (const [verb, path, body] of routes) expect((await request(t.app)[verb](path).send(body)).status, `${verb} ${path}`).toBe(401);
  });

  it("not allowed: students, admins and Super Admins get 403 on every route", async () => {
    for (const role of ["STUDENT", "ADMIN", "SUPER_ADMIN"] as const) {
      const { api } = await person(t, role);
      for (const r of routes) expect((await call(api, r)).status, `${role} ${r[0]} ${r[1]}`).toBe(403);
    }
  });

  it("not allowed: an instructor cannot create, edit or delete a course or a subject", async () => {
    const c = await filled();
    const api = c.teacher.api;
    expect((await api.post("/instructor/courses", { title: "Mine" })).status).toBe(404);
    expect((await api.patch(`/instructor/courses/${c.id}`, { title: "Mine" })).status).toBe(404);
    expect((await api.delete(`/instructor/courses/${c.id}`)).status).toBe(404);
    expect((await api.post(`/instructor/courses/${c.id}/subjects`, { name: "Mine" })).status).toBe(404);
    expect((await api.patch(c.base, { name: "Mine" })).status).toBe(404);
    expect((await api.delete(c.base)).status).toBe(404);
  });

  it("not allowed: somebody not in the course gets 404 on every route, the same as for a missing subject", async () => {
    const c = await filled();
    const { api } = await person(t, "INSTRUCTOR");
    for (const r of [["get", `/instructor/courses/${c.id}`] as Call, ...subjectCalls(c.id, c.subjectId, c.sectionId, c.lessonIds[0]!)]) {
      const res = await call(api, r);
      expect([res.status, res.body], `${r[0]} ${r[1]}`).toEqual([404, { error: "not_found" }]);
    }
    expect((await api.get("/instructor/courses")).body.total).toBe(0);
    expect((await c.teacher.api.get(c.base)).body).toEqual(c.detail);
  });

  it("not allowed: another subject of the same course, and its sections and lessons through the own subject", async () => {
    const c = await filled(["Arabic", "Bangla"]);
    const bangla = c.subjectIds[1]!;
    const other = await person(t, "INSTRUCTOR");
    await addTo(c.admin.api, c.id, [bangla], other.user.id);
    const mine = await fillSubject(other.api, c.id, bangla, ["B1"]);
    const arabicLesson = c.lessonIds[0]!;

    for (const r of subjectCalls(c.id, c.subjectId, c.sectionId, arabicLesson)) expect((await call(other.api, r)).status, `${r[0]} ${r[1]}`).toBe(404);
    // Through the own subject, with the other subject's IDs.
    const mixed: Call[] = [
      ["patch", `${mine.base}/sections/${c.sectionId}`, { title: "X" }],
      ["delete", `${mine.base}/sections/${c.sectionId}`],
      ["post", `${mine.base}/sections/${c.sectionId}/lessons`, { title: "X" }],
      ["put", `${mine.base}/sections/${c.sectionId}/lesson-order`, { ids: c.lessonIds, seenIds: c.lessonIds }],
      ["patch", `${mine.base}/lessons/${arabicLesson}`, { title: "X" }],
      ["delete", `${mine.base}/lessons/${arabicLesson}`],
      // Nor can a lesson be moved there.
      ["patch", `${mine.base}/lessons/${mine.lessonIds[0]}`, { sectionId: c.sectionId }],
    ];
    for (const r of mixed) expect((await call(other.api, r)).status, `${r[0]} ${r[1]}`).toBe(404);
    expect((await c.teacher.api.get(c.base)).body).toEqual(c.detail);
  });

  it("not allowed: after an admin removes the instructor, at once; the lessons stay", async () => {
    const c = await filled(["Arabic", "Bangla"]);
    await c.admin.api.delete(`/admin/courses/${c.id}/subjects/${c.subjectId}/instructors/${c.teacher.user.id}`);
    for (const r of subjectCalls(c.id, c.subjectId, c.sectionId, c.lessonIds[0]!)) expect((await call(c.teacher.api, r)).status).toBe(404);
    // The other subject is still theirs, and the lost one is only a name.
    const course = await c.teacher.api.get(`/instructor/courses/${c.id}`);
    expect(course.body).toMatchObject({ subjects: [{ name: "Bangla" }], otherSubjects: ["Arabic"] });
    expect((await c.admin.api.get(`/admin/courses/${c.id}`)).body.lessonCount).toBe(2);
  });

  it("not allowed: a deleted course or subject", async () => {
    const c = await filled(["Arabic", "Bangla"]);
    await c.admin.api.delete(`/admin/courses/${c.id}/subjects/${c.subjectId}`);
    expect((await c.teacher.api.get(c.base)).status).toBe(404);
    await c.admin.api.delete(`/admin/courses/${c.id}`);
    expect((await c.teacher.api.get(`/instructor/courses/${c.id}`)).status).toBe(404);
    expect((await c.teacher.api.get("/instructor/courses")).body.total).toBe(0);
  });
});

describe("the instructor's courses (REQ-INS-010, 090)", () => {
  it("lists courses with the own subjects, and shows other subjects by name only", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic", "Bangla", "ICT"], summary: "Short", description: "Line 1\r\nLine 2" });
    const me = await person(t, "INSTRUCTOR");
    await addTo(c.admin.api, c.id, [c.subjectIds[2]!, c.subjectIds[0]!], me.user.id);
    await fillSubject(c.teacher.api, c.id, c.subjectIds[1]!, ["Hidden lesson"]);
    await fillSubject(me.api, c.id, c.subjectIds[0]!, ["A1", "A2"], {});

    const list = await me.api.get("/instructor/courses");
    expect(list.body).toEqual({
      items: [{ id: c.id, title: "Dakhil-2027", coverUrl: null, status: "DRAFT", subjects: ["Arabic", "ICT"], lessonCount: 2, updatedAt: expect.any(String) }],
      total: 1,
      page: 1,
      pageSize: 25,
    });
    expect((await me.api.get("/instructor/courses?status=PUBLISHED")).body.total).toBe(0);

    const one = await me.api.get(`/instructor/courses/${c.id}`);
    const people = [
      { id: c.teacher.user.id, name: "Test User" },
      { id: me.user.id, name: "Test User" },
    ];
    expect(one.body).toEqual({
      id: c.id,
      title: "Dakhil-2027",
      coverUrl: null,
      summary: "Short",
      description: "Line 1\nLine 2",
      status: "DRAFT",
      updatedAt: expect.any(String),
      subjects: [
        { id: c.subjectIds[0], name: "Arabic", instructors: people, sectionCount: 1, lessonCount: 2, lessonsWithoutVideo: 2 },
        { id: c.subjectIds[2], name: "ICT", instructors: people, sectionCount: 0, lessonCount: 0, lessonsWithoutVideo: 0 },
      ],
      otherSubjects: ["Bangla"],
    });
    expect(one.text).not.toContain("Hidden lesson");
    expect(one.text).not.toContain(c.teacher.email);
  });
});

describe("sections and lessons (REQ-INS-011, 012)", () => {
  it("edits, renames, reorders, moves and deletes; a published course stays published", async () => {
    const c = await filled();
    const api = c.teacher.api;
    const [l1, l2] = c.lessonIds as [string, string];
    expect(c.detail).toMatchObject({ id: c.subjectId, courseId: c.id, name: "Arabic", course: { title: "Dakhil-2027", status: "DRAFT" } });
    expect(c.detail.sections[0].lessons[0]).toEqual({ id: l1, title: "L1", videoId: VIDEO, notes: "", position: 0 });
    await publish(c.admin.api, c.id);

    const s2 = (await api.post(`${c.base}/sections`, { title: "Week 2" })).body.sections[1].id as string;
    expect((await api.patch(`${c.base}/sections/${s2}`, { title: "Week two" })).body.sections[1].title).toBe("Week two");
    let res = await api.put(`${c.base}/section-order`, { ids: [s2, c.sectionId], seenIds: [c.sectionId, s2] });
    expect(res.body.sections.map((s: { id: string }) => s.id)).toEqual([s2, c.sectionId]);
    res = await api.put(`${c.base}/sections/${c.sectionId}/lesson-order`, { ids: [l2, l1], seenIds: [l1, l2] });
    expect(res.body.sections[1].lessons.map((l: { id: string }) => l.id)).toEqual([l2, l1]);
    // Move L1 to Week two; change its video and notes.
    res = await api.patch(`${c.base}/lessons/${l1}`, { sectionId: s2, video: null, notes: "Read p. 4" });
    expect(res.body.sections[0].lessons).toEqual([{ id: l1, title: "L1", videoId: null, notes: "Read p. 4", position: 0 }]);
    // Delete a lesson, then a section with its lessons.
    expect((await api.delete(`${c.base}/lessons/${l2}`)).body.sections[1].lessons).toEqual([]);
    res = await api.delete(`${c.base}/sections/${s2}`);
    expect(res.body.sections.map((s: { id: string }) => s.id)).toEqual([c.sectionId]);
    expect(res.body.course.status).toBe("PUBLISHED");
    expect((await api.patch(`${c.base}/lessons/${l1}`, { title: "Back" })).status).toBe(404);
    // Soft delete only.
    expect(await t.db.lesson.count({ where: { id: { in: [l1, l2] }, deletedAt: { not: null } } })).toBe(2);
  });

  it("refuses bad input and other video sites", async () => {
    const c = await filled();
    const add = (body: object) => c.teacher.api.post(`${c.base}/sections/${c.sectionId}/lessons`, body);
    expect((await add({ title: "L", video: "https://vimeo.com/123" })).status).toBe(400);
    expect((await add({ title: "L", video: `https://evil.example/watch?v=${VIDEO}` })).status).toBe(400);
    expect((await add({ title: "L", courseId: ZERO })).status).toBe(400);
    expect((await add({ title: "Bad\u0000title" })).status).toBe(400);
    expect((await c.teacher.api.patch(`${c.base}/lessons/${c.lessonIds[0]}`, {})).status).toBe(400);
    expect((await c.teacher.api.get("/instructor/courses/not-a-uuid")).status).toBe(400);
  });

  it("not allowed: an order with missing, extra, repeated or foreign IDs", async () => {
    const c = await filled();
    const [l1, l2] = c.lessonIds as [string, string];
    for (const ids of [[l1], [l1, l2, ZERO], [l1, l1], [l1, ZERO]]) {
      const res = await c.teacher.api.put(`${c.base}/sections/${c.sectionId}/lesson-order`, { ids, seenIds: [l1, l2] });
      expect([res.status, res.body]).toEqual([400, { error: "invalid_order" }]);
    }
  });

  it("two instructors of one subject: the second order is refused when the first changed it meanwhile (REQ-INS-091)", async () => {
    const c = await filled();
    const second = await person(t, "INSTRUCTOR");
    await addTo(c.admin.api, c.id, [c.subjectId], second.user.id);
    const [l1, l2] = c.lessonIds as [string, string];
    const path = `${c.base}/sections/${c.sectionId}/lesson-order`;
    expect((await c.teacher.api.put(path, { ids: [l2, l1], seenIds: [l1, l2] })).status).toBe(200);
    let res = await second.api.put(path, { ids: [l2, l1], seenIds: [l1, l2] });
    expect([res.status, res.body]).toEqual([409, { error: "changed_meanwhile" }]);
    // The same when a lesson was added.
    await c.teacher.api.post(`${c.base}/sections/${c.sectionId}/lessons`, { title: "L3" });
    res = await second.api.put(path, { ids: [l1, l2], seenIds: [l2, l1] });
    expect(res.body).toEqual({ error: "changed_meanwhile" });
  });

  it("limits sections and lessons per subject, also with requests at once; another subject has its own room", async () => {
    const c = await filled(["Arabic", "Bangla"]);
    const api = c.teacher.api;
    const sections = await Promise.all([1, 2, 3, 4].map((n) => api.post(`${c.base}/sections`, { title: `P${n}` })));
    expect(sections.map((r) => r.status).sort()).toEqual([201, 201, 409, 409]);
    expect(sections.find((r) => r.status === 409)?.body).toEqual({ error: "limit_reached" });
    const lessons = await Promise.all([1, 2, 3].map((n) => api.post(`${c.base}/sections/${c.sectionId}/lessons`, { title: `P${n}` })));
    expect(lessons.map((r) => r.status).sort()).toEqual([201, 201, 409]);
    await fillSubject(api, c.id, c.subjectIds[1]!, ["B1"]);
  });
});

describe("audit (REQ-API-020, 022)", () => {
  it("every change writes an audit entry with IDs only, never text or video IDs; reading writes nothing", async () => {
    const c = await filled();
    await c.teacher.api.patch(`${c.base}/lessons/${c.lessonIds[0]}`, { title: "Secret title text" });
    const where = { actorId: c.teacher.user.id, action: { notIn: ["LOGIN_SUCCESS" as const, "TWO_FACTOR_ENABLED" as const] } };
    const entries = await t.db.auditLog.findMany({ where });
    expect(entries.map((e) => e.action).sort()).toEqual(["LESSON_CREATED", "LESSON_CREATED", "LESSON_UPDATED", "SECTION_CREATED"]);
    for (const e of entries) expect(e.meta).toMatchObject({ courseId: c.id, subjectId: c.subjectId });
    const dump = JSON.stringify(entries);
    for (const text of [VIDEO, "Secret title text", "Arabic", "S1"]) expect(dump).not.toContain(text);
    await c.teacher.api.get(c.base);
    await c.teacher.api.get("/instructor/courses");
    expect(await t.db.auditLog.count({ where })).toBe(entries.length);
  });
});
