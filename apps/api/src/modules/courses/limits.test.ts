import { describe, expect, it } from "vitest";
import { makeCourse, person, ZERO } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ INSTRUCTOR_WRITES_PER_MINUTE: "2" });
const strict = setupTestApp({ ADMIN_WRITES_PER_MINUTE: "1" });

describe("write limits (REQ-API-020, 021, 091)", () => {
  it("not allowed: more than the set number of course changes per minute per instructor", async () => {
    const c = await makeCourse(t);
    const path = `/instructor/courses/${c.id}/subjects/${c.subjectId}`;
    const add = () => c.teacher.api.post(`${path}/sections`, { title: "S" });
    expect([(await add()).status, (await add()).status]).toEqual([201, 201]);
    const res = await add();
    expect(res.status).toBe(429);
    expect(res.headers["retry-after"]).toBeDefined();
    // Reading is not limited by the write counter, and another instructor has their own count.
    expect((await c.teacher.api.get(path)).status).toBe(200);
    const other = await person(t, "INSTRUCTOR");
    expect((await other.api.post(`${path}/sections`, { title: "S" })).status).toBe(404);
  });

  it("not allowed: admin course changes and invitations share the admin write limit", async () => {
    const { api } = await person(strict, "ADMIN");
    expect((await api.post(`/admin/courses/${ZERO}/publish`)).status).toBe(404);
    expect((await api.post(`/admin/courses/${ZERO}/subjects`, { name: "X" })).status).toBe(429);
    expect((await api.post(`/admin/courses/${ZERO}/instructors`, { subjectIds: [ZERO], instructorId: ZERO })).status).toBe(429);
  });
});
