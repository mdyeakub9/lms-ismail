import request from "supertest";
import { describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp();
const VIDEO = "dQw4w9WgXcQ";

async function course(title: string, publish: boolean) {
  const teacher = await loggedIn(t, "INSTRUCTOR");
  const api = as(t, teacher.token);
  const id = (await api.post("/instructor/courses", { title, summary: "Short", description: "Long" })).body.id as string;
  const sectionId = (await api.post(`/instructor/courses/${id}/sections`, { title: "Basics" })).body.sections[0].id;
  await api.post(`/instructor/courses/${id}/sections/${sectionId}/lessons`, { title: "Lesson one", video: VIDEO, notes: "Private notes" });
  await api.post(`/instructor/courses/${id}/submit`);
  const admin = as(t, (await loggedIn(t, "ADMIN")).token);
  if (publish) expect((await admin.post(`/admin/courses/${id}/approve`)).status).toBe(200);
  return { id, email: teacher.email, admin };
}

describe("public courses (REQ-API-032)", () => {
  it("lists and shows published courses with titles only: no video, notes or email", async () => {
    const tag = `pub${Date.now()}`;
    const live = await course(`Physics ${tag}`, true);
    await course(`Waiting ${tag}`, false);

    const list = await request(t.app).get(`/public/courses?q=${tag.toUpperCase()}`);
    expect(list.status).toBe(200);
    const item = { id: live.id, title: `Physics ${tag}`, summary: "Short", coverUrl: null, instructorName: "Test User", lessonCount: 1 };
    expect(list.body).toEqual({ items: [item], total: 1, page: 1, pageSize: 12 });

    const one = await request(t.app).get(`/public/courses/${live.id}`);
    expect(one.body).toEqual({ ...item, description: "Long", priceMinor: null, currency: "BDT", sections: [{ title: "Basics", lessons: [{ title: "Lesson one" }] }] });
    for (const secret of [VIDEO, "Private notes", live.email, "video"]) {
      expect(JSON.stringify([list.body, one.body])).not.toContain(secret);
    }
  });

  it("sends the price: not set, an amount, or 0 for free", async () => {
    const { id } = await course("Priced", true);
    for (const priceMinor of [150_000, 0, null]) {
      await t.db.course.update({ where: { id }, data: { priceMinor } });
      expect((await request(t.app).get(`/public/courses/${id}`)).body).toMatchObject({ priceMinor, currency: "BDT" });
    }
  });

  it("not allowed: a course that is waiting, unpublished or missing answers not found", async () => {
    const waiting = await course("Not yet", false);
    expect((await request(t.app).get(`/public/courses/${waiting.id}`)).status).toBe(404);

    const live = await course("Was live", true);
    await live.admin.post(`/admin/courses/${live.id}/unpublish`, { reason: "Fix" });
    expect((await request(t.app).get(`/public/courses/${live.id}`)).status).toBe(404);
    expect((await request(t.app).get("/public/courses/00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect((await request(t.app).get("/public/courses/1")).status).toBe(400);
    expect((await request(t.app).get("/public/courses?status=DRAFT")).status).toBe(400);
  });
});
