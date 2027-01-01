import request from "supertest";
import { describe, expect, it } from "vitest";
import { as, loggedIn } from "../../test/accounts.js";
import { setupTestApp } from "../../test/helpers.js";

const t = setupTestApp({ PAYMENT_MAX_METHODS: "100000", ADMIN_WRITES_PER_MINUTE: "100000" });

const ZERO = "00000000-0000-4000-8000-000000000000";
const PRICE = 150_000;

const login = async (role: Parameters<typeof loggedIn>[1]) => {
  const user = await loggedIn(t, role);
  return { ...user, api: as(t, user.token) };
};

let counter = 0;
/** A transaction ID no other test uses. */
const trx = () => `TRX${Date.now()}N${++counter}`;

async function course(priceMinor: number | null = PRICE, status: "PUBLISHED" | "DRAFT" = "PUBLISHED") {
  const { user } = await loggedIn(t, "ADMIN");
  return t.db.course.create({ data: { createdById: user.id, title: "Physics 101", status, priceMinor } });
}

const method = (active = true) =>
  t.db.paymentMethod.create({ data: { name: "bKash", instructions: "Send to 01700000000", active, position: 0 } });

/** A student, a priced course and a method, and a function that sends a payment for them. */
async function scene(priceMinor: number | null = PRICE) {
  const [student, c, m] = await Promise.all([login("STUDENT"), course(priceMinor), method()]);
  const payment = (over: object = {}) => ({
    courseId: c.id,
    methodId: m.id,
    transactionId: trx(),
    seenPriceMinor: priceMinor ?? 0,
    seenCurrency: "BDT",
    ...over,
  });
  const send = (over: object = {}) => student.api.post("/student/payments", payment(over));
  const enrollment = () => t.db.enrollment.findUnique({ where: { studentId_courseId: { studentId: student.user.id, courseId: c.id } } });
  return { student, course: c, method: m, payment, send, enrollment };
}

describe("payment API access (REQ-API-041, 042, 044)", () => {
  type Route = ["get" | "post" | "put" | "patch", string, object?];
  const studentRoutes: Route[] = [
    ["get", `/student/courses/${ZERO}/payment`],
    ["get", "/student/payments"],
    ["post", "/student/payments", {}],
    ["post", `/student/payments/${ZERO}/cancel`],
  ];
  const staffRoutes: Route[] = [
    ["get", "/admin/payments"],
    ["get", `/admin/payments/${ZERO}`],
    ["post", "/admin/payments", {}],
    ["post", `/admin/payments/${ZERO}/confirm`],
    ["post", `/admin/payments/${ZERO}/reject`, { reason: "x" }],
    ["post", `/admin/payments/${ZERO}/refund`, { reason: "x" }],
    ["get", `/admin/courses/${ZERO}/price`],
    ["put", `/admin/courses/${ZERO}/price`, { priceMinor: 1 }],
    ["get", "/admin/payment-methods"],
  ];
  const superRoutes: Route[] = [
    ["post", "/admin/payment-methods", { name: "x", instructions: "y" }],
    ["patch", `/admin/payment-methods/${ZERO}`, { active: false }],
    ["put", "/admin/payment-method-order", { methodIds: [ZERO] }],
  ];
  const call = (api: ReturnType<typeof as>, [verb, path, body]: Route) =>
    verb === "get" ? api.get(path) : api[verb](path, body);

  it("not allowed: without a login every route answers 401", async () => {
    for (const [verb, path, body] of [...studentRoutes, ...staffRoutes, ...superRoutes]) {
      expect((await request(t.app)[verb](path).send(body)).status, `${verb} ${path}`).toBe(401);
    }
  });

  it("not allowed: staff on student routes, students and instructors on admin routes", async () => {
    const [admin, student, instructor] = await Promise.all([login("ADMIN"), login("STUDENT"), login("INSTRUCTOR")]);
    for (const r of studentRoutes) {
      expect((await call(admin.api, r)).status, r[1]).toBe(403);
      expect((await call(instructor.api, r)).status, r[1]).toBe(403);
    }
    for (const r of [...staffRoutes, ...superRoutes]) {
      expect((await call(student.api, r)).status, r[1]).toBe(403);
      expect((await call(instructor.api, r)).status, r[1]).toBe(403);
    }
  });

  it("not allowed: an Admin cannot change where students send their money", async () => {
    const admin = await login("ADMIN");
    for (const r of superRoutes) expect((await call(admin.api, r)).status, r[1]).toBe(403);
    expect((await admin.api.get("/admin/payment-methods")).status).toBe(200);
  });
});

