import request from "supertest";
import { describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp();

const ZERO = "00000000-0000-4000-8000-000000000000";
const VIDEO = "dQw4w9WgXcQ";

type Api = ReturnType<typeof as>;

/** An instructor with one ready course; `submit` sends it for review. */
async function instructorCourse(title = "Physics 101", submit = true) {
  const login = await loggedIn(t, "INSTRUCTOR");
  const api = as(t, login.token);
  const id = (await api.post("/instructor/courses", { title })).body.id as string;
  const sectionId = (await api.post(`/instructor/courses/${id}/sections`, { title: "S1" })).body.sections[0].id;
  await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "L1", video: VIDEO });
  if (submit) expect((await api.post(`/instructor/courses/${id}/submit`)).status).toBe(200);
  return { ...login, api, id, sectionId };
}

async function admin(role: "ADMIN" | "SUPER_ADMIN" = "ADMIN"): Promise<Api> {
  return as(t, (await loggedIn(t, role)).token);
}

describe("admin course API access (REQ-API-021)", () => {
  const routes: [string, string][] = [
    ["get", "/admin/courses"],
    ["get", `/admin/courses/${ZERO}`],
    ["post", `/admin/courses/${ZERO}/approve`],
    ["post", `/admin/courses/${ZERO}/send-back`],
    ["post", `/admin/courses/${ZERO}/unpublish`],
  ];

  it("not allowed: without a login every route answers 401", async () => {
    for (const [method, path] of routes) {
      const res = method === "get" ? await request(t.app).get(path) : await request(t.app).post(path).send({});
      expect(res.status, path).toBe(401);
    }
  });

  it("not allowed: students and instructors get 403", async () => {
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const api = as(t, (await loggedIn(t, role)).token);
      for (const [method, path] of routes) {
        const res = method === "get" ? await api.get(path) : await api.post(path, { reason: "x" });
        expect(res.status, `${role} ${path}`).toBe(403);
      }
    }
  });

  it("not allowed: an instructor cannot approve their own course", async () => {
    const course = await instructorCourse();
    expect((await course.api.post(`/admin/courses/${course.id}/approve`)).status).toBe(403);
  });
});

