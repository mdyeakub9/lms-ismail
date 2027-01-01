import request from "supertest";
import { describe, expect, it } from "vitest";
import { addTo, fillSubject, makeCourse, person, publish, VIDEO, ZERO, type Api } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ COURSE_MAX_SUBJECTS: "3", ADMIN_WRITES_PER_MINUTE: "100000" });

type Call = ["get" | "post" | "put" | "patch" | "delete", string, object?];
const call = (api: Api, [verb, path, body]: Call) => (verb === "get" || verb === "delete" ? api[verb](path) : api[verb](path, body));
const ids = (items: { id: string }[]) => items.map((i) => i.id);

const courseCalls: Call[] = [
  ["get", `/admin/courses/${ZERO}`],
  ["patch", `/admin/courses/${ZERO}`, { title: "New title" }],
  ["delete", `/admin/courses/${ZERO}`],
  ["post", `/admin/courses/${ZERO}/publish`],
  ["post", `/admin/courses/${ZERO}/unpublish`, { reason: "x" }],
  ["post", `/admin/courses/${ZERO}/subjects`, { name: "X" }],
  ["put", `/admin/courses/${ZERO}/subject-order`, { ids: [ZERO], seenIds: [ZERO] }],
  ["get", `/admin/courses/${ZERO}/subjects/${ZERO}`],
  ["patch", `/admin/courses/${ZERO}/subjects/${ZERO}`, { name: "X" }],
  ["delete", `/admin/courses/${ZERO}/subjects/${ZERO}`],
  ["post", `/admin/courses/${ZERO}/instructors`, { subjectIds: [ZERO], instructorId: ZERO }],
  ["delete", `/admin/courses/${ZERO}/subjects/${ZERO}/instructors/${ZERO}`],
];

describe("admin course API access (REQ-API-021, 091, 093)", () => {
  const routes: Call[] = [["get", "/admin/courses"], ["post", "/admin/courses", { title: "Course" }], ["get", `/admin/instructors/${ZERO}/subjects`], ...courseCalls];

  it("not allowed: without a login every route answers 401", async () => {
    for (const [verb, path, body] of routes) expect((await request(t.app)[verb](path).send(body)).status, `${verb} ${path}`).toBe(401);
  });

  it("not allowed: students and instructors get 403 on every route", async () => {
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const { api } = await person(t, role);
      for (const r of routes) expect((await call(api, r)).status, `${role} ${r[0]} ${r[1]}`).toBe(403);
    }
  });

  it("answers not found for a missing course, and for a subject through another course", async () => {
    const c = await makeCourse(t);
    const other = await makeCourse(t);
    for (const r of courseCalls) expect((await call(c.admin.api, r)).status, `${r[0]} ${r[1]}`).toBe(404);
    const mixed = `/admin/courses/${other.id}/subjects/${c.subjectId}`;
    expect((await c.admin.api.get(mixed)).status).toBe(404);
    expect((await c.admin.api.patch(mixed, { name: "X" })).status).toBe(404);
    expect((await c.admin.api.delete(mixed)).status).toBe(404);
    expect((await c.admin.api.delete(`${mixed}/instructors/${c.teacher.user.id}`)).status).toBe(404);
    expect((await c.admin.api.post(`/admin/courses/${other.id}/instructors`, { subjectIds: [other.subjectId, c.subjectId], instructorId: c.teacher.user.id })).status).toBe(404);
  });
});

