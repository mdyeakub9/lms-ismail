import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ ADMIN_WRITES_PER_MINUTE: "100000", PAYMENTS_PER_HOUR: "8" });

const ZERO = "00000000-0000-4000-8000-000000000000";
const COURSE = 150_000;
const REG = 80_000;

const login = async (role: Parameters<typeof loggedIn>[1]) => {
  const user = await loggedIn(t, role);
  return { ...user, api: as(t, user.token) };
};

let counter = 0;
const trx = () => `REG${Date.now()}N${++counter}`;

const service = (over: object = {}) =>
  t.db.registrationService.update({ where: { id: 1 }, data: { priceMinor: REG, description: "We register you.", open: true, ...over } });

beforeEach(async () => {
  await service();
});

/** A student, a priced course, a method, an admin, and ways to buy. */
async function scene() {
  const [student, admin, teacher] = await Promise.all([login("STUDENT"), login("ADMIN"), loggedIn(t, "INSTRUCTOR")]);
  const course = await t.db.course.create({
    data: { instructorId: teacher.user.id, title: "Dakhil-2027", status: "PUBLISHED", priceMinor: COURSE },
  });
  const method = await t.db.paymentMethod.create({ data: { name: "bKash", instructions: "Send to 01700000000", position: 0 } });
  const send = (over: object) =>
    student.api.post("/student/payments", { methodId: method.id, transactionId: trx(), seenCurrency: "BDT", ...over });
  const only = (over: object = {}) => send({ registration: true, seenPriceMinor: REG, ...over });
  const both = (over: object = {}) => send({ registration: true, courseId: course.id, seenPriceMinor: REG + COURSE, ...over });
  const justCourse = () => send({ courseId: course.id, seenPriceMinor: COURSE });
  const info = async () => (await student.api.get("/student/registration")).body;
  const enrolled = async () => (await t.db.enrollment.count({ where: { studentId: student.user.id, status: "ACTIVE" } })) > 0;
  const registration = () => t.db.registration.findFirst({ where: { studentId: student.user.id }, orderBy: { createdAt: "desc" } });
  const stored = () => t.db.payment.count({ where: { studentId: student.user.id } });
  const decide = (id: string, step: string, reason?: string) =>
    admin.api.post(`/admin/payments/${id}/${step}`, reason ? { reason } : {});
  return { student, admin, course, method, send, only, both, justCourse, info, enrolled, registration, stored, decide };
}

describe("registration API access (REQ-API-080, 081, 083)", () => {
  const staffRoutes: ["get" | "post" | "put", string, object?][] = [
    ["get", "/admin/registration-service"],
    ["put", "/admin/registration-service", { priceMinor: 1, description: "", open: false }],
    ["get", "/admin/registrations"],
    ["get", `/admin/registrations/${ZERO}`],
    ["post", `/admin/registrations/${ZERO}/done`],
    ["post", `/admin/registrations/${ZERO}/reopen`],
  ];

  it("not allowed: without a login, or with the wrong role", async () => {
    for (const [verb, path, body] of staffRoutes) expect((await request(t.app)[verb](path).send(body)).status, path).toBe(401);
    expect((await request(t.app).get("/student/registration")).status).toBe(401);
    for (const role of ["STUDENT", "INSTRUCTOR"] as const) {
      const { api } = await login(role);
      for (const [verb, path, body] of staffRoutes) {
        expect((await (verb === "get" ? api.get(path) : api[verb](path, body))).status, `${role} ${path}`).toBe(403);
      }
    }
    for (const role of ["ADMIN", "INSTRUCTOR"] as const) {
      expect((await (await login(role)).api.get("/student/registration")).status).toBe(403);
    }
  });
});

