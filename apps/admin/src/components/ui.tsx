import type { AccountStatus, CourseStatus } from "@lms/shared";
import { Badge, type Tone } from "@lms/ui";
import { courseText, text } from "../lib/messages.js";

// This portal's own small pieces. Everything shared is in @lms/ui (REQ-GLB-010).

const ACCOUNT_TONE = { active: "ok", blocked: "bad", invited: "warn" } as const satisfies Record<AccountStatus, Tone>;

export function StatusBadge({ status }: { status: AccountStatus }) {
  return <Badge tone={ACCOUNT_TONE[status]}>{text.status[status]}</Badge>;
}

const COURSE_TONE = {
  DRAFT: "neutral",
  IN_REVIEW: "info",
  PUBLISHED: "ok",
  CHANGES_REQUESTED: "bad",
  UNPUBLISHED: "neutral",
} as const satisfies Record<CourseStatus, Tone>;

export function CourseStatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={COURSE_TONE[status]}>{courseText.status[status]}</Badge>;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
