import { randomUUID } from "node:crypto";
import { DEFAULT_WEBSITE_CONTENT as TEXT, type WebsiteContent } from "@lms/shared";
import request from "supertest";
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const stored = new Map<string, Buffer>();
const scan = { clean: true, count: 0 };
const t = setupTestApp(
  { COVER_UPLOADS_PER_HOUR: "5" },
  {
    files: {
      put: async (key, bytes) => void stored.set(key, bytes),
      delete: async (key) => void stored.delete(key),
      linkTo: (key) => `https://files.example.com/${key}`,
      open: async () => null,
    },
    scanner: {
      isClean: async () => {
        scan.count++;
        return scan.clean;
      },
    },
  },
);
const off = setupTestApp();
const PATH = "/admin/website/team-photos";

beforeEach(async () => {
  stored.clear();
  Object.assign(scan, { clean: true, count: 0 });
  await t.db.websiteContent.deleteMany();
  await t.db.teamPhoto.deleteMany();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

const jpeg = (width = 600, height = 900) =>
  sharp({ create: { width, height, channels: 3, background: "#0e5a4a" } }).withExif({ IFD0: { Artist: "SecretName" } }).jpeg().toBuffer();
const upload = (app: typeof t, token: string, body: Buffer, type = "image/jpeg") =>
  request(app.app).post(PATH).set("Authorization", `Bearer ${token}`).set("Content-Type", type).send(body);
const withPhotos = (...photos: string[]): WebsiteContent => ({
  ...TEXT,
  team: { text: "", members: photos.map((photo) => ({ name: "Karim", role: "", text: "", photo })) },
});
const visitor = async () => (await request(t.app).get("/public/website")).body;

async function admin() {
  const { token } = await loggedIn(t, "ADMIN");
  return { token, api: as(t, token) };
}

describe("photos of the team (REQ-API-037)", () => {
  it("stores a new square WebP under a random name, and shows it to visitors only once it is published", async () => {
    const { token, api } = await admin();
    const res = await upload(t, token, await jpeg());
    expect(res.status).toBe(201);
    const { id, url } = res.body as { id: string; url: string };
    const [key, bytes] = [...stored][0]!;
    expect([key, url]).toEqual([`team/${id}.webp`, `https://files.example.com/team/${id}.webp`]);
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 480, height: 480 });
    expect(bytes.toString("latin1")).not.toContain("SecretName");
    expect(await t.db.auditLog.count({ where: { action: "TEAM_PHOTO_UPLOADED", meta: { path: ["photoId"], equals: id } } })).toBe(1);

    const saved = await api.put("/admin/website/draft", { version: 0, content: withPhotos(id) });
    expect(saved.body.teamPhotos).toEqual([{ id, url }]);
    expect(await visitor()).toEqual({ content: null, teamPhotos: [] });
    await api.post("/admin/website/publish", { version: 1 });
    expect((await visitor()).teamPhotos).toEqual([{ id, url }]);
  });

  it("deletes a photo only when neither the draft nor the published team uses it", async () => {
    const { token, api } = await admin();
    const id = (await upload(t, token, await jpeg())).body.id as string;
    await api.put("/admin/website/draft", { version: 0, content: withPhotos(id) });
    await api.post("/admin/website/publish", { version: 1 });
    await api.put("/admin/website/draft", { version: 2, content: withPhotos("") });
    expect(stored.size).toBe(1);
    await api.post("/admin/website/publish", { version: 3 });
    expect(stored.size).toBe(0);
    expect(await t.db.teamPhoto.count()).toBe(0);
  });

  it("deletes a photo nobody saved after a day, not before", async () => {
    const { token, api } = await admin();
    const old = (await upload(t, token, await jpeg())).body.id as string;
    await t.db.teamPhoto.update({ where: { id: old }, data: { createdAt: new Date(Date.now() - 25 * 3_600_000) } });
    const fresh = (await upload(t, token, await jpeg())).body.id as string;
    expect([...stored.keys()]).toEqual([`team/${fresh}.webp`]);
    await api.put("/admin/website/draft", { version: 0, content: TEXT });
    expect(stored.size).toBe(1);
  });

  it("refuses wrong files, malware, too many uploads and unknown photos", async () => {
    const { token, api } = await admin();
    expect((await upload(t, token, Buffer.from("<svg/>"))).body.error).toBe("invalid_picture");
    expect((await upload(t, token, await jpeg(199, 400))).body.error).toBe("picture_too_small");
    scan.clean = false;
    expect((await upload(t, token, await jpeg())).body.error).toBe("malware_found");
    expect((await upload(t, token, Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
    expect((await upload(t, token, Buffer.from("x"), "image/svg+xml")).status).toBe(400);
    expect((await upload(t, token, await jpeg())).status).toBe(429);
    expect(stored.size).toBe(0);
    const unknown = await api.put("/admin/website/draft", { version: 0, content: withPhotos(randomUUID()) });
    expect([unknown.status, unknown.body.error]).toEqual([409, "photo_missing"]);
  });

  it("not allowed: no login, a student or an instructor; and off without storage and scanner", async () => {
    const file = await jpeg();
    expect((await request(t.app).post(PATH).set("Content-Type", "image/jpeg").send(file)).status).toBe(401);
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      expect((await upload(t, (await loggedIn(t, role)).token, file)).status).toBe(403);
    }
    expect(scan.count).toBe(0);
    expect((await upload(off, (await loggedIn(off, "ADMIN")).token, file)).status).toBe(503);
  });
});
