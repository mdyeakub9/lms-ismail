import { expect } from "vitest";
import { as, loggedIn } from "./accounts.js";
import type { TestApp } from "./helpers.js";

// Courses for tests, made through the API like the portals do: an admin makes
// the course and its subjects, and adds instructors, who fill them.

export const VIDEO = "dQw4w9WgXcQ";
export const ZERO = "00000000-0000-4000-8000-000000000000";

export type Api = ReturnType<typeof as>;

export async function person(t: TestApp, role: Parameters<typeof loggedIn>[1]) {
  const login = await loggedIn(t, role);
  return { ...login, api: as(t, login.token) };
}
export type Person = Awaited<ReturnType<typeof person>>;

/** A course with the given subjects, and the same instructor in all of them. */
export async function makeCourse(t: TestApp, over: { title?: string; summary?: string; description?: string; subjects?: string[] } = {}) {
  const [admin, teacher] = await Promise.all([person(t, "ADMIN"), person(t, "INSTRUCTOR")]);
  const { subjects = ["Arabic"], title = "Dakhil-2027", ...texts } = over;
  const made = await admin.api.post("/admin/courses", { title, ...texts });
  expect(made.status).toBe(201);
  const id = made.body.id as string;
  for (const name of subjects) expect((await admin.api.post(`/admin/courses/${id}/subjects`, { name })).status).toBe(201);
  const subjectIds = ((await admin.api.get(`/admin/courses/${id}`)).body.subjects as { id: string }[]).map((s) => s.id);
  if (subjectIds.length > 0) await addTo(admin.api, id, subjectIds, teacher.user.id);
  // Whoever is added next comes later.
  t.clock.now = new Date(t.clock.now.getTime() + 1);
  return { id, admin, teacher, subjectIds, subjectId: subjectIds[0] as string };
}

export async function addTo(admin: Api, courseId: string, subjectIds: string[], instructorId: string) {
  const res = await admin.post(`/admin/courses/${courseId}/instructors`, { subjectIds, instructorId });
  expect(res.status).toBe(200);
}

/** One section with a lesson per title; returns the section and lesson IDs. */
export async function fillSubject(teacher: Api, courseId: string, subjectId: string, titles: string[], lesson: object = { video: VIDEO }) {
  const base = `/instructor/courses/${courseId}/subjects/${subjectId}`;
  const section = await teacher.post(`${base}/sections`, { title: "S1" });
  expect(section.status).toBe(201);
  const sectionId = section.body.sections.at(-1).id as string;
  for (const title of titles) {
    expect((await teacher.post(`${base}/sections/${sectionId}/lessons`, { title, ...lesson })).status).toBe(201);
  }
  const detail = (await teacher.get(base)).body;
  const lessonIds = (detail.sections.at(-1).lessons as { id: string }[]).map((l) => l.id);
  return { base, sectionId, lessonIds, detail };
}

export async function publish(admin: Api, courseId: string) {
  expect((await admin.post(`/admin/courses/${courseId}/publish`)).body.status).toBe("PUBLISHED");
}
