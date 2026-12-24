import type { CourseStatus } from "@lms/shared";
import { Badge, ConfirmButton as SharedConfirmButton, type Tone } from "@lms/ui";
import type { ComponentProps } from "react";
import { text } from "../lib/messages.js";

// This portal's own small pieces. Everything shared is in @lms/ui (REQ-GLB-010).

const COURSE_TONE = {
  DRAFT: "neutral",
  IN_REVIEW: "info",
  PUBLISHED: "ok",
  CHANGES_REQUESTED: "bad",
  UNPUBLISHED: "neutral",
} as const satisfies Record<CourseStatus, Tone>;

export function StatusBadge({ status }: { status: CourseStatus }) {
  return <Badge tone={COURSE_TONE[status]}>{text.status[status]}</Badge>;
}

export function ConfirmButton(props: Omit<ComponentProps<typeof SharedConfirmButton>, "cancelLabel">) {
  return <SharedConfirmButton cancelLabel={text.common.cancel} {...props} />;
}

/** Text typed by a person: always shown as plain text, line breaks kept (REQ-INS-011). */
export function PlainText({ value, empty }: { value: string; empty: string }) {
  return value ? <p className="plain">{value}</p> : <p className="muted">{empty}</p>;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