describe("the service (REQ-API-080)", () => {
  it("an admin changes price, description and open; the audit entry has both prices", async () => {
    const { api, user } = await login("ADMIN");
    const body = { priceMinor: 90_000, description: " New text ", open: false };
    const saved = await api.put("/admin/registration-service", body);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual({ priceMinor: 90_000, description: "New text", open: false, currency: "BDT" });
    // Saving the same again is not a change.
    await api.put("/admin/registration-service", body);
    const log = await t.db.auditLog.findMany({ where: { actorId: user.id, action: "REGISTRATION_SERVICE_CHANGED" } });
    expect(log).toHaveLength(1);
    expect(log[0]?.meta).toMatchObject({ oldPriceMinor: REG, newPriceMinor: 90_000, changed: "price,description,open" });
    for (const bad of [{ ...body, priceMinor: -1 }, { ...body, extra: 1 }, { priceMinor: 1 }, { ...body, description: "x".repeat(1001) }]) {
      expect((await api.put("/admin/registration-service", bad)).status).toBe(400);
    }
  });

  it("the database refuses a payment for nothing or with a wrong total", async () => {
    const s = await scene();
    const base = { studentId: s.student.user.id, methodId: s.method.id, methodName: "x", currency: "BDT" };
    await expect(t.db.payment.create({ data: { ...base, amountMinor: 5 } })).rejects.toThrow();
    await expect(t.db.payment.create({ data: { ...base, amountMinor: 5, registrationAmountMinor: 4 } })).rejects.toThrow();
  });
});

describe("buying (REQ-API-081)", () => {
  it("stores the registration alone, and gives nothing before an admin accepts", async () => {
    const s = await scene();
    expect(await s.info()).toMatchObject({ state: "payable", status: null, priceMinor: REG, description: "We register you." });
    const res = await s.only();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ course: null, amountMinor: REG, courseAmountMinor: null, registrationAmountMinor: REG, status: "PENDING" });
    expect(await s.info()).toMatchObject({ state: "pending", methods: [] });
    expect(await s.registration()).toBeNull();
  });

  it("stores both in one payment with the sum of the prices", async () => {
    const s = await scene();
    const path = `/student/courses/${s.course.id}/payment`;
    expect((await s.student.api.get(path)).body).toMatchObject({ state: "payable", registrationPriceMinor: REG });
    const res = await s.both();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      course: { id: s.course.id, title: "Dakhil-2027" },
      amountMinor: REG + COURSE,
      courseAmountMinor: COURSE,
      registrationAmountMinor: REG,
    });
    expect((await s.student.api.get(path)).body).toMatchObject({ state: "pending", registrationPriceMinor: null });
    expect(await s.enrolled()).toBe(false);
  });

  it("not allowed: a wrong total, nothing to buy, or an own amount", async () => {
    const s = await scene();
    expect((await s.both({ seenPriceMinor: COURSE })).body).toEqual({ error: "price_changed" });
    expect((await s.send({ seenPriceMinor: 0 })).status).toBe(400);
    expect((await s.only({ registrationAmountMinor: 1 })).status).toBe(400);
    expect(await s.stored()).toBe(0);
  });

  it("not allowed: a closed service or one without a price above 0; then the course is not stored either", async () => {
    const s = await scene();
    for (const over of [{ open: false }, { priceMinor: null }, { priceMinor: 0 }]) {
      await service(over);
      expect((await s.info()).state).toBe("closed");
      expect((await s.only()).body).toEqual({ error: "registration_closed" });
      expect((await s.both()).body).toEqual({ error: "registration_closed" });
    }
    expect((await s.student.api.get(`/student/courses/${s.course.id}/payment`)).body.registrationPriceMinor).toBeNull();
    expect(await s.stored()).toBe(0);
  });

  it("not allowed: a second waiting payment for one of the parts, also at the same moment", async () => {
    const s = await scene();
    const two = await Promise.all([s.only(), s.only()]);
    expect(two.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await s.both()).body).toEqual({ error: "payment_pending" });
    // The course alone is still free to buy; afterwards both parts wait.
    expect((await s.justCourse()).status).toBe(201);
    expect((await s.both()).body).toEqual({ error: "payment_pending" });
    expect(await s.stored()).toBe(2);
  });

  it("counts towards the limit on sending payments", async () => {
    const s = await scene();
    for (let i = 0; i < 8; i++) await s.only({ seenPriceMinor: 1 });
    expect((await s.only()).status).toBe(429);
  });
});