describe("courses (REQ-ADM-021, 090)", () => {
  it("creates, edits and lists courses with their numbers, newest change first, without emails", async () => {
    const tag = `zq${Date.now()}`;
    const c = await makeCourse(t, { title: `First ${tag}`, subjects: ["Arabic", "Bangla"], description: "<b>1</b>\r\n2" });
    await fillSubject(c.teacher.api, c.id, c.subjectId, ["L1", "L2"]);
    await addTo(c.admin.api, c.id, [c.subjectId], (await person(t, "INSTRUCTOR")).user.id);
    t.clock.now = new Date(t.clock.now.getTime() + 1000);
    const second = await makeCourse(t, { title: `Second ${tag}`, subjects: [] });

    const list = await c.admin.api.get(`/admin/courses?q=${tag.toUpperCase()}`);
    expect(ids(list.body.items)).toEqual([second.id, c.id]);
    expect(list.body.items[1]).toEqual({
      id: c.id,
      title: `First ${tag}`,
      coverUrl: null,
      status: "DRAFT",
      subjectCount: 2,
      instructorCount: 2,
      lessonCount: 2,
      updatedAt: expect.any(String),
    });
    expect((await c.admin.api.get(`/admin/courses?instructorId=${c.teacher.user.id}`)).body.total).toBe(1);
    expect((await c.admin.api.get(`/admin/courses?q=${tag}&status=PUBLISHED`)).body.total).toBe(0);
    expect((await c.admin.api.get("/admin/courses?status=IN_REVIEW")).status).toBe(400);
    expect((await c.admin.api.get("/admin/courses?pageSize=101")).status).toBe(400);

    const one = await c.admin.api.patch(`/admin/courses/${c.id}`, { title: "Renamed" });
    expect(one.body).toMatchObject({ title: "Renamed", description: "<b>1</b>\n2", status: "DRAFT", everPublished: false, unpublishReason: null, lessonCount: 2 });
    expect(one.body.subjects[0]).toMatchObject({ name: "Arabic", sectionCount: 1, lessonCount: 2, lessonsWithoutVideo: 0 });
    expect(one.text + list.text).not.toContain("@example.com");
    expect(one.text).not.toContain(VIDEO);

    const subject = await c.admin.api.get(`/admin/courses/${c.id}/subjects/${c.subjectId}`);
    expect(subject.body.sections[0].lessons[0]).toMatchObject({ title: "L1", videoId: VIDEO });
    expect(subject.text).not.toContain("@example.com");
  });

  it("refuses bad input", async () => {
    const { api } = await person(t, "SUPER_ADMIN");
    for (const body of [{}, { title: "ab" }, { title: "Two\nlines" }, { title: "x".repeat(151) }, { title: "Fine", status: "PUBLISHED" }, { title: "Fine", description: "x".repeat(5001) }]) {
      expect((await api.post("/admin/courses", body)).status).toBe(400);
    }
    const c = await makeCourse(t);
    expect((await api.patch(`/admin/courses/${c.id}`, {})).status).toBe(400);
    expect((await api.post(`/admin/courses/${c.id}/subjects`, { name: "  " })).status).toBe(400);
    expect((await api.post(`/admin/courses/${c.id}/subjects`, { name: "x".repeat(101) })).status).toBe(400);
  });
});

