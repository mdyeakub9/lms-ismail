import type { DashboardResponse } from "@lms/shared";
import { beforeLastDays, dayFormatter } from "../../lib/local-days.js";
import type { AuthContext } from "../auth/index.js";

// Dashboard numbers (REQ-API-045).

/** Start of the current month in the given time zone, as a moment in time. */
export function monthStart(now: Date, timeZone: string): Date {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const local = (date: Date) => {
    const part = (type: string) => Number(format.formatToParts(date).find((p) => p.type === type)?.value);
    return { year: part("year"), month: part("month"), ms: Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second")) };
  };
  const { year, month } = local(now);
  const wanted = Date.UTC(year, month - 1, 1);
  // The zone's offset at that moment; the second pass corrects for a clock change near midnight.
  let start = wanted;
  for (let i = 0; i < 2; i++) start += wanted - local(new Date(start)).ms;
  return new Date(start);
}

export async function paymentTotals(ctx: AuthContext): Promise<DashboardResponse["payments"]> {
  const currency = ctx.env.PAYMENT_CURRENCY;
  const confirmed = { status: "CONFIRMED", currency } as const;
  const [pending, month, total] = await Promise.all([
    ctx.db.payment.count({ where: { status: "PENDING" } }),
    ctx.db.payment.aggregate({
      where: { ...confirmed, decidedAt: { gte: monthStart(ctx.now(), ctx.env.PAYMENT_TIME_ZONE) } },
      _sum: { amountMinor: true },
    }),
    ctx.db.payment.aggregate({ where: confirmed, _sum: { amountMinor: true } }),
  ]);
  return {
    pending,
    incomeThisMonthMinor: month._sum.amountMinor ?? 0,
    incomeTotalMinor: total._sum.amountMinor ?? 0,
    currency,
  };
}

/** Confirmed income by calendar day of about the last `days` days (REQ-API-028). A refund takes the amount out again. */
export async function incomeByDay(ctx: AuthContext, days: number): Promise<Map<string, number>> {
  const payments = await ctx.db.payment.findMany({
    where: { status: "CONFIRMED", currency: ctx.env.PAYMENT_CURRENCY, decidedAt: { gte: beforeLastDays(ctx.now(), days) } },
    select: { decidedAt: true, amountMinor: true },
  });
  const dayOf = dayFormatter(ctx.env.PAYMENT_TIME_ZONE);
  const sums = new Map<string, number>();
  for (const { decidedAt, amountMinor } of payments) {
    if (!decidedAt) continue;
    const day = dayOf(decidedAt);
    sums.set(day, (sums.get(day) ?? 0) + amountMinor);
  }
  return sums;
}