describe("student pays for a course (REQ-API-041)", () => {
  it("shows price, active methods and state, never lessons", async () => {
    const s = await scene();
    const off = await method(false);
    const res = await s.student.api.get(`/student/courses/${s.course.id}/payment`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body).sort()).toEqual(["course", "currency", "methods", "priceMinor", "registrationPriceMinor", "state"]);
    expect(res.body).toMatchObject({ course: { id: s.course.id, title: "Physics 101" }, priceMinor: PRICE, currency: "BDT", state: "payable" });
    const ids = res.body.methods.map((m: { id: string }) => m.id);
    expect(ids).toContain(s.method.id);
    expect(ids).not.toContain(off.id);
  });

  it("not allowed: an unpublished or missing course is not found", async () => {
    const { api } = await login("STUDENT");
    const draft = await course(PRICE, "DRAFT");
    for (const id of [draft.id, ZERO]) expect((await api.get(`/student/courses/${id}/payment`)).status).toBe(404);
    const s = await scene();
    expect((await s.send({ courseId: draft.id })).status).toBe(404);
  });

  it("stores the payment with the server's price and gives no access yet", async () => {
    const s = await scene();
    const res = await s.send({ transactionId: "  ab 12-" + trx() });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amountMinor: PRICE, currency: "BDT", methodName: "bKash", status: "PENDING", reason: null });
    expect(await s.enrollment()).toBeNull();
    expect((await s.student.api.get(`/student/courses/${s.course.id}/payment`)).body).toMatchObject({ state: "pending", methods: [] });
    const audit = await t.db.auditLog.findFirstOrThrow({ where: { actorId: s.student.user.id, action: "PAYMENT_SENT" } });
    expect(JSON.stringify(audit.meta)).not.toContain(res.body.transactionId);
  });

  it("not allowed: an amount of the student's own choosing", async () => {
    const s = await scene();
    expect((await s.send({ amountMinor: 1 })).status).toBe(400);
    expect((await s.send({ seenPriceMinor: 1 })).body).toEqual({ error: "price_changed" });
    expect((await s.send({ seenCurrency: "USD" })).body).toEqual({ error: "price_changed" });
    expect(await t.db.payment.count({ where: { studentId: s.student.user.id } })).toBe(0);
  });

  it("not allowed: free courses, courses without a price, switched-off methods, bad transaction IDs", async () => {
    const free = await scene(0);
    expect((await free.send()).body).toEqual({ error: "not_payable" });
    expect((await free.student.api.get(`/student/courses/${free.course.id}/payment`)).body.state).toBe("free");
    const none = await scene(null);
    expect((await none.send()).body).toEqual({ error: "not_payable" });
    expect((await none.student.api.get(`/student/courses/${none.course.id}/payment`)).body.state).toBe("no_price");
    const s = await scene();
    expect((await s.send({ methodId: (await method(false)).id })).body).toEqual({ error: "method_not_active" });
    for (const transactionId of ["abc", "x".repeat(65), "<script>", "", 12345]) {
      expect((await s.send({ transactionId })).status, String(transactionId)).toBe(400);
    }
  });

  it("not allowed: a second waiting payment, also when both arrive at once", async () => {
    const s = await scene();
    const both = await Promise.all([s.send(), s.send()]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await s.send()).body).toEqual({ error: "payment_pending" });
  });

  it("not allowed: a transaction ID someone already used, ignoring case and spaces", async () => {
    const a = await scene();
    const b = await scene();
    const id = trx();
    const first = await a.send({ transactionId: id });
    const again = () => b.send({ methodId: a.method.id, transactionId: ` ${id.slice(0, 5)} ${id.slice(5).toLowerCase()}` });
    expect((await again()).body).toEqual({ error: "transaction_id_used" });
    // After the first one is cancelled the ID is free again.
    expect((await a.student.api.post(`/student/payments/${first.body.id}/cancel`)).body.status).toBe("CANCELLED");
    expect((await again()).status).toBe(201);
  });

  it("not allowed: seeing or cancelling another student's payment", async () => {
    const s = await scene();
    const id = (await s.send()).body.id as string;
    const other = await login("STUDENT");
    expect((await other.api.post(`/student/payments/${id}/cancel`)).status).toBe(404);
    expect((await other.api.get("/student/payments")).body).toMatchObject({ items: [], total: 0 });
    const own = await s.student.api.get("/student/payments?pageSize=1");
    expect(own.body).toMatchObject({ total: 1, items: [{ id, status: "PENDING" }] });
    expect((await s.student.api.get("/student/payments?pageSize=101")).status).toBe(400);
  });
});