describe("the admin decides (REQ-API-083)", () => {
  it("accepting gives the course and the registration; refunding takes both", async () => {
    const s = await scene();
    const id = (await s.both()).body.id as string;
    expect((await s.decide(id, "confirm")).body).toMatchObject({ status: "CONFIRMED", registrationAmountMinor: REG });
    expect(await s.enrolled()).toBe(true);
    expect(await s.info()).toMatchObject({ state: "registered", status: "IN_PROGRESS" });
    expect((await s.only()).body).toEqual({ error: "already_registered" });

    expect((await s.decide(id, "refund", "Asked for it")).status).toBe(200);
    expect(await s.enrolled()).toBe(false);
    expect(await s.info()).toMatchObject({ state: "payable", status: "CANCELLED" });
    const actions = (await t.db.auditLog.findMany({ where: { targetId: s.student.user.id } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["REGISTRATION_STARTED", "REGISTRATION_CANCELLED"]));
    expect((await s.only()).status).toBe(201);
  });

  it("the registration alone opens no course; rejecting or cancelling gives nothing", async () => {
    const s = await scene();
    for (const step of ["reject", "cancel"]) {
      const id = (await s.both()).body.id as string;
      if (step === "reject") await s.decide(id, "reject", "No money");
      else await s.student.api.post(`/student/payments/${id}/cancel`);
      expect(await s.registration()).toBeNull();
      expect(await s.enrolled()).toBe(false);
    }
    const id = (await s.only()).body.id as string;
    expect((await s.decide(id, "confirm")).status).toBe(200);
    expect(await s.registration()).toMatchObject({ status: "IN_PROGRESS", paymentId: id });
    expect(await s.enrolled()).toBe(false);
  });

  it("when one part fails, nothing is confirmed", async () => {
    const s = await scene();
    const id = (await s.both()).body.id as string;
    await t.db.course.update({ where: { id: s.course.id }, data: { status: "UNPUBLISHED" } });
    expect((await s.decide(id, "confirm")).status).toBe(409);
    expect(await s.registration()).toBeNull();
    expect((await s.admin.api.get(`/admin/payments/${id}`)).body.status).toBe("PENDING");
    expect((await s.info()).state).toBe("pending");
  });

  it("marks as done and back, refuses a wrong step, and lists those in progress first", async () => {
    const s = await scene();
    const id = (await s.only()).body.id as string;
    await s.decide(id, "confirm");
    const q = `/admin/registrations?q=${encodeURIComponent(s.student.email.toUpperCase())}`;
    const listed = (await s.admin.api.get(q)).body;
    expect(listed).toMatchObject({
      total: 1,
      items: [{ status: "IN_PROGRESS", student: { id: s.student.user.id }, payment: { id, amountMinor: REG } }],
    });
    const path = `/admin/registrations/${listed.items[0].id}`;
    expect((await s.admin.api.post(`${path}/reopen`)).body).toEqual({ error: "invalid_status" });
    expect((await s.admin.api.post(`${path}/done`)).body.status).toBe("DONE");
    expect((await s.info()).status).toBe("DONE");
    expect((await s.admin.api.get(`${q}&status=IN_PROGRESS`)).body.total).toBe(0);
    expect((await s.admin.api.post(`${path}/reopen`)).body.status).toBe("IN_PROGRESS");
    await s.decide(id, "refund", "x");
    expect((await s.admin.api.post(`${path}/done`)).body).toEqual({ error: "invalid_status" });
    expect((await s.admin.api.get(`/admin/registrations/${ZERO}`)).status).toBe(404);

    const all = (await s.admin.api.get("/admin/registrations?pageSize=100")).body.items.map((r: { status: string }) => r.status);
    const order = ["IN_PROGRESS", "DONE", "CANCELLED"];
    expect(all).toEqual([...all].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    expect((await s.admin.api.get("/admin/registrations?pageSize=101")).status).toBe(400);
  });
});
