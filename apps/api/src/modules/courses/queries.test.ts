import pg from "pg";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addTo, fillSubject, makeCourse, person, publish } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ ADMIN_WRITES_PER_MINUTE: "100000", INSTRUCTOR_WRITES_PER_MINUTE: "100000" });

afterEach(() => vi.restoreAllMocks());

describe("reading a big course (REQ-API-092)", () => {
  it("takes the same number of database queries however many subjects and lessons there are", async () => {
    const student = await person(t, "STUDENT");
    const measure = async (subjects: string[], lessons: string[]) => {
      const c = await makeCourse(t, { subjects });
      const second = await person(t, "INSTRUCTOR");
      await addTo(c.admin.api, c.id, c.subjectIds, second.user.id);
      for (const id of c.subjectIds) await fillSubject(c.teacher.api, c.id, id, lessons);
      await publish(c.admin.api, c.id);
      await c.admin.api.post("/admin/enrollments", { studentId: student.user.id, courseId: c.id });
      const query = vi.spyOn(pg.Client.prototype, "query");
      const count = async (read: PromiseLike<{ status: number }>) => {
        query.mockClear();
        expect((await read).status).toBe(200);
        return query.mock.calls.length;
      };
      const counts = [
        await count(student.api.get(`/student/courses/${c.id}`)),
        await count(c.admin.api.get(`/admin/courses/${c.id}`)),
        await count(c.teacher.api.get(`/instructor/courses/${c.id}`)),
        await count(c.teacher.api.get(`/instructor/courses/${c.id}/subjects/${c.subjectId}`)),
      ];
      query.mockRestore();
      return counts;
    };
    const small = await measure(["Arabic"], ["L1"]);
    expect(small.every((n) => n > 0)).toBe(true);
    expect(await measure(["Arabic", "Bangla", "ICT", "Math"], ["L1", "L2", "L3"])).toEqual(small);
  });
});