describe("course list and view (REQ-ADM-021)", () => {
  it("lists all courses with waiting ones first, search and filters, without instructor emails", async () => {
    const api = await admin();
    const tag = `zq${Date.now()}`;
    const draft = await instructorCourse(`Draft ${tag}`, false);
    t.clock.now = new Date(t.clock.now.getTime() + 1000);
    const waiting = await instructorCourse(`Waiting ${tag}`);

    const list = await api.get(`/admin/courses?q=${tag.toUpperCase()}`);
    expect(list.status).toBe(200);
    expect(list.body.items.map((c: { id: string }) => c.id)).toEqual([waiting.id, draft.id]);
    expect(list.body.items[0]).toEqual({
      id: waiting.id,
      title: `Waiting ${tag}`,
      coverUrl: null,
      status: "IN_REVIEW",
      lessonCount: 1,
      updatedAt: expect.any(String),
      instructor: { id: waiting.user.id, name: "Test User" },
    });
    expect(JSON.stringify(list.body)).not.toContain(waiting.email);

    expect((await api.get(`/admin/courses?q=${tag}&status=DRAFT`)).body.items.map((c: { id: string }) => c.id)).toEqual([draft.id]);
    expect((await api.get(`/admin/courses?instructorId=${draft.user.id}`)).body.total).toBe(1);
    expect((await api.get("/admin/courses?pageSize=101")).status).toBe(400);
    expect((await api.get("/admin/courses?sort=x")).status).toBe(400);
  });

  it("shows one course with sections, lessons and video IDs", async () => {
    const api = await admin("SUPER_ADMIN");
    const course = await instructorCourse();
    const res = await api.get(`/admin/courses/${course.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: course.id, status: "IN_REVIEW", instructor: { id: course.user.id, name: "Test User" } });
    expect(res.body.sections[0].lessons[0].videoId).toBe(VIDEO);
    expect(JSON.stringify(res.body)).not.toContain(course.email);
    expect((await api.get(`/admin/courses/${ZERO}`)).status).toBe(404);
  });

  it("does not show deleted courses", async () => {
    const api = await admin();
    const course = await instructorCourse("To delete", false);
    await course.api.delete(`/instructor/courses/${course.id}`);
    expect((await api.get(`/admin/courses/${course.id}`)).status).toBe(404);
  });
});

describe("approve, send back and unpublish (REQ-ADM-022)", () => {
  it("approve publishes; edits stay live; unpublish needs a reason the instructor sees", async () => {
    const api = await admin();
    const course = await instructorCourse();
    let res = await api.post(`/admin/courses/${course.id}/approve`);
    expect(res.body).toMatchObject({ status: "PUBLISHED", everPublished: true, reviewReason: null });

    // The instructor can keep adding lessons; the course stays published.
    const lesson = await course.api.post(`/instructor/courses/${course.id}/sections/${course.sectionId}/lessons`, { title: "L2", video: VIDEO });
    expect(lesson.body).toMatchObject({ status: "PUBLISHED", lessonCount: 2 });
    // Once published, it can no longer be deleted by the instructor.
    expect((await course.api.delete(`/instructor/courses/${course.id}`)).status).toBe(409);

    expect((await api.post(`/admin/courses/${course.id}/unpublish`, {})).status).toBe(400);
    expect((await api.post(`/admin/courses/${course.id}/unpublish`, { reason: "   " })).status).toBe(400);
    expect((await api.post(`/admin/courses/${course.id}/unpublish`, { reason: "x".repeat(501) })).status).toBe(400);
    res = await api.post(`/admin/courses/${course.id}/unpublish`, { reason: "Video 2 is private" });
    expect(res.body).toMatchObject({ status: "UNPUBLISHED", reviewReason: "Video 2 is private" });
    expect((await course.api.get(`/instructor/courses/${course.id}`)).body.reviewReason).toBe("Video 2 is private");

    // Submitting again clears the reason.
    expect((await course.api.post(`/instructor/courses/${course.id}/submit`)).body).toMatchObject({ status: "IN_REVIEW", reviewReason: null });
  });

  it("send back returns the course to the instructor with the reason", async () => {
    const api = await admin("SUPER_ADMIN");
    const course = await instructorCourse();
    const res = await api.post(`/admin/courses/${course.id}/send-back`, { reason: "Add a summary" });
    expect(res.body).toMatchObject({ status: "CHANGES_REQUESTED", reviewReason: "Add a summary", everPublished: false });
    expect((await course.api.patch(`/instructor/courses/${course.id}`, { summary: "Now with summary" })).status).toBe(200);
  });

  it("refuses a step from the wrong status, and two approvals at once", async () => {
    const api = await admin();
    const draft = await instructorCourse("Draft", false);
    expect((await api.post(`/admin/courses/${draft.id}/approve`)).body).toEqual({ error: "invalid_status" });
    expect((await api.post(`/admin/courses/${draft.id}/unpublish`, { reason: "x" })).status).toBe(409);
    expect((await api.post(`/admin/courses/${ZERO}/approve`)).status).toBe(404);

    const course = await instructorCourse();
    const results = await Promise.all([1, 2, 3].map(() => api.post(`/admin/courses/${course.id}/approve`)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect((await api.post(`/admin/courses/${course.id}/send-back`, { reason: "late" })).status).toBe(409);
  });

  it("each action is audited with the admin, the instructor, the course and the reason", async () => {
    const adminLogin = await loggedIn(t, "ADMIN");
    const api = as(t, adminLogin.token);
    const course = await instructorCourse();
    await api.post(`/admin/courses/${course.id}/send-back`, { reason: "Fix lesson 1" });
    const entry = await t.db.auditLog.findFirst({ where: { action: "COURSE_SENT_BACK", actorId: adminLogin.user.id } });
    expect(entry).toMatchObject({ targetId: course.user.id, meta: { courseId: course.id, reason: "Fix lesson 1" } });
    expect(entry?.ip).toBeTruthy();
  });

  it("the dashboard counts courses waiting for review and published", async () => {
    const api = await admin();
    const before = (await api.get("/admin/dashboard")).body.courses as { inReview: number; published: number };
    const a = await instructorCourse();
    await instructorCourse();
    await api.post(`/admin/courses/${a.id}/approve`);
    const after = (await api.get("/admin/dashboard")).body.courses;
    expect(after).toEqual({ inReview: before.inReview + 1, published: before.published + 1 });
  });
});
