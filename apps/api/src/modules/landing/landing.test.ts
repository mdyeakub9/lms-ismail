import { DEFAULT_WEBSITE_CONTENT, type WebsiteSection } from "@lms/shared";
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp();
const ZERO = "00000000-0000-4000-8000-000000000000";
const TEXT = { ...DEFAULT_WEBSITE_CONTENT, siteName: "Ismail Academy", seoTitle: "Study with us", contactPhone: "+880 1711-000000" };

const admin = async (role: "ADMIN" | "SUPER_ADMIN" = "ADMIN") => as(t, (await loggedIn(t, role)).token);
const visitor = (path: string) => request(t.app).get(path);

// Only this file uses these two tables.
beforeEach(async () => {
  await t.db.websiteContent.deleteMany();
  await t.db.notice.deleteMany();
});

const MEMBER = { name: "Karim", role: "Arabic", text: "", photo: "" };

describe("access to landing page management (REQ-API-031)", () => {
  const routes = [
    ["get", "/admin/website"],
    ["put", "/admin/website/draft"],
    ["post", "/admin/website/publish"],
    ["post", "/admin/website/team-photos"],
    ["get", "/admin/notices"],
    ["post", "/admin/notices"],
    ["get", `/admin/notices/${ZERO}`],
    ["put", `/admin/notices/${ZERO}`],
    ["post", `/admin/notices/${ZERO}/publish`],
    ["post", `/admin/notices/${ZERO}/unpublish`],
    ["delete", `/admin/notices/${ZERO}`],
  ] as const;

  type Client = Record<"get" | "put" | "post" | "delete", (path: string) => request.Test>;
  const call = (client: Client, method: keyof Client, path: string): request.Test => {
    if (method === "get") return client.get(path);
    if (method === "put") return client.put(path);
    return method === "post" ? client.post(path) : client.delete(path);
  };

  it("not allowed: without a login every route answers 401", async () => {
    for (const [method, path] of routes) expect((await call(request(t.app), method, path)).status, path).toBe(401);
  });

  it("not allowed: students and instructors get 403", async () => {
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const api = as(t, (await loggedIn(t, role)).token);
      for (const [method, path] of routes) expect((await call(api, method, path)).status, `${role} ${path}`).toBe(403);
    }
  });
});

describe("website texts (REQ-ADM-030, REQ-API-031, 032)", () => {
  it("keeps a draft private until it is published", async () => {
    const api = await admin();
    expect((await api.get("/admin/website")).body).toMatchObject({ version: 0, published: null, unpublishedChanges: true });
    expect((await visitor("/public/website")).body).toEqual({ content: null, teamPhotos: [] });

    const saved = await api.put("/admin/website/draft", { version: 0, content: TEXT });
    expect(saved.status).toBe(200);
    expect(saved.body).toMatchObject({ version: 1, draft: TEXT, published: null, unpublishedChanges: true });
    expect((await visitor("/public/website")).body).toEqual({ content: null, teamPhotos: [] });

    const live = await api.post("/admin/website/publish", { version: 1 });
    expect(live.status).toBe(200);
    expect(live.body).toMatchObject({ published: TEXT, unpublishedChanges: false });
    expect((await visitor("/public/website")).body).toEqual({ content: TEXT, teamPhotos: [] });

    const next = await api.put("/admin/website/draft", { version: live.body.version, content: { ...TEXT, seoTitle: "Secret plan" } });
    expect(next.body.unpublishedChanges).toBe(true);
    expect((await visitor("/public/website")).body).toEqual({ content: TEXT, teamPhotos: [] });
  });

  it("refuses to overwrite another admin's change", async () => {
    const [a, b] = [await admin(), await admin("SUPER_ADMIN")];
    const first = await Promise.all([a, b].map((api) => api.put("/admin/website/draft", { version: 0, content: TEXT })));
    expect(first.map((r) => r.status).sort()).toEqual([200, 409]);

    expect((await a.put("/admin/website/draft", { version: 1, content: TEXT })).status).toBe(200);
    const late = await b.put("/admin/website/draft", { version: 1, content: { ...TEXT, seoTitle: "Late" } });
    expect(late.status).toBe(409);
    expect(late.body).toEqual({ error: "version_conflict" });
    expect((await b.post("/admin/website/publish", { version: 1 })).status).toBe(409);
    expect((await a.get("/admin/website")).body.draft.seoTitle).toBe(TEXT.seoTitle);
  });

  it("refuses wrong input", async () => {
    const api = await admin();
    const bad = [
      { ...TEXT, siteName: " " },
      { ...TEXT, seoTitle: "x".repeat(71) },
      { ...TEXT, contactEmail: "nope" },
      { ...TEXT, contactPhone: "javascript:alert(1)" },
      { ...TEXT, html: "<b>" },
      { ...TEXT, team: { text: "", members: [{ ...MEMBER, name: " " }] } },
      { ...TEXT, team: { text: "", members: [{ ...MEMBER, photo: "https://example.com/a.png" }] } },
      { ...TEXT, team: { text: "", members: Array(25).fill(MEMBER) } },
    ];
    for (const content of bad) expect((await api.put("/admin/website/draft", { version: 0, content })).status).toBe(400);
    expect((await api.put("/admin/website/draft", { content: TEXT })).status).toBe(400);
  });
});