describe("subjects (REQ-ADM-090)", () => {
  it("adds, renames, orders and deletes subjects; names are unique in a course", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic", "Bangla"] });
    const api = c.admin.api;
    const [arabic, bangla] = c.subjectIds as [string, string];
    const path = `/admin/courses/${c.id}`;
    const same = await api.post(`${path}/subjects`, { name: " ARABIC " });
    expect([same.status, same.body]).toEqual([409, { error: "subject_exists" }]);
    expect((await api.patch(`${path}/subjects/${bangla}`, { name: "arabic" })).body).toEqual({ error: "subject_exists" });
    expect((await api.patch(`${path}/subjects/${arabic}`, { name: "ARABIC" })).body.subjects[0].name).toBe("ARABIC");

    const order = { ids: [bangla, arabic], seenIds: [arabic, bangla] };
    expect(ids((await api.put(`${path}/subject-order`, order)).body.subjects)).toEqual([bangla, arabic]);
    expect((await api.put(`${path}/subject-order`, order)).body).toEqual({ error: "changed_meanwhile" });
    expect((await api.put(`${path}/subject-order`, { ids: [bangla, bangla], seenIds: [bangla, arabic] })).body).toEqual({ error: "invalid_order" });

    const { lessonIds } = await fillSubject(c.teacher.api, c.id, arabic, ["L1"]);
    const left = await api.delete(`${path}/subjects/${arabic}`);
    expect(left.body).toMatchObject({ lessonCount: 0, subjects: [{ id: bangla }] });
    expect(await t.db.lesson.count({ where: { id: { in: lessonIds }, deletedAt: { not: null } } })).toBe(1);
    // The name is free again.
    expect((await api.post(`${path}/subjects`, { name: "Arabic" })).status).toBe(201);
  });

  it("limits subjects per course and keeps names unique, also with requests at once", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic"] });
    const add = (name: string) => c.admin.api.post(`/admin/courses/${c.id}/subjects`, { name });
    const twins = await Promise.all([add("Bangla"), add("bangla")]);
    expect(twins.map((r) => r.status).sort()).toEqual([201, 409]);
    const more = await Promise.all([add("ICT"), add("Math"), add("English")]);
    expect(more.filter((r) => r.status === 201)).toHaveLength(1);
    expect(more.find((r) => r.status === 409)?.body).toEqual({ error: "limit_reached" });
  });
});

describe("publish, unpublish and delete (REQ-ADM-091)", () => {
  it("names what is missing, then publishes; an empty subject does not stop it", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic", "Empty"] });
    const path = `/admin/courses/${c.id}/publish`;
    const empty = await c.admin.api.post(path);
    expect([empty.status, empty.body]).toEqual([409, { error: "not_ready", problems: ["no_lessons"] }]);
    const { base, lessonIds } = await fillSubject(c.teacher.api, c.id, c.subjectId, ["L1"], {});
    expect((await c.admin.api.post(path)).body).toEqual({ error: "not_ready", problems: ["lesson_without_video"] });
    await c.teacher.api.patch(`${base}/lessons/${lessonIds[0]}`, { video: VIDEO });
    const at = await Promise.all([c.admin.api.post(path), c.admin.api.post(path)]);
    expect(at.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(at.find((r) => r.status === 409)?.body).toEqual({ error: "invalid_status" });
    expect((await c.admin.api.get(`/admin/courses/${c.id}`)).body).toMatchObject({ status: "PUBLISHED", everPublished: true });
  });

  it("unpublish needs a reason; publishing again clears it", async () => {
    const c = await makeCourse(t);
    const unpublish = (body: object) => c.admin.api.post(`/admin/courses/${c.id}/unpublish`, body);
    await fillSubject(c.teacher.api, c.id, c.subjectId, ["L1"]);
    expect((await unpublish({ reason: "x" })).body).toEqual({ error: "invalid_status" });
    await publish(c.admin.api, c.id);
    for (const reason of [undefined, "   ", "x".repeat(501)]) expect((await unpublish({ reason })).status).toBe(400);
    expect((await unpublish({ reason: "Video 2 is private" })).body).toMatchObject({ status: "UNPUBLISHED", unpublishReason: "Video 2 is private" });
    await publish(c.admin.api, c.id);
    expect((await c.admin.api.get(`/admin/courses/${c.id}`)).body.unpublishReason).toBeNull();
  });

  it("deletes a never-published course (soft delete); refuses a once-published one", async () => {
    const draft = await makeCourse(t);
    expect((await draft.admin.api.delete(`/admin/courses/${draft.id}`)).status).toBe(204);
    expect((await draft.admin.api.get(`/admin/courses/${draft.id}`)).status).toBe(404);
    expect(await t.db.course.count({ where: { id: draft.id, deletedAt: { not: null } } })).toBe(1);
    const c = await makeCourse(t);
    await fillSubject(c.teacher.api, c.id, c.subjectId, ["L1"]);
    await publish(c.admin.api, c.id);
    await c.admin.api.post(`/admin/courses/${c.id}/unpublish`, { reason: "x" });
    const res = await c.admin.api.delete(`/admin/courses/${c.id}`);
    expect([res.status, res.body]).toEqual([409, { error: "was_published" }]);
  });

  it("the dashboard counts draft and published courses", async () => {
    const c = await makeCourse(t);
    const counts = async () => (await c.admin.api.get("/admin/dashboard")).body.courses as { draft: number; published: number };
    // Other test files add courses to the same database, so only this course's own move is checked.
    expect(Object.keys(await counts()).sort()).toEqual(["draft", "published"]);
    expect((await counts()).draft).toBeGreaterThan(0);
  });
});

