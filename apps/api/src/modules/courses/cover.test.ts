import { randomUUID } from "node:crypto";
import request from "supertest";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { makeCourse } from "../../test/courses.js";
import { setupTestApp } from "../../test/helpers.js";

const stored = new Map<string, Buffer>();
const scan = { clean: true, down: false, count: 0 };
let storageDown = false;

const t = setupTestApp(
  { COVER_UPLOADS_PER_HOUR: "6" },
  {
    files: {
      put: async (key, bytes) => {
        if (storageDown) throw new Error("file storage answered 500");
        stored.set(key, bytes);
      },
      delete: async (key) => void stored.delete(key),
      linkTo: (key) => `https://files.example.com/${key}`,
      open: async () => null,
    },
    scanner: {
      isClean: async () => {
        scan.count++;
        if (scan.down) throw new Error("no scanner");
        return scan.clean;
      },
    },
  },
);
const off = setupTestApp();

beforeEach(() => {
  stored.clear();
  Object.assign(scan, { clean: true, down: false, count: 0 });
  storageDown = false;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

const picture = (width = 1600, height = 1200) => sharp({ create: { width, height, channels: 3, background: "#0e5a4a" } });
const jpeg = () => picture().withExif({ IFD0: { Artist: "SecretName" } }).jpeg().toBuffer();

const upload = (app: typeof t, token: string, id: string, body: Buffer, type = "image/jpeg") =>
  request(app.app).put(`/admin/courses/${id}/cover`).set("Authorization", `Bearer ${token}`).set("Content-Type", type).send(body);

async function newCourse(app = t, title = "Physics") {
  const { id, admin, teacher } = await makeCourse(app, { title });
  return { token: admin.token, admin: admin.api, teacher: teacher.api, id };
}

describe("course cover (REQ-API-070 to 072)", () => {
  it("stores a new 960 x 540 WebP under a random name, without the extra data of the file", async () => {
    const { token, id } = await newCourse();
    const file = await jpeg();
    expect(file.toString("latin1")).toContain("SecretName");
    const res = await upload(t, token, id, file);
    expect(res.status).toBe(200);
    const [key, bytes] = [...stored][0]!;
    expect(key).toMatch(/^covers\/[0-9a-f-]{36}\.webp$/);
    expect(key).not.toContain(id);
    expect(res.body.coverUrl).toBe(`https://files.example.com/${key}`);
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 960, height: 540 });
    expect((await sharp(bytes).metadata()).exif).toBeUndefined();
    expect(bytes.toString("latin1")).not.toContain("SecretName");

    const log = await t.db.auditLog.findFirstOrThrow({ where: { action: "COURSE_COVER_CHANGED", meta: { path: ["courseId"], equals: id } } });
    expect(log.meta).toEqual({ courseId: id });
  });

  it("shows the cover to the instructor, admin, student and visitor", async () => {
    const title = `Cover ${randomUUID()}`;
    const { token, admin, teacher, id } = await newCourse(t, title);
    const url = (await upload(t, token, id, await jpeg())).body.coverUrl as string;
    await t.db.course.update({ where: { id }, data: { status: "PUBLISHED", firstPublishedAt: new Date() } });
    const account = await loggedIn(t, "STUDENT");
    const student = as(t, account.token);
    await t.db.enrollment.create({ data: { courseId: id, studentId: account.user.id, source: "ADMIN" } });
    const inList = (body: { items: { id: string; coverUrl: string | null }[] }) => body.items.find((c) => c.id === id)?.coverUrl;
    expect(inList((await teacher.get("/instructor/courses")).body)).toBe(url);
    expect((await teacher.get(`/instructor/courses/${id}`)).body.coverUrl).toBe(url);
    expect(inList((await admin.get(`/admin/courses?q=${title}`)).body)).toBe(url);
    expect((await admin.get(`/admin/courses/${id}`)).body.coverUrl).toBe(url);
    expect(inList((await student.get(`/student/courses?q=${title}`)).body)).toBe(url);
    expect(inList((await student.get("/student/my-courses")).body)).toBe(url);
    expect((await student.get(`/student/courses/${id}`)).body.coverUrl).toBe(url);
    expect(inList((await request(t.app).get(`/public/courses?q=${title}`)).body)).toBe(url);
    expect((await request(t.app).get(`/public/courses/${id}`)).body.coverUrl).toBe(url);
  });

  it("deletes the old file when the cover is replaced or removed", async () => {
    const { token, admin, id } = await newCourse();
    await upload(t, token, id, await jpeg());
    const first = [...stored.keys()];
    expect((await upload(t, token, id, await picture().png().toBuffer(), "image/png")).status).toBe(200);
    expect(stored.size).toBe(1);
    expect([...stored.keys()]).not.toEqual(first);
    const removed = await admin.delete(`/admin/courses/${id}/cover`);
    expect(removed.status).toBe(200);
    expect(removed.body.coverUrl).toBeNull();
    expect(stored.size).toBe(0);
  });

  it("refuses what is not a JPEG, PNG or WebP picture, whatever its stated type", async () => {
    const { token, admin, id } = await newCourse();
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"/>');
    const half = (await jpeg()).subarray(0, 400);
    for (const file of [svg, half, await picture().gif().toBuffer()]) {
      const res = await upload(t, token, id, file);
      expect([res.status, res.body.error]).toEqual([400, "invalid_picture"]);
    }
    expect((await upload(t, token, id, svg, "image/svg+xml")).body.error).toBe("invalid_input");
    expect((await admin.put(`/admin/courses/${id}/cover`, { a: 1 })).status).toBe(400);
    expect((await upload(t, token, id, await picture(600, 400).jpeg().toBuffer())).body.error).toBe("picture_too_small");
    expect(stored.size).toBe(0);
  });

  it("refuses a file that is too big, and too many uploads", async () => {
    const { token, id } = await newCourse();
    expect((await upload(t, token, id, Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
    for (let i = 0; i < 5; i++) await upload(t, token, id, Buffer.from("x"));
    expect((await upload(t, token, id, await jpeg())).status).toBe(429);
    expect(stored.size).toBe(0);
  });

  it("stores nothing when malware is found, or the scanner or storage does not answer", async () => {
    const { token, admin, id } = await newCourse();
    const file = await jpeg();
    scan.clean = false;
    expect((await upload(t, token, id, file)).body.error).toBe("malware_found");
    scan.down = true;
    expect((await upload(t, token, id, file)).status).toBe(503);
    scan.clean = true;
    scan.down = false;
    storageDown = true;
    const res = await upload(t, token, id, file);
    expect([res.status, res.body]).toEqual([503, { error: "uploads_unavailable" }]);
    expect(stored.size).toBe(0);
    expect((await admin.get(`/admin/courses/${id}`)).body.coverUrl).toBeNull();
  });

  it("refuses uploads when storage and scanner are not set up", async () => {
    const { token, id } = await newCourse(off);
    expect((await upload(off, token, id, await jpeg())).status).toBe(503);
  });

  it("not allowed: no login, an instructor (also of the course), a student, a missing or deleted course", async () => {
    const { token, teacher, admin, id } = await newCourse();
    const file = await jpeg();
    const path = `/admin/courses/${id}/cover`;
    expect((await request(t.app).put(path).set("Content-Type", "image/jpeg").send(file)).status).toBe(401);
    expect((await request(t.app).delete(path)).status).toBe(401);
    expect((await teacher.delete(path)).status).toBe(403);
    for (const role of ["INSTRUCTOR", "STUDENT"] as const) {
      const other = await loggedIn(t, role);
      expect((await upload(t, other.token, id, file)).status).toBe(403);
      expect((await as(t, other.token).delete(path)).status).toBe(403);
    }
    expect((await upload(t, token, randomUUID(), file)).status).toBe(404);
    await t.db.course.update({ where: { id }, data: { deletedAt: new Date() } });
    expect((await upload(t, token, id, file)).status).toBe(404);
    expect((await admin.delete(path)).status).toBe(404);
    // Refused before the file was even looked at.
    expect(scan.count).toBe(0);
    expect(stored.size).toBe(0);
  });
});
