import type { AccountStatus, AdminPayment, CourseStatus, PaymentStatus, RegistrationStatus } from "@lms/shared";
import { Badge, Pager, type Tone } from "@lms/ui";
import { courseText, paymentText, registrationText, text } from "../lib/messages.js";

// This portal's own small pieces. Everything shared is in @lms/ui (REQ-GLB-010).

const ACCOUNT_TONE = { active: "ok", blocked: "bad", invited: "warn" } as const satisfies Record<AccountStatus, Tone>;

export function StatusBadge({ status }: { status: AccountStatus }) {
  return <Badge tone={ACCOUNT_TONE[status]}>{text.status[status]}</Badge>;
}

const COURSE_TONE = {
  DRAFT: "neutral",
  PUBLISHED: "ok",
  UNPUBLISHED: "warn",
} as const satisfies Record<CourseStatus, Tone>;

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={COURSE_TONE[status]}>{courseText.status[status]}</Badge>;
}

const PAYMENT_TONE = {
  PENDING: "warn",
  CONFIRMED: "ok",
  REJECTED: "bad",
  CANCELLED: "neutral",
  REFUNDED: "info",
} as const satisfies Record<PaymentStatus, Tone>;

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={PAYMENT_TONE[status]}>{paymentText.status[status]}</Badge>;
}

const REGISTRATION_TONE = { IN_PROGRESS: "warn", DONE: "ok", CANCELLED: "neutral" } as const satisfies Record<RegistrationStatus, Tone>;

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return <Badge tone={REGISTRATION_TONE[status]}>{registrationText.status[status]}</Badge>;
}

/** The names of everything a payment holds (REQ-ADM-080). */
export function boughtNames({ course, registrationAmountMinor }: Pick<AdminPayment, "course" | "registrationAmountMinor">): string[] {
  return [...(course ? [course.title] : []), ...(registrationAmountMinor === null ? [] : [registrationText.name])];
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/** Under a list: what is shown and the pages (REQ-GLB-010). Nothing for a list of one page. */
export function ListPager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  return (
    <Pager
      page={page}
      pageSize={pageSize}
      total={total}
      label={text.common.pages}
      rangeLabel={text.common.range}
      pageLabel={text.common.page}
      previousLabel={text.common.previous}
      nextLabel={text.common.next}
      onPage={onPage}
    />
  );
}