describe("website sections (REQ-ADM-032, REQ-API-033)", () => {
  const faq = (id: string, answer = "Yes."): WebsiteSection => ({
    id, type: "faq", hidden: false, background: "light", pattern: "none", title: "Questions", items: [{ question: "Is it easy?", answer }],
  });
  const base = { hidden: false, background: "white", pattern: "none", title: "Title", text: "" };
  const SUBJECTS = { ...base, id: "s", type: "subjects", items: [{ title: "Science", subjects: "Physics\nChemistry" }] };
  const TOUR = { ...base, id: "t", type: "tour", items: [{ picture: "lesson", title: "Lessons", text: "" }] };
  const button = { label: "Start", target: "register" };
  const SERVICE = { photo: "pen", label: "", title: "Dakhil registration", text: "", points: "One\nTwo", button };
  const SERVICES = {
    ...base, id: "o", type: "services", pattern: "arches", items: [SERVICE],
    together: { title: "Both", text: "", button: { label: "Go", target: "services" } },
  };
  const put = async (sections: unknown[]) =>
    (await admin()).put("/admin/website/draft", { version: 0, content: { ...TEXT, sections } });

  it("keeps the order and never sends a hidden section to visitors", async () => {
    const api = await admin();
    const sections = [faq("b"), { ...faq("a"), hidden: true }, ...TEXT.sections];
    await api.put("/admin/website/draft", { version: 0, content: { ...TEXT, sections } });
    const live = await api.post("/admin/website/publish", { version: 1 });
    expect(live.body.published.sections).toEqual(sections);
    expect((await visitor("/public/website")).body.content.sections).toEqual([faq("b"), ...TEXT.sections]);
  });

  it("not allowed: unknown types or fields, repeats, typed-in addresses and too much text", async () => {
    const cta = { id: "c", type: "cta", hidden: false, background: "dark", pattern: "stars", title: "Start", text: "", photo: "iwan" };
    const bad: unknown[][] = [
      [{ ...faq("a"), type: "html" }],
      [{ ...faq("a"), html: "<script>" }],
      [faq("a"), faq("a")],
      [...TEXT.sections, { ...TEXT.sections[0], id: "second" }],
      [{ ...TOUR, items: [{ ...TOUR.items[0], picture: "https://example.com/a.png" }] }],
      [{ ...TOUR, items: Array(5).fill(TOUR.items[0]) }],
      [{ ...SUBJECTS, items: Array(5).fill(SUBJECTS.items[0]) }],
      [{ ...SUBJECTS, items: [{ title: "Science", subjects: "x".repeat(801) }] }],
      [{ ...cta, button: { label: "Go", target: "https://example.com" } }],
      [{ ...faq("a"), pattern: "https://example.com/a.svg" }],
      [{ ...cta, button, photo: "../secret.jpg" }],
      [{ ...TEXT.sections[0], photos: ["quran", "pen"] }],
      [SERVICES, { ...SERVICES, id: "o2" }],
      [{ ...SERVICES, items: [{ ...SERVICE, photo: "https://example.com/a.jpg" }] }],
      [{ ...SERVICES, items: [{ ...SERVICE, price: 500 }] }],
      [{ ...SERVICES, items: Array(5).fill(SERVICE) }],
      Array.from({ length: 21 }, (_, i) => faq(`f${i}`)),
      Array.from({ length: 4 }, (_, i) => ({ ...faq(`f${i}`), items: Array(12).fill({ question: "Q", answer: "x".repeat(900) }) })),
    ];
    for (const sections of bad) expect((await put(sections)).status, JSON.stringify(sections).slice(0, 90)).toBe(400);
    expect((await put([{ ...cta, button: { label: "Go", target: "register" } }])).status).toBe(200);
  });

  it("publishes subjects and pictures of the Student portal (REQ-API-034)", async () => {
    const api = await admin();
    expect((await put([SUBJECTS, TOUR])).status).toBe(200);
    expect((await api.post("/admin/website/publish", { version: 1 })).status).toBe(200);
    expect((await visitor("/public/website")).body.content.sections).toEqual([SUBJECTS, TOUR]);
  });

  it("publishes services with their photos and pattern (REQ-API-036)", async () => {
    const api = await admin();
    expect((await put([SERVICES])).status).toBe(200);
    expect((await api.post("/admin/website/publish", { version: 1 })).status).toBe(200);
    expect((await visitor("/public/website")).body.content.sections).toEqual([SERVICES]);
  });

  it("keeps texts stored before there was a team, and then stores one (REQ-API-037)", async () => {
    const rest = Object.fromEntries(Object.entries(TEXT).filter(([field]) => field !== "team"));
    const old = { ...rest, menu: { courses: true, notices: false, about: true, contact: true } };
    await t.db.websiteContent.create({
      data: { key: "landing", draft: old, published: old, version: 1, publishedVersion: 1, updatedAt: new Date(), publishedAt: new Date() },
    });
    const { content } = (await visitor("/public/website")).body;
    expect(content).toEqual({ ...TEXT, menu: { ...old.menu, services: true, team: true }, team: { text: "", members: [] } });
    const team = { text: "We teach.", members: [MEMBER] };
    const saved = await (await admin()).put("/admin/website/draft", { version: 1, content: { ...content, team } });
    expect(saved.body.draft.team).toEqual(team);
  });

  it("keeps texts stored before there were patterns and photos to choose (REQ-API-036)", async () => {
    const without = (section: object, ...fields: string[]) => Object.fromEntries(Object.entries(section).filter(([field]) => !fields.includes(field)));
    const [banner, cta] = [TEXT.sections.find((s) => s.type === "banner"), TEXT.sections.find((s) => s.type === "cta")];
    const old = {
      ...TEXT,
      sections: [{ ...without(banner ?? {}, "pattern", "photos"), layout: "photo" }, without(faq("a"), "pattern"), without(cta ?? {}, "pattern", "photo")],
    };
    await t.db.websiteContent.create({
      data: { key: "landing", draft: old, published: old, version: 1, publishedVersion: 1, updatedAt: new Date(), publishedAt: new Date() },
    });
    const { sections } = (await visitor("/public/website")).body.content;
    expect(sections[0]).toMatchObject({ layout: "photo", pattern: "none" });
    expect(sections[1]).toEqual(faq("a"));
    expect(sections[2]).toEqual({ ...cta, pattern: "none", photo: "none" });
  });

  it("reads a banner stored when it had a drawing (REQ-API-034)", async () => {
    const banner = Object.fromEntries(Object.entries(TEXT.sections[0] ?? {}).filter(([field]) => field !== "badge"));
    const old = { ...TEXT, sections: [{ ...banner, title: "Our headline", layout: "drawing" }, faq("a")] };
    await t.db.websiteContent.create({
      data: { key: "landing", draft: old, published: old, version: 3, publishedVersion: 3, updatedAt: new Date(), publishedAt: new Date() },
    });
    expect((await visitor("/public/website")).body.content.sections).toEqual([{ ...banner, badge: "", title: "Our headline", layout: "photo" }, faq("a")]);
    expect((await (await admin()).get("/admin/website")).body).toMatchObject({ version: 3, unpublishedChanges: false });
  });

  it("reads texts stored before there were sections", async () => {
    const old = {
      siteName: "Ismail Academy", heroTitle: "Old headline", heroSubtitle: "Old subtitle", heroButton: "Join", about: "About text",
      contactEmail: "", contactPhone: "", contactAddress: "Dhaka", seoTitle: "Old", seoDescription: "",
    };
    await t.db.websiteContent.create({
      data: { key: "landing", draft: old, published: old, version: 2, publishedVersion: 2, updatedAt: new Date(), publishedAt: new Date() },
    });
    const { content } = (await visitor("/public/website")).body;
    expect(content).toMatchObject({ siteName: "Ismail Academy", about: "About text", contactAddress: "Dhaka", seoTitle: "Old" });
    expect(content.sections.map((s: WebsiteSection) => s.type)).toEqual(["banner", "courses", "notices", "about", "contact"]);
    expect(content.sections[0]).toMatchObject({ title: "Old headline", subtitle: "Old subtitle", button: { label: "Join" } });
    expect((await (await admin()).get("/admin/website")).body).toMatchObject({ version: 2, unpublishedChanges: false });
  });
});