describe("admin decides (REQ-API-042, 043)", () => {
  it("confirm opens the course, refund closes it, both in the audit log", async () => {
    const s = await scene();
    const admin = await login("ADMIN");
    const id = (await s.send()).body.id as string;
    const ok = await admin.api.post(`/admin/payments/${id}/confirm`);
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ status: "CONFIRMED", decidedBy: { id: admin.user.id }, student: { id: s.student.user.id, email: s.student.email } });
    expect(await s.enrollment()).toMatchObject({ status: "ACTIVE", source: "PAYMENT", enrolledById: admin.user.id });
    expect((await s.send()).body).toEqual({ error: "already_enrolled" });

    expect((await admin.api.post(`/admin/payments/${id}/refund`)).status).toBe(400);
    const back = await admin.api.post(`/admin/payments/${id}/refund`, { reason: "Paid twice" });
    expect(back.body).toMatchObject({ status: "REFUNDED", reason: "Paid twice", refundedBy: { id: admin.user.id }, decidedBy: { id: admin.user.id } });
    expect(await s.enrollment()).toMatchObject({ status: "REMOVED" });
    const actions = (await t.db.auditLog.findMany({ where: { targetId: s.student.user.id, actorId: admin.user.id }, orderBy: { createdAt: "asc" } })).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["PAYMENT_CONFIRMED", "PAYMENT_REFUNDED"]));
    // The student can pay again, but not with the refunded transaction ID.
    expect((await s.send({ transactionId: ok.body.transactionId })).body).toEqual({ error: "transaction_id_used" });
    expect((await s.send()).status).toBe(201);
  });

  it("not allowed: two decisions on one payment, also at the same moment", async () => {
    const s = await scene();
    const admin = await login("ADMIN");
    const id = (await s.send()).body.id as string;
    const both = await Promise.all([
      admin.api.post(`/admin/payments/${id}/confirm`),
      admin.api.post(`/admin/payments/${id}/reject`, { reason: "No money arrived" }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const status = (await admin.api.get(`/admin/payments/${id}`)).body.status;
    expect((await s.enrollment()) !== null).toBe(status === "CONFIRMED");
    expect((await s.student.api.post(`/student/payments/${id}/cancel`)).body).toEqual({ error: "invalid_status" });
  });

  it("reject shows the reason, gives no access and lets the student try again", async () => {
    const s = await scene();
    const admin = await login("ADMIN");
    const id = (await s.send()).body.id as string;
    expect((await admin.api.post(`/admin/payments/${id}/refund`, { reason: "x" })).body).toEqual({ error: "invalid_status" });
    expect((await admin.api.post(`/admin/payments/${id}/reject`, { reason: "Wrong ID" })).body.status).toBe("REJECTED");
    expect(await s.enrollment()).toBeNull();
    expect((await s.student.api.get("/student/payments")).body.items[0]).toMatchObject({ status: "REJECTED", reason: "Wrong ID" });
    expect((await s.send()).status).toBe(201);
  });

  it("a payment stays waiting when the course can no longer be entered", async () => {
    const s = await scene();
    const admin = await login("ADMIN");
    const id = (await s.send()).body.id as string;
    await t.db.course.update({ where: { id: s.course.id }, data: { status: "UNPUBLISHED" } });
    expect((await admin.api.post(`/admin/payments/${id}/confirm`)).status).toBeGreaterThanOrEqual(400);
    expect((await admin.api.get(`/admin/payments/${id}`)).body.status).toBe("PENDING");
    expect(await s.enrollment()).toBeNull();
  });

  it("records a cash payment and enrolls at once", async () => {
    const s = await scene();
    const admin = await login("SUPER_ADMIN");
    const entry = { studentId: s.student.user.id, courseId: s.course.id, methodId: s.method.id, amountMinor: 100_000 };
    const waiting = (await s.send()).body.id as string;
    expect((await admin.api.post("/admin/payments", entry)).body).toEqual({ error: "payment_pending" });
    await s.student.api.post(`/student/payments/${waiting}/cancel`);
    expect((await admin.api.post("/admin/payments", { ...entry, studentId: admin.user.id })).status).toBe(404);
    expect((await admin.api.post("/admin/payments", { ...entry, amountMinor: 0 })).status).toBe(400);
    expect((await admin.api.post("/admin/payments", { ...entry, courseId: (await course(PRICE, "DRAFT")).id })).body).toEqual({ error: "course_not_published" });
    const both = await Promise.all([admin.api.post("/admin/payments", entry), admin.api.post("/admin/payments", entry)]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await s.enrollment()).toMatchObject({ status: "ACTIVE", source: "PAYMENT" });
    expect((await admin.api.post("/admin/payments", entry)).body).toEqual({ error: "already_enrolled" });
  });

  it("lists waiting payments first (oldest first), then the others, with search and filter", async () => {
    const admin = await login("ADMIN");
    const tag = `zz${Date.now()}`;
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const s = await scene();
      t.clock.now = new Date(t.clock.now.getTime() + 1000);
      ids.push((await s.send({ transactionId: `${tag}-${i}` })).body.id);
    }
    await admin.api.post(`/admin/payments/${ids[0]}/confirm`);
    await admin.api.post(`/admin/payments/${ids[1]}/confirm`);
    const get = async (q: string) => (await admin.api.get(`/admin/payments?q=${tag.toUpperCase()}${q}`)).body;
    const order = [ids[2], ids[3], ids[1], ids[0]];
    const idsOf = (page: { items: { id: string }[] }) => page.items.map((p) => p.id);
    expect(idsOf(await get(""))).toEqual(order);
    const pages = [await get("&pageSize=3"), await get("&pageSize=3&page=2")];
    expect(pages.flatMap(idsOf)).toEqual(order);
    expect(pages[0].total).toBe(4);
    expect(idsOf(await get("&status=CONFIRMED"))).toEqual([ids[1], ids[0]]);
    expect(idsOf(await get("&status=PENDING"))).toEqual([ids[2], ids[3]]);
    expect((await admin.api.get("/admin/payments?sort=x")).status).toBe(400);
  });
});

