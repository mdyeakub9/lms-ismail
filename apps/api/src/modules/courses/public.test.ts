import request from "supertest";
import { describe, expect, it } from "vitest";
import { addTo, fillSubject, makeCourse, person, publish, VIDEO } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp();

async function course(title: string, live: boolean) {
  const c = await makeCourse(t, { title, summary: "Short", description: "Long", subjects: ["Arabic", "ICT"] });
  await fillSubject(c.teacher.api, c.id, c.subjectId, ["Lesson one"], { video: VIDEO, notes: "Private notes" });
  if (live) await publish(c.admin.api, c.id);
  return { ...c, email: c.teacher.email };
}

describe("public courses (REQ-API-032, 092)", () => {
  it("lists and shows published courses with titles only: no video, notes or email", async () => {
    const tag = `pub${Date.now()}`;
    const live = await course(`Physics ${tag}`, true);
    // A second instructor in one subject: each person is named once in the course.
    await addTo(live.admin.api, live.id, [live.subjectId], (await person(t, "INSTRUCTOR")).user.id);
    await course(`Waiting ${tag}`, false);

    const list = await request(t.app).get(`/public/courses?q=${tag.toUpperCase()}`);
    expect(list.status).toBe(200);
    const item = { id: live.id, title: `Physics ${tag}`, summary: "Short", coverUrl: null, instructorNames: ["Test User", "Test User"], lessonCount: 1 };
    expect(list.body).toEqual({ items: [item], total: 1, page: 1, pageSize: 12 });

    const one = await request(t.app).get(`/public/courses/${live.id}`);
    expect(one.body).toEqual({
      ...item,
      description: "Long",
      priceMinor: null,
      currency: "BDT",
      subjects: [
        { name: "Arabic", instructorNames: ["Test User", "Test User"], sections: [{ title: "S1", lessons: [{ title: "Lesson one" }] }] },
        { name: "ICT", instructorNames: ["Test User"], sections: [] },
      ],
    });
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
    await live.admin.api.post(`/admin/courses/${live.id}/unpublish`, { reason: "Fix" });
    expect((await request(t.app).get(`/public/courses/${live.id}`)).status).toBe(404);
    expect((await request(t.app).get("/public/courses/00000000-0000-4000-8000-000000000000")).status).toBe(404);
    expect((await request(t.app).get("/public/courses/1")).status).toBe(400);
    expect((await request(t.app).get("/public/courses?status=DRAFT")).status).toBe(400);
  });
});