describe("review videos (REQ-ADM-034, REQ-API-035)", () => {
  // New IDs for every run: lessons of an earlier run are still in the test database.
  const newVideo = () => randomBytes(8).toString("base64url");
  const VIDEO = newVideo();
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
  const picture = (id: string, area = "public") => `/${area}/website/videos/${id}/picture`;
  const videos = (video: string, hidden = false) => ({
    ...TEXT,
    sections: [{ id: "v", type: "videos", hidden, background: "white", pattern: "none", title: "Reviews", text: "", items: [{ video, name: "Karim", detail: "" }] }],
  });
  const youtube = () => {
    const fake = vi.fn(async (_url: string) => new Response(JPEG));
    vi.stubGlobal("fetch", fake);
    return fake;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("stores a pasted link as the video ID and gives visitors the picture once it is published", async () => {
    const fake = youtube();
    const api = await admin();
    const saved = await api.put("/admin/website/draft", { version: 0, content: videos(`https://youtu.be/${VIDEO}?si=abc`) });
    expect(saved.body.draft.sections[0].items[0].video).toBe(VIDEO);
    expect((await visitor(picture(VIDEO))).status).toBe(404);
    expect(fake).not.toHaveBeenCalled();
    expect((await api.get(picture(VIDEO, "admin"))).status).toBe(200);
    await api.post("/admin/website/publish", { version: 1 });
    const res = await visitor(picture(VIDEO));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("image/jpeg");
    expect(Buffer.compare(res.body as Buffer, JPEG)).toBe(0);
    expect(fake).toHaveBeenCalledTimes(1);
    expect(fake.mock.calls[0]?.[0]).toBe(`https://i.ytimg.com/vi/${VIDEO}/hqdefault.jpg`);
  });

  it("not allowed: other links, other pictures, a hidden section, no admin login", async () => {
    const fake = youtube();
    const api = await admin();
    for (const link of ["", "https://example.com/watch?v=aBcDeFgHiJ1", "javascript:alert(1)", "https://vimeo.com/12345678901"]) {
      expect((await api.put("/admin/website/draft", { version: 0, content: videos(link) })).status, link).toBe(400);
    }
    await api.put("/admin/website/draft", { version: 0, content: videos(VIDEO, true) });
    await api.post("/admin/website/publish", { version: 1 });
    expect((await visitor(picture(VIDEO))).status).toBe(404);
    expect((await visitor(picture("zzzzzzzzzzz"))).status).toBe(404);
    expect((await visitor(picture("not-an-id"))).status).toBe(400);
    expect((await visitor(picture(VIDEO, "admin"))).status).toBe(401);
    const student = as(t, (await loggedIn(t, "STUDENT")).token);
    expect((await student.get(picture(VIDEO, "admin"))).status).toBe(403);
    expect(fake).not.toHaveBeenCalled();
  });

  it("not allowed: the video of a lesson, when saving and when publishing (REQ-GLB-004)", async () => {
    const api = await admin();
    const { user } = await loggedIn(t, "ADMIN");
    const course = await t.db.course.create({ data: { title: "Dakhil", createdById: user.id } });
    const subject = await t.db.courseSubject.create({ data: { courseId: course.id, name: "Algebra", position: 0 } });
    const section = await t.db.courseSection.create({ data: { courseId: course.id, subjectId: subject.id, title: "One", position: 1 } });
    const lesson = (youtubeVideoId: string) =>
      t.db.lesson.create({ data: { courseId: course.id, sectionId: section.id, title: "First", position: 1, youtubeVideoId } });
    const taken = newVideo();
    await lesson(taken);
    const refused = await api.put("/admin/website/draft", { version: 0, content: videos(taken) });
    expect([refused.status, refused.body.error]).toEqual([409, "lesson_video"]);
    expect((await api.put("/admin/website/draft", { version: 0, content: videos(VIDEO) })).status).toBe(200);
    await lesson(VIDEO);
    expect((await api.post("/admin/website/publish", { version: 1 })).status).toBe(409);
    expect((await visitor("/public/website")).body.content).toBeNull();
  });
});

describe("notices (REQ-ADM-031, REQ-API-031, 032)", () => {
  it("shows only published notices to visitors", async () => {
    const api = await admin();
    const made = await api.post("/admin/notices", { title: " Exam dates ", body: "Line 1\r\nLine 2" });
    expect(made.status).toBe(201);
    expect(made.body).toMatchObject({ title: "Exam dates", body: "Line 1\nLine 2", publishedAt: null });
    const id = made.body.id as string;

    expect((await visitor("/public/notices")).body.items).toEqual([]);
    expect((await visitor(`/public/notices/${id}`)).status).toBe(404);

    expect((await api.post(`/admin/notices/${id}/publish`)).body.publishedAt).toEqual(expect.any(String));
    expect((await api.post(`/admin/notices/${id}/publish`)).body).toEqual({ error: "invalid_status" });
    expect((await visitor(`/public/notices/${id}`)).body).toEqual({
      id,
      title: "Exam dates",
      body: "Line 1\nLine 2",
      publishedAt: expect.any(String),
    });

    await api.put(`/admin/notices/${id}`, { title: "New dates", body: "B" });
    expect((await visitor("/public/notices")).body).toMatchObject({ total: 1, items: [{ title: "New dates" }] });

    await api.post(`/admin/notices/${id}/unpublish`);
    expect((await visitor(`/public/notices/${id}`)).status).toBe(404);

    await api.post(`/admin/notices/${id}/publish`);
    expect((await api.delete(`/admin/notices/${id}`)).status).toBe(204);
    expect((await visitor(`/public/notices/${id}`)).status).toBe(404);
    expect((await api.get(`/admin/notices/${id}`)).status).toBe(404);
    expect((await api.get("/admin/notices")).body.total).toBe(0);
  });

  it("checks input and answers not found for a missing notice", async () => {
    const api = await admin();
    expect((await api.post("/admin/notices", { title: "", body: "x" })).status).toBe(400);
    expect((await api.post("/admin/notices", { title: "x", body: "  " })).status).toBe(400);
    expect((await api.post("/admin/notices", { title: "x", body: "y", publishedAt: "now" })).status).toBe(400);
    expect((await api.put(`/admin/notices/${ZERO}`, { title: "x", body: "y" })).status).toBe(404);
    expect((await api.post(`/admin/notices/${ZERO}/publish`)).status).toBe(404);
    expect((await visitor("/public/notices?pageSize=101")).status).toBe(400);
  });

  it("writes audit entries without the text", async () => {
    const login = await loggedIn(t, "ADMIN");
    const api = as(t, login.token);
    await api.put("/admin/website/draft", { version: 0, content: { ...TEXT, seoTitle: "Hidden words" } });
    const id = (await api.post("/admin/notices", { title: "Hidden words", body: "Hidden words" })).body.id as string;
    await api.delete(`/admin/notices/${id}`);
    const entries = await t.db.auditLog.findMany({ where: { actorId: login.user.id } });
    const actions = entries.map((e) => e.action);
    for (const action of ["WEBSITE_DRAFT_SAVED", "NOTICE_CREATED", "NOTICE_DELETED"]) expect(actions).toContain(action);
    expect(entries.find((e) => e.action === "NOTICE_CREATED")?.meta).toEqual({ noticeId: id });
    expect(JSON.stringify(entries)).not.toContain("Hidden words");
  });
});

describe("write limit (REQ-API-031)", () => {
  const limited = setupTestApp({ ADMIN_WRITES_PER_MINUTE: "2" });
  it("limits changes per admin", async () => {
    const api = as(limited, (await loggedIn(limited, "ADMIN")).token);
    const send = () => api.post("/admin/notices", { title: "x", body: "y" });
    expect([(await send()).status, (await send()).status, (await send()).status]).toEqual([201, 201, 429]);
  });
});