describe("prices, methods and income (REQ-API-044, 045)", () => {
  it("sets and clears a price; old payments keep their amount", async () => {
    const s = await scene();
    const admin = await login("ADMIN");
    const path = `/admin/courses/${s.course.id}/price`;
    const id = (await s.send()).body.id as string;
    expect((await admin.api.put(path, { priceMinor: 5 })).body).toEqual({ priceMinor: 5, currency: "BDT" });
    expect((await admin.api.get(`/admin/payments/${id}`)).body.amountMinor).toBe(PRICE);
    expect((await admin.api.put(path, { priceMinor: null })).body.priceMinor).toBeNull();
    for (const priceMinor of [-1, 1.5, 100_000_001, "5"]) expect((await admin.api.put(path, { priceMinor })).status).toBe(400);
    expect((await admin.api.put(`/admin/courses/${ZERO}/price`, { priceMinor: 1 })).status).toBe(404);
    const audit = await t.db.auditLog.findFirstOrThrow({ where: { actorId: admin.user.id, action: "COURSE_PRICE_CHANGED" }, orderBy: { createdAt: "asc" } });
    expect(audit.meta).toMatchObject({ courseId: s.course.id, oldPriceMinor: PRICE, newPriceMinor: 5 });
  });

  it("the Super Admin manages payment methods; the audit log never holds the instructions", async () => {
    const boss = await login("SUPER_ADMIN");
    const made = await boss.api.post("/admin/payment-methods", { name: "Bank", instructions: "Account 998877" });
    expect(made.status).toBe(201);
    expect(Object.keys(made.body.items[0]).sort()).toEqual(["active", "id", "instructions", "name"]);
    // Read from the database: the shared test database can hold more methods than one answer lists.
    const { id } = await t.db.paymentMethod.findFirstOrThrow({ where: { instructions: "Account 998877" }, orderBy: { createdAt: "desc" } });
    expect((await boss.api.patch(`/admin/payment-methods/${id}`, { active: false, instructions: "Account 112233" })).status).toBe(200);
    expect(await t.db.paymentMethod.findUnique({ where: { id } })).toMatchObject({ name: "Bank", active: false, instructions: "Account 112233" });
    expect((await boss.api.patch(`/admin/payment-methods/${id}`, {})).status).toBe(400);
    expect((await boss.api.patch(`/admin/payment-methods/${ZERO}`, { active: true })).status).toBe(404);
    expect((await boss.api.put("/admin/payment-method-order", { methodIds: [id, id] })).body).toEqual({ error: "invalid_order" });
    const log = JSON.stringify(await t.db.auditLog.findMany({ where: { actorId: boss.user.id } }));
    expect(log).toContain("PAYMENT_METHOD_UPDATED");
    expect(log).not.toMatch(/998877|112233/);
  });

  it("the dashboard counts waiting payments and income, and a refund takes it out", async () => {
    const admin = await login("ADMIN");
    const totals = async () => (await admin.api.get("/admin/dashboard")).body.payments;
    // REQ-API-028: the last of the 30 days is today.
    const today = async () => (await admin.api.get("/admin/dashboard")).body.trend.at(-1).incomeMinor;
    const todayBefore = await today();
    const before = await totals();
    const s = await scene();
    const id = (await s.send()).body.id as string;
    expect(await totals()).toEqual({ ...before, pending: before.pending + 1 });
    await admin.api.post(`/admin/payments/${id}/confirm`);
    expect(await totals()).toEqual({
      ...before,
      incomeThisMonthMinor: before.incomeThisMonthMinor + PRICE,
      incomeTotalMinor: before.incomeTotalMinor + PRICE,
      currency: "BDT",
    });
    expect(await today()).toBe(todayBefore + PRICE);
    await admin.api.post(`/admin/payments/${id}/refund`, { reason: "x" });
    expect(await totals()).toEqual(before);
    expect(await today()).toBe(todayBefore);
  });
});
