import { Router, type Request, type Response } from "express";
import {
  AdminPaymentListQuerySchema,
  CourseIdParamsSchema,
  CreatePaymentMethodRequestSchema,
  PaymentIdParamsSchema,
  PaymentMethodIdParamsSchema,
  PaymentReasonRequestSchema,
  RecordPaymentRequestSchema,
  ReorderPaymentMethodsRequestSchema,
  SendPaymentRequestSchema,
  SetCoursePriceRequestSchema,
  StudentPaymentListQuerySchema,
  UpdatePaymentMethodRequestSchema,
} from "@lms/shared";
import type { z } from "zod";
import { handler, route } from "../../lib/access.js";
import { requestMeta } from "../../lib/request-meta.js";
import { validate } from "../../lib/validate.js";
import { authOf, type AuthContext, type RequireRoles } from "../auth/index.js";
import * as admin from "./admin.service.js";
import * as settings from "./settings.service.js";
import * as student from "./student.service.js";

// `validate()` has already parsed these with the schema named in the type.
const params = <S extends z.ZodType>(res: Response) => res.locals.params as z.infer<S>;
const query = <S extends z.ZodType>(res: Response) => res.locals.query as z.infer<S>;
const body = <S extends z.ZodType>(res: Response) => res.locals.body as z.infer<S>;
const ctxOf = (req: Request) => ({ actor: authOf(req), meta: requestMeta(req) });

type CourseParams = typeof CourseIdParamsSchema;
type PaymentParams = typeof PaymentIdParamsSchema;

// Student payment API (REQ-API-041, 081). Mounted at /student. Every route needs an
// access token of the Student portal with role STUDENT; the service binds every
// query to the logged-in student.
export function createStudentPaymentsRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const only = requireRoles(["STUDENT"]);

  route(router, "get", "/courses/:courseId/payment", only, validate({ params: CourseIdParamsSchema }), handler(async (req, res) => {
    res.status(200).json(await student.coursePaymentInfo(ctx, authOf(req), params<CourseParams>(res).courseId));
  }));

  route(router, "get", "/registration", only, validate({}), handler(async (req, res) => {
    res.status(200).json(await student.registrationInfo(ctx, authOf(req)));
  }));

  route(router, "get", "/payments", only, validate({ query: StudentPaymentListQuerySchema }), handler(async (req, res) => {
    res.status(200).json(await student.listOwnPayments(ctx, authOf(req), query<typeof StudentPaymentListQuerySchema>(res)));
  }));

  route(router, "post", "/payments", only, validate({ body: SendPaymentRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await student.sendPayment(ctx, actor, body<typeof SendPaymentRequestSchema>(res), meta));
  }));

  route(router, "post", "/payments/:paymentId/cancel", only, validate({ params: PaymentIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await student.cancelOwnPayment(ctx, actor, params<PaymentParams>(res).paymentId, meta));
  }));

  return router;
}

// Admin payment API (REQ-API-042, 044). Mounted at /admin. Every route needs an
// access token of the Admin portal; only the Super Admin may change where
// students send their money.
export function createAdminPaymentsRouter(ctx: AuthContext, requireRoles: RequireRoles): Router {
  const router = Router();
  const staff = requireRoles(["SUPER_ADMIN", "ADMIN"]);
  const superAdmin = requireRoles(["SUPER_ADMIN"]);

  route(router, "get", "/payments", staff, validate({ query: AdminPaymentListQuerySchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.listPayments(ctx, query<typeof AdminPaymentListQuerySchema>(res)));
  }));

  route(router, "post", "/payments", staff, validate({ body: RecordPaymentRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await admin.recordPayment(ctx, actor, body<typeof RecordPaymentRequestSchema>(res), meta));
  }));

  route(router, "get", "/payments/:paymentId", staff, validate({ params: PaymentIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await admin.getPayment(ctx, params<PaymentParams>(res).paymentId));
  }));

  route(router, "post", "/payments/:paymentId/confirm", staff, validate({ params: PaymentIdParamsSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(200).json(await admin.confirmPayment(ctx, actor, params<PaymentParams>(res).paymentId, meta));
  }));

  for (const [path, step] of [["reject", admin.rejectPayment], ["refund", admin.refundPayment]] as const) {
    route(router, "post", `/payments/:paymentId/${path}`, staff, validate({ params: PaymentIdParamsSchema, body: PaymentReasonRequestSchema }), handler(async (req, res) => {
      const { actor, meta } = ctxOf(req);
      const { reason } = body<typeof PaymentReasonRequestSchema>(res);
      res.status(200).json(await step(ctx, actor, params<PaymentParams>(res).paymentId, reason, meta));
    }));
  }

  route(router, "get", "/courses/:courseId/price", staff, validate({ params: CourseIdParamsSchema }), handler(async (_req, res) => {
    res.status(200).json(await settings.getPrice(ctx, params<CourseParams>(res).courseId));
  }));

  route(router, "put", "/courses/:courseId/price", staff, validate({ params: CourseIdParamsSchema, body: SetCoursePriceRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { priceMinor } = body<typeof SetCoursePriceRequestSchema>(res);
    res.status(200).json(await settings.setPrice(ctx, actor, params<CourseParams>(res).courseId, priceMinor, meta));
  }));

  route(router, "get", "/payment-methods", staff, validate({}), handler(async (_req, res) => {
    res.status(200).json(await settings.listMethods(ctx));
  }));

  route(router, "post", "/payment-methods", superAdmin, validate({ body: CreatePaymentMethodRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    res.status(201).json(await settings.createMethod(ctx, actor, body<typeof CreatePaymentMethodRequestSchema>(res), meta));
  }));

  route(router, "put", "/payment-method-order", superAdmin, validate({ body: ReorderPaymentMethodsRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { methodIds } = body<typeof ReorderPaymentMethodsRequestSchema>(res);
    res.status(200).json(await settings.reorderMethods(ctx, actor, methodIds, meta));
  }));

  route(router, "patch", "/payment-methods/:methodId", superAdmin, validate({ params: PaymentMethodIdParamsSchema, body: UpdatePaymentMethodRequestSchema }), handler(async (req, res) => {
    const { actor, meta } = ctxOf(req);
    const { methodId } = params<typeof PaymentMethodIdParamsSchema>(res);
    res.status(200).json(await settings.updateMethod(ctx, actor, methodId, body<typeof UpdatePaymentMethodRequestSchema>(res), meta));
  }));

  return router;
}