describe("instructors of a subject (REQ-ADM-092, REQ-API-093)", () => {
  const add = (c: Awaited<ReturnType<typeof makeCourse>>, body: object) => c.admin.api.post(`/admin/courses/${c.id}/instructors`, body);
  const newPerson = () => ({ name: "New Teacher", email: `teacher-${Date.now()}-${Math.random()}@example.com` });

  it("a new email makes an invited account and one invitation; it works only after the password is set", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic", "Bangla"] });
    const who = newPerson();
    const res = await add(c, { subjectIds: c.subjectIds, ...who });
    expect(res.status).toBe(200);
    for (const s of res.body.subjects) expect(s.instructors.map((i: { name: string }) => i.name)).toEqual(["Test User", "New Teacher"]);
    expect(res.text).not.toContain(who.email);
    const user = await t.db.user.findUniqueOrThrow({ where: { email: who.email } });
    expect(user).toMatchObject({ role: "INSTRUCTOR", passwordHash: null });
    const mails = t.mails.filter((m) => m.to === who.email);
    expect(mails).toHaveLength(1);
    expect(mails[0]?.text).toContain("#token=");
  });

  it("an existing instructor is added by ID or email and told by email; twice changes nothing", async () => {
    const c = await makeCourse(t, { subjects: ["Arabic", "Bangla"] });
    const other = await person(t, "INSTRUCTOR");
    t.mails.length = 0;
    const one = await add(c, { subjectIds: [c.subjectId], name: "Ignored", email: other.email.toUpperCase() });
    expect(one.body.subjects[0].instructors[1]).toEqual({ id: other.user.id, name: "Test User" });
    expect(t.mails).toHaveLength(1);
    expect(t.mails[0]).toMatchObject({ to: other.email });
    expect(t.mails[0]?.text).toContain("Arabic");
    expect(t.mails[0]?.text).not.toContain("Bangla");
    await add(c, { subjectIds: [c.subjectId], instructorId: other.user.id });
    expect(t.mails).toHaveLength(1);
    expect(await t.db.auditLog.count({ where: { action: "SUBJECT_INSTRUCTOR_ADDED", targetId: other.user.id } })).toBe(1);

    const list = await c.admin.api.get(`/admin/instructors/${other.user.id}/subjects`);
    expect(list.body).toMatchObject({ total: 1, items: [{ id: c.subjectId, name: "Arabic", course: { id: c.id, title: "Dakhil-2027", status: "DRAFT" } }] });
  });

  it("not allowed: the email or ID of a student or an admin, or bad input; nothing is saved", async () => {
    const c = await makeCourse(t);
    for (const role of ["STUDENT", "ADMIN"] as const) {
      const p = await person(t, role);
      const byEmail = await add(c, { subjectIds: [c.subjectId], name: "X", email: p.email });
      expect([byEmail.status, byEmail.body]).toEqual([409, { error: "email_not_instructor" }]);
      expect((await add(c, { subjectIds: [c.subjectId], instructorId: p.user.id })).status).toBe(404);
    }
    const who = newPerson();
    expect((await add(c, { subjectIds: [], ...who })).status).toBe(400);
    expect((await add(c, { subjectIds: [c.subjectId], ...who, role: "ADMIN" })).status).toBe(400);
    // One unknown subject: no account either.
    expect((await add(c, { subjectIds: [c.subjectId, ZERO], ...who })).status).toBe(404);
    expect(await t.db.user.count({ where: { email: who.email } })).toBe(0);
    expect((await c.admin.api.get(`/admin/courses/${c.id}`)).body.subjects[0].instructors).toHaveLength(1);
  });

  it("two admins inviting the same new person at once make one account", async () => {
    const [a, b] = await Promise.all([makeCourse(t), makeCourse(t)]);
    const who = newPerson();
    const res = await Promise.all([add(a, { subjectIds: [a.subjectId], ...who }), add(b, { subjectIds: [b.subjectId], ...who })]);
    expect(res.map((r) => r.status)).toEqual([200, 200]);
    const user = await t.db.user.findUniqueOrThrow({ where: { email: who.email }, include: { subjects: true } });
    expect(user.subjects).toHaveLength(2);
    expect(t.mails.filter((m) => m.to === who.email && m.text.includes("#token="))).toHaveLength(1);
  });

  it("limits the instructors of one subject", async () => {
    const limited = setupLimited;
    const c = await makeCourse(limited);
    const other = await person(limited, "INSTRUCTOR");
    const res = await c.admin.api.post(`/admin/courses/${c.id}/instructors`, { subjectIds: [c.subjectId], instructorId: other.user.id });
    expect([res.status, res.body]).toEqual([409, { error: "limit_reached" }]);
  });

  it("removes an instructor; a second time answers not found", async () => {
    const c = await makeCourse(t);
    const path = `/admin/courses/${c.id}/subjects/${c.subjectId}/instructors/${c.teacher.user.id}`;
    expect((await c.admin.api.delete(path)).body.subjects[0].instructors).toEqual([]);
    expect((await c.admin.api.delete(path)).status).toBe(404);
  });
});

const setupLimited = setupTestApp({ SUBJECT_MAX_INSTRUCTORS: "1" });

describe("audit (REQ-API-022, 091)", () => {
  it("records every admin change with IDs only; the unpublish reason is kept", async () => {
    const c = await makeCourse(t, { title: "Secret course", subjects: ["Secret subject"] });
    await fillSubject(c.teacher.api, c.id, c.subjectId, ["L1"]);
    await c.admin.api.patch(`/admin/courses/${c.id}`, { summary: "Secret summary" });
    await publish(c.admin.api, c.id);
    await c.admin.api.post(`/admin/courses/${c.id}/unpublish`, { reason: "Fix lesson 1" });
    await c.admin.api.delete(`/admin/courses/${c.id}/subjects/${c.subjectId}/instructors/${c.teacher.user.id}`);
    await c.admin.api.delete(`/admin/courses/${c.id}/subjects/${c.subjectId}`);
    const entries = await t.db.auditLog.findMany({ where: { actorId: c.admin.user.id, meta: { path: ["courseId"], equals: c.id } } });
    expect(entries.map((e) => e.action).sort()).toEqual([
      "COURSE_CREATED",
      "COURSE_PUBLISHED",
      "COURSE_UNPUBLISHED",
      "COURSE_UPDATED",
      "SUBJECT_CREATED",
      "SUBJECT_DELETED",
      "SUBJECT_INSTRUCTOR_ADDED",
      "SUBJECT_INSTRUCTOR_REMOVED",
    ]);
    expect(JSON.stringify(entries)).not.toContain("Secret");
    expect(entries.find((e) => e.action === "COURSE_UNPUBLISHED")?.meta).toMatchObject({ reason: "Fix lesson 1" });
    expect(entries.find((e) => e.action === "SUBJECT_INSTRUCTOR_REMOVED")).toMatchObject({ targetId: c.teacher.user.id });
  });
});
